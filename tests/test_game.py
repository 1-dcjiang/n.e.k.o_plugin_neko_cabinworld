from __future__ import annotations

import json
from pathlib import Path

from core.game import CabinGame, CabinOptions, session_key

ROOT = Path(__file__).resolve().parent.parent


def _world():
    return json.loads((ROOT / "static" / "world.json").read_text(encoding="utf-8"))


def test_session_key_isolated_by_channel_and_user():
    assert session_key({"channel": "qq", "user_id": "a"}) != session_key(
        {"channel": "qq", "user_id": "b"}
    )
    assert session_key(None) == "panel:default"


def test_interaction_completes_and_changes_stats(tmp_path):
    game = CabinGame(_world(), CabinOptions(), tmp_path / "save.json", now=1000)
    before = game.snapshot(1000)["stats"][3]["value"]
    started = game.interact("cat_bed", "nap", now=1000)
    assert started["ok"]
    assert started["state"]["activity"]["label"] == "午睡"
    game.snapshot(1007)
    assert game.snapshot(1007)["activity"] is None
    assert game.snapshot(1007)["stats"][3]["value"] > before


def test_buy_eat_and_persist(tmp_path):
    save = tmp_path / "save.json"
    game = CabinGame(_world(), CabinOptions(), save, now=1000)
    assert game.move("shop", now=1000)["ok"]
    assert game.buy("bread", now=1000)["ok"]
    assert game.eat("bread", now=1000)["ok"]
    loaded = CabinGame(_world(), CabinOptions(), save, now=1001)
    assert loaded.snapshot(1001)["wallet"] == game.snapshot(1001)["wallet"]


def test_busy_state_rejects_second_action(tmp_path):
    game = CabinGame(_world(), CabinOptions(), tmp_path / "save.json", now=1000)
    assert game.interact("fish_tank", "watch", now=1000)["ok"]
    second = game.interact("sofa", "sink", now=1001)
    assert second["ok"] is False
    assert game.stop(now=1002)["ok"]


def test_command_parser_moves_and_acts(tmp_path):
    game = CabinGame(_world(), CabinOptions(), tmp_path / "save.json", now=1000)
    assert game.command("去公园", now=1000)["ok"]
    assert game.command("钓鱼", now=1001)["ok"]
    assert game.snapshot(1001)["activity"]["object_id"] == "pier"


def test_restaurant_order_deducts_and_feeds(tmp_path):
    game = CabinGame(_world(), CabinOptions(), tmp_path / "save.json", now=1000)
    assert game.move("restaurant", now=1000)["ok"]
    wallet = game.snapshot(1000)["wallet"]
    satiety = game.snapshot(1000)["stats"][0]["value"]
    ordered = game.order("rice", now=1001)
    assert ordered["ok"]
    assert ordered["state"]["wallet"] == wallet - 5
    game.snapshot(1007)
    assert game.snapshot(1007)["stats"][0]["value"] > satiety


def test_clock_weather_and_arcade_outcome(tmp_path):
    game = CabinGame(_world(), CabinOptions(), tmp_path / "save.json", now=1000)
    state = game.snapshot(1000)
    assert state["clock"]
    assert state["weather"]["name"]
    assert state["day_phase"]
    assert game.move("arcade", now=1000)["ok"]
    assert game.interact("claw_machine", "play", now=1001)["ok"]
    assert game.snapshot(1001)["activity"]["completion"]
