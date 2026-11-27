"""Standalone local frontend/backend for cabin-world debugging.

This intentionally does not import the N.E.K.O plugin SDK. It exposes the
same small `/runs` contract used by the browser panel and binds it directly
to the project's standard-library game state.
"""

from __future__ import annotations

import argparse
import json
import sys
import threading
import time
import uuid
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.game import CabinOptions, CabinSessionStore  # noqa: E402

STATIC_ROOT = ROOT / "static"
CONFIG_PATH = ROOT / "data" / "config" / "game.json"
DEFAULT_SAVE_DIR = ROOT / "data" / "dev-saves"
SESSION_KEY = "standalone:local"


def _config_int(section: dict[str, Any], key: str, default: int, minimum: int = 0) -> int:
    try:
        return max(minimum, int(section.get(key, default)))
    except (TypeError, ValueError):
        return default


def _config_float(section: dict[str, Any], key: str, default: float, minimum: float) -> float:
    try:
        return max(minimum, float(section.get(key, default)))
    except (TypeError, ValueError):
        return default


def _config_bool(section: dict[str, Any], key: str, default: bool) -> bool:
    value = section.get(key, default)
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"true", "1", "yes", "on"}:
            return True
        if normalized in {"false", "0", "no", "off"}:
            return False
    return default


def load_options(path: Path = CONFIG_PATH) -> CabinOptions:
    try:
        section = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        section = {}
    return CabinOptions(
        daily_allowance=_config_int(section, "daily_allowance", 20),
        wallet_cap=_config_int(section, "wallet_cap", 160, 30),
        bag_slots=_config_int(section, "bag_slots", 12, 1),
        autonomy_enabled=_config_bool(section, "autonomy_enabled", True),
        autonomy_interval_s=_config_float(section, "autonomy_interval_s", 30.0, 5.0),
    )


class StandaloneRuntime:
    """Host-independent adapter over the same CabinGame used by the plugin."""

    def __init__(self, save_dir: Path = DEFAULT_SAVE_DIR) -> None:
        world = json.loads(
            (STATIC_ROOT / "world.json").read_text(encoding="utf-8")
        )
        self.options = load_options()
        save_dir.mkdir(parents=True, exist_ok=True)
        self.store = CabinSessionStore(world, save_dir, self.options)
        self.game = self.store.get(SESSION_KEY)
        self.runs: dict[str, dict[str, Any]] = {}
        self._lock = threading.Lock()

    def state(self) -> dict[str, Any]:
        return self.game.snapshot()

    def dispatch(self, action: str, args: dict[str, Any]) -> dict[str, Any]:
        action = str(action or "").strip()
        dispatch = {
            "move": lambda: self.game.travel_start(str(args.get("room") or "")),
            "travel_start": lambda: self.game.travel_start(str(args.get("room") or "")),
            "travel_go": lambda: self.game.travel_go(str(args.get("room") or "")),
            "travel_cancel": self.game.travel_cancel,
            "use": lambda: self.game.interact(
                str(args.get("object") or ""),
                str(args.get("use") or ""),
            ),
            "buy": lambda: self.game.buy(str(args.get("product") or "")),
            "order": lambda: self.game.order(str(args.get("product") or "")),
            "eat_meal": self.game.eat_meal,
            "eat": lambda: self.game.eat(str(args.get("product") or "")),
            "stop": self.game.stop,
            "command": lambda: self.game.command(str(args.get("input") or "")),
            "pet_cat": self.game.pet_cat,
            "company": self.game.company,
            "board_start": lambda: self.game.board_start(
                str(args.get("game") or "gomoku")
            ),
            "board_move": lambda: self.game.board_move(str(args.get("move") or "")),
            "board_quit": self.game.board_quit,
            "mini_start": lambda: self.game.mini_start(
                str(args.get("game") or "memory")
            ),
            "mini_flip": lambda: self.game.mini_flip(int(args.get("index", -1) or -1)),
            "mini_reveal": lambda: self.game.mini_reveal(
                int(args.get("index", -1) or -1)
            ),
            "mini_quit": self.game.mini_quit,
            "claim_daily": lambda: self.game.claim_daily(str(args.get("task") or "")),
            "redeem_prize": lambda: self.game.redeem_prize(
                str(args.get("prize") or "")
            ),
            "save_layout": lambda: self.game.save_layout(
                str(args.get("object") or ""),
                float(args.get("x", 0) or 0),
                float(args.get("y", 0) or 0),
                int(args.get("rotation", 0) or 0),
                float(args.get("elevation", 0) or 0),
                str(args.get("room") or "") or None,
            ),
            "reset_layout": lambda: self.game.reset_layout(
                str(args.get("room") or "") or None
            ),
            "sync_house_position": lambda: self.game.sync_house_position(
                str(args.get("room") or ""),
                float(args.get("x", 0) or 0),
                float(args.get("y", 0) or 0),
            ),
            "create_furniture": lambda: self.game.create_furniture(
                str(args.get("name") or ""),
                str(args.get("icon") or "✦"),
                str(args.get("use_label") or "把玩"),
                str(args.get("stat") or "joy"),
                int(args.get("amount", 4) or 4),
            ),
            "remove_furniture": lambda: self.game.remove_furniture(
                str(args.get("object") or "")
            ),
            "set_autonomy": lambda: self.game.set_autonomy(
                bool(args.get("value", False))
            ),
        }
        handler = dispatch.get(action)
        if handler is None:
            raise ValueError("没有这个动作")
        return handler()

    def call_entry(self, entry_id: str, args: dict[str, Any]) -> Any:
        if entry_id == "get_cabin_state":
            return self.state()
        if entry_id == "cabin_action":
            return self.dispatch(str(args.get("action") or ""), args)
        if entry_id == "cabin_chat":
            return self.game.command(str(args.get("input") or ""))
        raise ValueError(f"未知入口: {entry_id}")

    def create_run(self, entry_id: str, args: dict[str, Any]) -> str:
        run_id = uuid.uuid4().hex
        started = time.time()
        try:
            result = self.call_entry(entry_id, args)
            record = {
                "run_id": run_id,
                "status": "succeeded",
                "started_at": started,
                "finished_at": time.time(),
                "result": result,
            }
        except Exception as exc:  # noqa: BLE001 - run boundary reports errors to browser
            record = {
                "run_id": run_id,
                "status": "failed",
                "started_at": started,
                "finished_at": time.time(),
                "error": {"message": str(exc)},
            }
        with self._lock:
            self.runs[run_id] = record
        return run_id

    def get_run(self, run_id: str) -> dict[str, Any] | None:
        with self._lock:
            return self.runs.get(run_id)


