import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V2_ROOT = ROOT / "static" / "v2"


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_v2_layout_covers_complete_house():
    layout = load_json(V2_ROOT / "data" / "home-layout.json")
    world = load_json(ROOT / "static" / "world.json")

    rooms = layout["rooms"]
    room_ids = {room["id"] for room in rooms}
    assert len(rooms) == 11
    assert len(room_ids) == len(rooms)
    assert room_ids == {
        "master",
        "closet",
        "balcony",
        "kitchen",
        "bathroom",
        "living",
        "study",
        "guest",
        "laundry",
        "entry",
        "second-bedroom",
    }

    active_scene_rooms = {
        room["scene_room_id"]
        for room in rooms
        if room["status"] == "active"
    }
    house_room_ids = {
        room["id"]
        for room in world["rooms"]
        if room.get("context") == "house"
    }
    assert active_scene_rooms == house_room_ids

    for room in rooms:
        if room["status"] == "planned":
            assert room["scene_room_id"] is None
            assert room["preview_objects"]


def test_v2_connections_reference_existing_rooms():
    layout = load_json(V2_ROOT / "data" / "home-layout.json")
    room_ids = {room["id"] for room in layout["rooms"]}

    connection_ids = set()
    for connection in layout["connections"]:
        assert connection["id"] not in connection_ids
        connection_ids.add(connection["id"])
        assert connection["from"] in room_ids
        assert connection["to"] in room_ids
        assert len(connection["box"]) == 4


def test_v2_html_is_a_static_module_entry():
    html = (V2_ROOT / "index.html").read_text(encoding="utf-8")
    assert '../vendor/three/three.min.js' in html
    assert './js/main.js' in html
    assert 'type="module"' in html

    required = [
        V2_ROOT / "js" / "main.js",
        V2_ROOT / "js" / "host-bridge.js",
        V2_ROOT / "js" / "scene" / "house-scene.js",
        V2_ROOT / "js" / "scene" / "geometry.js",
        V2_ROOT / "styles.css",
    ]
    assert all(path.is_file() for path in required)

