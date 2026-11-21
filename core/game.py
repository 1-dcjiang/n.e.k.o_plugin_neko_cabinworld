"""Pure gameplay state for the N.E.K.O cabin world."""

from __future__ import annotations

import hashlib
import json
import os
import random
import time
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

STAT_KEYS = ("satiety", "hydration", "joy", "energy", "calm", "warmth")
LOCAL_TZ = ZoneInfo("Asia/Shanghai")
STAT_LABELS = {
    "satiety": "饱腹",
    "hydration": "水分",
    "joy": "开心",
    "energy": "精力",
    "calm": "平静",
    "warmth": "温暖",
}


def _clamp(value: float) -> int:
    return max(0, min(100, round(value)))


def session_key(ctx: dict[str, Any] | None) -> str:
    ctx = ctx if isinstance(ctx, dict) else {}
    user = (
        ctx.get("user_id")
        or ctx.get("sender_id")
        or ctx.get("qq")
        or ctx.get("uid")
        or "default"
    )
    channel = ctx.get("channel") or ctx.get("platform") or "panel"
    return f"{channel}:{user}"


def safe_session_file(save_dir: Path, key: str) -> Path:
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:20]
    return save_dir / f"{digest}.json"


@dataclass
class CabinOptions:
    daily_allowance: int = 20
    wallet_cap: int = 160
    bag_slots: int = 12


