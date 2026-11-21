from __future__ import annotations

import json
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_manifest_and_static_bundle():
    manifest = tomllib.loads((ROOT / "plugin.toml").read_text(encoding="utf-8"))
    assert manifest["plugin"]["id"] == "neko_cabinworld"
    assert manifest["plugin"]["entry"].endswith(":NekoCabinWorldPlugin")
    assert manifest["plugin"]["ui"]["panel"][0]["entry"] == "static/index.html"
    assert (ROOT / "static" / "index.html").is_file()


def test_world_and_config_are_data_only():
    world = json.loads((ROOT / "static" / "world.json").read_text(encoding="utf-8"))
    config = json.loads(
        (ROOT / "data" / "config" / "game.json").read_text(encoding="utf-8")
    )
    assert {room["id"] for room in world["rooms"]} == {
        "home",
        "park",
        "shop",
        "onsen",
        "arcade",
        "restaurant",
    }
    assert config["bag_slots"] == 12
