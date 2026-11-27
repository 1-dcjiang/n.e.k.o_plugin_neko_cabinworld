import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V2_ROOT = ROOT / "static" / "house-v2"


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_v2_layout_covers_complete_house():
    world = load_json(ROOT / "static" / "world.json")
    house_rooms = {
        room["id"]
        for room in world["rooms"]
        if room.get("context") == "house"
    }
    assert house_rooms == {
        "home",
        "living",
        "bedroom",
        "kitchen",
        "bathroom",
        "balcony",
    }
    for room in world["rooms"]:
        if room["id"] not in house_rooms:
            continue
        assert room["topdown"] is True
        assert "base_asset" not in room
        assert room["objects"]
        assert all("sprite" not in obj for obj in room["objects"])


def test_v2_html_is_the_static_module_entry():
    html = (V2_ROOT / "index.html").read_text(encoding="utf-8")
    assert "./main.js?v=" in html
    assert 'type="module"' in html
    assert 'id="scene"' in html
    assert "vendor/three.min.js" not in html

    required = [
        V2_ROOT / "main.js",
        V2_ROOT / "cabin-house.js",
        V2_ROOT / "yui-actor.js",
        V2_ROOT / "post-pipeline.js",
        V2_ROOT / "styles.css",
        V2_ROOT / "vendor" / "three.module.js",
    ]
    assert all(path.is_file() for path in required)