class CabinGame:
    """One user's cabin simulation.

    Rules stay outside the Canvas renderer. The frontend only renders the state and asks for
    actions through the plugin entries.
    """

    def __init__(
        self,
        world: dict[str, Any],
        options: CabinOptions,
        save_path: Path | None = None,
        *,
        now: float | None = None,
    ) -> None:
        self.world = world
        self.options = options
        self.save_path = save_path
        self.now = now or time.time()
        self.data = self._default_state()
        if save_path:
            self._load()
        self._advance(self.now)

    def _default_state(self) -> dict[str, Any]:
        return {
            "room": "home",
            "stats": {
                "satiety": 76,
                "hydration": 72,
                "joy": 68,
                "energy": 82,
                "calm": 70,
                "warmth": 48,
            },
            "wallet": 30,
            "bag": {},
            "last_allowance": "",
            "last_tick": self.now,
            "activity": None,
            "log": [],
        }

    def _load(self) -> None:
        assert self.save_path
        try:
            raw = json.loads(self.save_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        if not isinstance(raw, dict):
            return
        stats = raw.get("stats") if isinstance(raw.get("stats"), dict) else {}
        bag = raw.get("bag") if isinstance(raw.get("bag"), dict) else {}
        log = raw.get("log") if isinstance(raw.get("log"), list) else []
        self.data.update({
            "room": str(raw.get("room") or "home"),
            "stats": {
                key: _clamp(float(stats.get(key, self.data["stats"][key])))
                for key in STAT_KEYS
            },
            "wallet": max(0, int(raw.get("wallet", 30) or 0)),
            "bag": {
                str(k): max(0, int(v or 0))
                for k, v in bag.items()
                if isinstance(k, str) and int(v or 0) > 0
            },
            "last_allowance": str(raw.get("last_allowance") or ""),
            "last_tick": float(raw.get("last_tick", self.now) or self.now),
            "activity": raw.get("activity") if isinstance(raw.get("activity"), dict) else None,
            "log": [item for item in log if isinstance(item, dict)][:24],
        })
        if self.room() is None:
            self.data["room"] = "home"

    def _save(self) -> None:
        if not self.save_path:
            return
        self.save_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.save_path.with_suffix(".json.tmp")
        temporary.write_text(
            json.dumps(self.data, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        os.replace(temporary, self.save_path)

    def rooms(self) -> list[dict[str, Any]]:
        rooms = self.world.get("rooms")
        return rooms if isinstance(rooms, list) else []

    def room(self, room_id: str | None = None) -> dict[str, Any] | None:
        wanted = room_id or str(self.data["room"])
        return next((room for room in self.rooms() if room.get("id") == wanted), None)

    def objects(self, room_id: str | None = None) -> list[dict[str, Any]]:
        room = self.room(room_id)
        objects = room.get("objects") if room else None
        return objects if isinstance(objects, list) else []

    def products(self) -> list[dict[str, Any]]:
        products = self.world.get("products")
        return products if isinstance(products, list) else []

    def _product(self, product_id: str) -> dict[str, Any] | None:
        return next(
            (item for item in self.products() if item.get("id") == product_id),
            None,
        )

    def _object(self, object_id: str) -> dict[str, Any] | None:
        return next(
            (item for item in self.objects() if item.get("id") == object_id),
            None,
        )

    def _apply_stats(self, changes: dict[str, Any]) -> None:
        for key, delta in changes.items():
            if key in STAT_KEYS:
                self.data["stats"][key] = _clamp(
                    float(self.data["stats"][key]) + float(delta)
                )

    def _apply_wallet(self, delta: int) -> None:
        if not delta:
            return
        self.data["wallet"] = max(
            0,
            min(
                max(0, int(self.options.wallet_cap)),
                int(self.data["wallet"]) + int(delta),
            ),
        )

    def _append_log(self, text: str, now: float) -> None:
        self.data["log"].insert(0, {
            "text": text,
            "at": datetime.fromtimestamp(now, tz=LOCAL_TZ).strftime("%H:%M"),
        })
        self.data["log"] = self.data["log"][:24]

    def _tick_decay(self, elapsed_s: float) -> None:
        hours = max(0.0, elapsed_s) / 3600.0
        if hours <= 0:
            return
        self.data["stats"]["satiety"] = _clamp(
            float(self.data["stats"]["satiety"]) - hours * 4
        )
        self.data["stats"]["hydration"] = _clamp(
            float(self.data["stats"]["hydration"]) - hours * 5
        )
        self.data["stats"]["energy"] = _clamp(
            float(self.data["stats"]["energy"]) + hours * 2
        )

    def _advance(self, now: float) -> None:
        last_tick = float(self.data.get("last_tick", now) or now)
        self._tick_decay(now - last_tick)
        self.data["last_tick"] = now
        self._grant_allowance(now)
        activity = self.data.get("activity")
        if not isinstance(activity, dict) or now < float(activity.get("ends_at", 0)):
            return
        self._apply_stats(activity.get("stats") or {})
        self._apply_wallet(int(activity.get("wallet", 0) or 0))
        text = str(activity.get("completion") or "做完了一件事")
        self._append_log(text, now)
        self.data["activity"] = None
        self._save()

    def _grant_allowance(self, now: float) -> None:
        today = datetime.fromtimestamp(now, tz=LOCAL_TZ).date().isoformat()
        if self.data.get("last_allowance") == today:
            return
        amount = max(0, int(self.options.daily_allowance))
        self.data["wallet"] = min(
            max(0, int(self.options.wallet_cap)),
            int(self.data["wallet"]) + amount,
        )
        self.data["last_allowance"] = today
        self._append_log(f"领到了今天的 {amount} 元零花钱", now)

    def _busy(self) -> bool:
        return isinstance(self.data.get("activity"), dict)

    def move(self, room_id: str, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        if self._busy():
            return {"ok": False, "error": "先做完手上的事，或者先停下"}
        room = self.room(room_id)
        if not room:
            return {"ok": False, "error": "没有这个房间"}
        self.data["room"] = room_id
        self._append_log(f"走到了{room['name']}", stamp)
        self._save()
        return {"ok": True, "summary": f"来到{room['name']}", "state": self.snapshot(stamp)}

    def interact(
        self, object_id: str, use_id: str, now: float | None = None
    ) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        if self._busy():
            return {"ok": False, "error": "正在做别的事"}
        obj = self._object(object_id)
        if not obj:
            return {"ok": False, "error": "当前房间没有这个物件"}
        use = next(
            (item for item in obj.get("uses", []) if item.get("id") == use_id),
            None,
        )
        if not use:
            return {"ok": False, "error": "这个物件不能这样使用"}
        outcome: dict[str, Any] = {}
        outcomes = use.get("outcomes")
        if isinstance(outcomes, list) and outcomes:
            outcome = random.Random(f"{stamp:.6f}:{object_id}:{use_id}").choice(outcomes)
        duration = max(1.0, float(use.get("duration", 4)))
        stats = dict(outcome.get("stats") or use.get("stats") or {})
        wallet = int(outcome.get("wallet", use.get("wallet", 0)) or 0)
        completion = str(
            outcome.get("text")
            or f"在{obj.get('name', object_id)}{use.get('label', '互动')}"
        )
        self.data["activity"] = {
            "kind": "use",
            "object_id": object_id,
            "object_name": obj.get("name", object_id),
            "use": use_id,
            "label": use.get("label", "互动"),
            "started_at": stamp,
            "ends_at": stamp + duration,
            "stats": stats,
            "wallet": wallet,
            "completion": completion,
        }
        self._save()
        return {
            "ok": True,
            "summary": f"开始{use.get('label', '互动')}",
            "state": self.snapshot(stamp),
        }

    def order(self, product_id: str, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        if self.data["room"] != "restaurant":
            return {"ok": False, "error": "要先到餐厅才能点餐"}
        if self._busy():
            return {"ok": False, "error": "正在做别的事"}
        product = self._product(product_id)
        if not product or product.get("shelf") != "restaurant":
            return {"ok": False, "error": "菜单里没有这道菜"}
        price = max(0, int(product.get("price", 0)))
        if int(self.data["wallet"]) < price:
            return {"ok": False, "error": "零花钱不够"}
        self.data["wallet"] = int(self.data["wallet"]) - price
        duration = max(1.0, float(product.get("meal_seconds", 5)))
        self.data["activity"] = {
            "kind": "meal",
            "object_id": "restaurant",
            "object_name": "公园餐厅",
            "use": "eat",
            "label": f"吃{product.get('name', product_id)}",
            "started_at": stamp,
            "ends_at": stamp + duration,
            "stats": {
                key: product[key]
                for key in STAT_KEYS
                if key in product
            },
            "wallet": 0,
            "completion": f"在餐厅吃了{product.get('name', product_id)}",
        }
        self._save()
        return {
            "ok": True,
            "summary": f"点了一份{product.get('name', product_id)}",
            "state": self.snapshot(stamp),
        }

    def buy(self, product_id: str, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        if self.data["room"] != "shop":
            return {"ok": False, "error": "要先到小卖部才能买"}
        if self._busy():
            return {"ok": False, "error": "正在做别的事"}
        product = self._product(product_id)
        if not product:
            return {"ok": False, "error": "没有这种商品"}
        used_slots = len(self.data["bag"])
        if used_slots >= self.options.bag_slots and not self.data["bag"].get(product_id):
            return {"ok": False, "error": "背包满了"}
        price = max(0, int(product.get("price", 0)))
        if int(self.data["wallet"]) < price:
            return {"ok": False, "error": "零花钱不够"}
        self.data["wallet"] = int(self.data["wallet"]) - price
        self.data["bag"][product_id] = int(self.data["bag"].get(product_id, 0)) + 1
        self._append_log(f"买了{product.get('name', product_id)}", stamp)
        self._save()
        return {
            "ok": True,
            "summary": f"买了{product.get('name', product_id)}",
            "state": self.snapshot(stamp),
        }

    def eat(self, product_id: str, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        if self._busy():
            return {"ok": False, "error": "正在做别的事"}
        product = self._product(product_id)
        count = int(self.data["bag"].get(product_id, 0))
        if not product or count <= 0:
            return {"ok": False, "error": "背包里没有这个"}
        changes = {
            key: product[key]
            for key in STAT_KEYS
            if key in product
        }
        self._apply_stats(changes)
        if not product.get("keep"):
            if count <= 1:
                self.data["bag"].pop(product_id, None)
            else:
                self.data["bag"][product_id] = count - 1
        action = "喝" if product.get("kind") == "drink" else "吃"
        if product.get("kind") == "use":
            action = "使用"
        self._append_log(f"{action}了{product.get('name', product_id)}", stamp)
        self._save()
        return {
            "ok": True,
            "summary": f"{action}了{product.get('name', product_id)}",
            "state": self.snapshot(stamp),
        }

    def stop(self, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        activity = self.data.get("activity")
        if not isinstance(activity, dict):
            return {"ok": True, "summary": "现在没有正在做的事", "state": self.snapshot(stamp)}
        label = str(activity.get("label") or "活动")
        self.data["activity"] = None
        self._append_log(f"停下了{label}", stamp)
        self._save()
        return {"ok": True, "summary": f"停下了{label}", "state": self.snapshot(stamp)}

    def snapshot(self, now: float | None = None) -> dict[str, Any]:
        stamp = now or time.time()
        self._advance(stamp)
        room = self.room() or {"id": "home", "name": "小屋"}
        activity = self.data.get("activity")
        progress = 0.0
        if isinstance(activity, dict):
            started = float(activity.get("started_at", stamp))
            ends = max(started + 0.01, float(activity.get("ends_at", stamp)))
            progress = max(0.0, min(1.0, (stamp - started) / (ends - started)))
        bag = []
        for product_id, count in self.data["bag"].items():
            product = self._product(product_id)
            if product and count > 0:
                bag.append({
                    "id": product_id,
                    "name": product.get("name", product_id),
                    "count": count,
                    "kind": product.get("kind", "eat"),
                })
        category = (max(self.data["stats"].items(), key=lambda item: item[1])[0]
                    if self.data["stats"] else "calm")
        if self.data["stats"].get("satiety", 100) < 25:
            mood_line = "肚子在提醒我该找点吃的了。"
        elif self.data["stats"].get("hydration", 100) < 25:
            mood_line = "有点渴，想去小卖部看看。"
        elif self.data["stats"].get("energy", 100) < 25:
            mood_line = "眼皮有点重，也许该睡一会儿。"
        elif self.data["stats"].get("joy", 0) > 75:
            mood_line = "今天心情亮晶晶的。"
        else:
            mood_line = "想和你一起在屋里待一会儿。"
        local_now = datetime.fromtimestamp(stamp, tz=LOCAL_TZ)
        hour = local_now.hour
        if 5 <= hour < 9:
            day_phase = "清晨"
        elif 9 <= hour < 17:
            day_phase = "白天"
        elif 17 <= hour < 20:
            day_phase = "傍晚"
        else:
            day_phase = "夜晚"
        weather_names = (
            ("晴天", "☀"),
            ("多云", "☁"),
            ("小雨", "☂"),
            ("微风", "♧"),
        )
        weather_name, weather_icon = weather_names[
            (local_now.date().toordinal() + hour // 4) % len(weather_names)
        ]
        return {
            "server_time": stamp,
            "clock": local_now.strftime("%H:%M"),
            "day_phase": day_phase,
            "weather": {"name": weather_name, "icon": weather_icon},
            "room": room.get("id"),
            "room_name": room.get("name"),
            "stats": [
                {"id": key, "label": STAT_LABELS[key], "value": self.data["stats"][key]}
                for key in STAT_KEYS
            ],
            "dominant_stat": category,
            "wallet": int(self.data["wallet"]),
            "bag": bag,
            "bag_slots": int(self.options.bag_slots),
            "activity": (
                {
                    **activity,
                    "progress": progress,
                }
                if isinstance(activity, dict) else None
            ),
            "mood_line": mood_line,
            "log": list(self.data["log"]),
        }

    def command(self, text: str, now: float | None = None) -> dict[str, Any]:
        """Small deterministic command parser used when the host sends raw text."""
        value = (text or "").strip()
        if any(word in value for word in ("停下", "取消", "别做了")):
            return self.stop(now)
        stamp = now or time.time()
        self._advance(stamp)
        if self._busy():
            return {"ok": False, "error": "正在做别的事，可以先让我停下"}
        room_words = (
            (("回家", "小屋"), "home"),
            (("公园", "散步"), "park"),
            (("小卖部", "商店", "买东西"), "shop"),
            (("汤屋", "温泉", "泡汤"), "onsen"),
            (("电玩城", "街机"), "arcade"),
            (("餐厅", "吃饭"), "restaurant"),
        )
        for words, room_id in room_words:
            if any(word in value for word in words):
                return self.move(room_id, stamp)
        action_words = (
            (("睡觉", "午睡", "猫娘床"), "cat_bed", "nap"),
            (("看鱼", "鱼缸"), "fish_tank", "watch"),
            (("写日记", "日记"), "desk", "journal"),
            (("看书", "读书"), "bookshelf", "read"),
            (("秋千",), "swing", "swing"),
            (("钓鱼",), "pier", "fish"),
            (("看云", "发呆"), "bench", "clouds"),
            (("放风筝",), "meadow", "kite"),
            (("泡汤", "泡温泉"), "onsen_soak", "soak"),
            (("淋浴", "洗澡"), "onsen_shower", "shower"),
            (("抓毛线", "抓娃娃"), "claw_machine", "play"),
            (("节拍",), "rhythm_machine", "play"),
            (("翻牌", "记忆游戏"), "memory_machine", "play"),
        )
        for words, object_id, use_id in action_words:
            if not any(word in value for word in words):
                continue
            for room in self.rooms():
                if any(obj.get("id") == object_id for obj in room.get("objects", [])):
                    self.data["room"] = str(room.get("id"))
                    self._append_log(f"走到了{room.get('name')}", stamp)
                    return self.interact(object_id, use_id, stamp)
        for product in self.products():
            name = str(product.get("name", ""))
            if name and name in value:
                if str(product.get("id")) in self.data["bag"]:
                    return self.eat(str(product["id"]), stamp)
                if product.get("shelf") == "restaurant":
                    self.data["room"] = "restaurant"
                    return self.order(str(product["id"]), stamp)
                self.data["room"] = "shop"
                return self.buy(str(product["id"]), stamp)
        return {
            "ok": False,
            "error": "没听懂要做什么，可以说去公园、睡觉、钓鱼或买水",
        }


class CabinSessionStore:
    def __init__(
        self,
        world: dict[str, Any],
        save_dir: Path,
        options: CabinOptions,
    ) -> None:
        self.world = world
        self.save_dir = save_dir
        self.options = options
        self._games: dict[str, CabinGame] = {}

    def get(self, key: str) -> CabinGame:
        if key in self._games:
            return self._games[key]
        game = CabinGame(
            self.world,
            self.options,
            safe_session_file(self.save_dir, key),
        )
        self._games[key] = game
        return game

    def all(self) -> Iterable[CabinGame]:
        return self._games.values()