class DevRequestHandler(SimpleHTTPRequestHandler):
    runtime: StandaloneRuntime

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(STATIC_ROOT), **kwargs)

    def _send_json(self, payload: Any, status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode(
            "utf-8"
        )
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as exc:
            raise ValueError("无效的 Content-Length") from exc
        if length <= 0 or length > 2_000_000:
            raise ValueError("请求体为空或过大")
        value = json.loads(self.rfile.read(length).decode("utf-8"))
        if not isinstance(value, dict):
            raise ValueError("JSON 根节点必须是对象")
        return value

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        path = urlsplit(self.path).path
        if path == "/api/health":
            state = self.runtime.state()
            self._send_json({
                "ok": True,
                "mode": "standalone",
                "room": state.get("room"),
                "save_dir": str(self.runtime.store.save_dir),
            })
            return
        if path == "/api/state":
            self._send_json({"ok": True, "state": self.runtime.state()})
            return
        if path == "/":
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/house-v2/")
            self.end_headers()
            return
        if path.startswith("/runs/"):
            parts = [part for part in path.split("/") if part]
            if len(parts) not in {2, 3}:
                self._send_json({"error": "run not found"}, HTTPStatus.NOT_FOUND)
                return
            record = self.runtime.get_run(parts[1])
            if record is None:
                self._send_json({"error": "run not found"}, HTTPStatus.NOT_FOUND)
                return
            if len(parts) == 3 and parts[2] == "export":
                if record["status"] == "succeeded":
                    plugin_response = {"success": True, "data": record["result"]}
                else:
                    plugin_response = {
                        "success": False,
                        "error": record.get("error", {}).get("message", "运行失败"),
                    }
                self._send_json({
                    "run_id": parts[1],
                    "items": [{
                        "type": "json",
                        "label": "trigger_response",
                        "json": {"plugin_response": plugin_response},
                    }],
                })
                return
            self._send_json({
                key: value
                for key, value in record.items()
                if key != "result"
            })
            return
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        path = urlsplit(self.path).path
        if path != "/runs":
            self._send_json({"error": "not found"}, HTTPStatus.NOT_FOUND)
            return
        try:
            body = self._read_json()
            entry_id = str(body.get("entry_id") or "")
            args = body.get("args")
            if not isinstance(args, dict):
                args = {}
            run_id = self.runtime.create_run(entry_id, args)
            self._send_json({"run_id": run_id})
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)

    def log_message(self, pattern: str, *args: Any) -> None:
        print(f"[dev] {self.address_string()} {pattern % args}", flush=True)


def _make_server(
    runtime: StandaloneRuntime,
    host: str,
    first_port: int,
    tries: int = 20,
) -> ThreadingHTTPServer:
    DevRequestHandler.runtime = runtime
    for port in range(first_port, first_port + tries):
        try:
            return ThreadingHTTPServer((host, port), DevRequestHandler)
        except OSError:
            continue
    raise OSError(f"{host}:{first_port}-{first_port + tries - 1} 均被占用")


def main() -> int:
    parser = argparse.ArgumentParser(description="猫娘小屋本地前后端调试服务器")
    parser.add_argument("--port", type=int, default=5178)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--save-dir", type=Path, default=DEFAULT_SAVE_DIR)
    args = parser.parse_args()

    runtime = StandaloneRuntime(args.save_dir)
    server = _make_server(runtime, args.host, args.port)
    port = server.server_address[1]
    url = f"http://{args.host}:{port}/house-v2/?q=high&qa=standalone"
    print("=" * 62, flush=True)
    print(" 猫娘小屋 · 本地前后端调试模式", flush=True)
    print(f" 前端入口: {url}", flush=True)
    print(f" 后端状态: http://{args.host}:{port}/api/health", flush=True)
    print(f" 调试存档: {runtime.store.save_dir}", flush=True)
    print(" 按 Ctrl+C 停止", flush=True)
    print("=" * 62, flush=True)
    if not args.no_browser:
        threading.Timer(0.35, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[dev] 正在停止…", flush=True)
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
