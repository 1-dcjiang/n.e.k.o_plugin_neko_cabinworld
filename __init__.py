"""N.E.K.O plugin entry for the HTML cabin world."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from plugin.sdk.plugin import (
    Err,
    NekoPluginBase,
    Ok,
    SdkError,
    lifecycle,
    llm_tool,
    neko_plugin,
    plugin_entry,
    ui,
)

from .core.game import CabinOptions, CabinSessionStore, session_key


@neko_plugin
class NekoCabinWorldPlugin(NekoPluginBase):
    """猫娘小屋世界：HTML 场景 + Python 状态机。"""

    def __init__(self, ctx: Any) -> None:
        super().__init__(ctx)
        self.logger = self.enable_file_logging(log_level="INFO")
        self.store: CabinSessionStore | None = None

    @lifecycle(id="startup")
    async def startup(self, **_) -> Any:
        try:
            if (self.config_dir / "static").exists():
                self.register_static_ui(
                    "static",
                    index_file="index.html",
                    cache_control="no-cache, no-store, must-revalidate",
                )
            config_path = Path(self.config_dir) / "data" / "config" / "game.json"
            try:
                section = json.loads(config_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                section = {}
            options = CabinOptions(
                daily_allowance=int(section.get("daily_allowance", 20) or 20),
                wallet_cap=int(section.get("wallet_cap", 160) or 160),
                bag_slots=int(section.get("bag_slots", 12) or 12),
            )
            world_path = Path(self.config_dir) / "static" / "world.json"
            world = json.loads(world_path.read_text(encoding="utf-8"))
            save_dir = Path(self.data_path("saves"))
            self.store = CabinSessionStore(world, save_dir, options)
            return Ok({
                "status": "ready",
                "rooms": len(world.get("rooms", [])),
                "products": len(world.get("products", [])),
            })
        except Exception as exc:
            self.logger.exception("cabin startup failed")
            return Err(SdkError(f"猫娘小屋启动失败: {exc}"))

    @lifecycle(id="shutdown")
    async def shutdown(self, **_) -> Any:
        return Ok({"status": "shutdown"})

    def _game(self, ctx: dict[str, Any] | None) -> Any:
        if not self.store:
            raise SdkError("猫娘小屋还没准备好")
        return self.store.get(session_key(ctx))

    @ui.context(id="dashboard")
    async def context_dashboard(self, _ctx: dict[str, Any] | None = None) -> dict:
        try:
            return self._game(_ctx).snapshot()
        except (SdkError, OSError, KeyError, TypeError, ValueError):
            return {"room": "home", "stats": [], "bag": [], "log": []}

    @plugin_entry(
        id="get_cabin_state",
        name="获取小屋状态",
        description="读取当前用户的猫娘小屋状态，供 HTML 面板轮询。",
        input_schema={"type": "object", "properties": {}},
        metadata={"agent_hidden": True},
    )
    async def entry_get_state(self, _ctx: dict[str, Any] | None = None,
                              **_) -> Any:
        try:
            return Ok(self._game(_ctx).snapshot())
        except (SdkError, OSError, KeyError, TypeError, ValueError) as exc:
            return Err(SdkError(str(exc)))

    def _dispatch(self, game: Any, action: str, args: dict[str, Any]) -> dict[str, Any]:
        action = str(action or "").strip()
        if action == "move":
            return game.move(str(args.get("room") or ""))
        if action == "use":
            return game.interact(
                str(args.get("object") or ""),
                str(args.get("use") or ""),
            )
        if action == "buy":
            return game.buy(str(args.get("product") or ""))
        if action == "order":
            return game.order(str(args.get("product") or ""))
        if action == "eat":
            return game.eat(str(args.get("product") or ""))
        if action == "stop":
            return game.stop()
        if action == "command":
            return game.command(str(args.get("input") or ""))
        return {"ok": False, "error": "没有这个动作"}

    @plugin_entry(
        id="cabin_action",
        name="小屋操作",
        description="HTML 面板操作猫娘小屋：移动、使用家具、购买、吃东西或停止当前活动。",
        input_schema={
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["move", "use", "buy", "order", "eat", "stop", "command"],
                },
                "room": {"type": "string"},
                "object": {"type": "string"},
                "use": {"type": "string"},
                "product": {"type": "string"},
                "input": {"type": "string"},
            },
            "required": ["action"],
        },
        metadata={"agent_hidden": True},
    )
    async def entry_action(self, action: str = "", _ctx: dict[str, Any] | None = None,
                           **kwargs: Any) -> Any:
        try:
            result = self._dispatch(self._game(_ctx), action, kwargs)
            return Ok(result)
        except (SdkError, OSError, KeyError, TypeError, ValueError) as exc:
            self.logger.warning("cabin action failed: %s", exc)
            return Err(SdkError("小屋操作失败"))

    @plugin_entry(
        id="cabin_chat",
        name="和猫娘聊小屋",
        description="用户用自然语言叫猫娘回房、去公园、睡觉、看鱼、钓鱼、购物或吃东西。",
        input_schema={
            "type": "object",
            "properties": {"input": {"type": "string"}},
            "required": ["input"],
        },
        llm_result_fields=["summary"],
    )
    async def entry_chat(self, input: str = "", _ctx: dict[str, Any] | None = None,
                         **_) -> Any:
        try:
            result = self._game(_ctx).command(input)
            return Ok(result)
        except (SdkError, OSError, KeyError, TypeError, ValueError) as exc:
            self.logger.warning("cabin chat failed: %s", exc)
            return Err(SdkError("小屋指令执行失败"))

    @llm_tool(
        name="cabin_world",
        description=(
            "让猫娘在自己的 HTML 小屋世界里行动。用户提到回家、去公园、"
            "逛小卖部、睡觉、看鱼、写日记、荡秋千、钓鱼、买东西、吃东西"
            "或停止当前活动时调用。一次只做一件事；结果 must 以工具回执为准。"
        ),
        parameters={
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["move", "use", "buy", "order", "eat", "stop", "command"],
                },
                "room": {"type": "string", "enum": ["home", "park", "shop"]},
                "object": {"type": "string"},
                "use": {"type": "string"},
                "product": {"type": "string"},
                "input": {"type": "string"},
            },
            "required": ["action"],
        },
    )
    async def tool_cabin_world(
        self,
        action: str,
        room: str = "",
        object: str = "",
        use: str = "",
        product: str = "",
        input: str = "",
        _ctx: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if not self.store:
            return {"ok": False, "error": "猫娘小屋还没准备好"}
        args = {
            "room": room,
            "object": object,
            "use": use,
            "product": product,
            "input": input,
        }
        result = self._dispatch(self._game(_ctx), action, args)
        result.setdefault("state", self._game(_ctx).snapshot())
        return result
