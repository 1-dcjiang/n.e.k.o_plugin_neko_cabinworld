from __future__ import annotations

import json
import threading
from urllib.request import Request, urlopen

from tools.dev.standalone_server import StandaloneRuntime, _make_server


def test_standalone_runs_api_matches_browser_contract(tmp_path):
    runtime = StandaloneRuntime(tmp_path)
    server = _make_server(runtime, "127.0.0.1", 0, tries=1)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    try:
        with urlopen(f"{base}/api/health", timeout=3) as response:
            health = json.load(response)
        assert health["ok"] is True
        assert health["mode"] == "standalone"

        request = Request(
            f"{base}/runs",
            data=json.dumps({
                "plugin_id": "neko_cabinworld",
                "entry_id": "get_cabin_state",
                "args": {},
            }).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(request, timeout=3) as response:
            run_id = json.load(response)["run_id"]

        with urlopen(f"{base}/runs/{run_id}", timeout=3) as response:
            status = json.load(response)
        assert status["status"] == "succeeded"

        with urlopen(f"{base}/runs/{run_id}/export", timeout=3) as response:
            exported = json.load(response)
        plugin_response = exported["items"][0]["json"]["plugin_response"]
        assert plugin_response["success"] is True
        assert plugin_response["data"]["room"] in {
            "home",
            "living",
            "bedroom",
            "kitchen",
            "bathroom",
            "balcony",
        }
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)
