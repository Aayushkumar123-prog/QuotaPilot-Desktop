"""Test the shipped MCP tool and VS Code command with a temporary desktop gateway."""

import json
import os
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import httpx
import uvicorn

from desktop.session import Desktop


def verify():
    with tempfile.TemporaryDirectory() as path:
        app = Desktop(Path(path))
        server = uvicorn.Server(
            uvicorn.Config(
                app,
                host="127.0.0.1",
                port=8000,
                log_level="critical",
                access_log=False,
                lifespan="off",
                interface="asgi3",
            )
        )
        thr = threading.Thread(target=server.run, daemon=True)
        thr.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.04)
            assert server.started
            with httpx.Client(
                base_url="http://127.0.0.1:8000", trust_env=False
            ) as client:
                token = client.post(
                    "/api/desktop/pair", json={"code": app.ticket()}
                ).json()["token"]
                headers = {"Authorization": "Bearer " + token}
                key = client.post("/api/keys", json={}, headers=headers).json()["key"]
                for asset in ["/QuotaPilot.vsix", "/QuotaPilot-OpenCode.zip"]:
                    assert client.get(asset).content.startswith(b"PK")
                env = {**os.environ, "QUOTAPILOT_KEY": key}
                stream = [
                    {
                        "method": "initialize",
                        "params": {"protocolVersion": "2025-06-18"},
                    },
                    {"method": "tools/list"},
                    {
                        "method": "tools/call",
                        "params": {
                            "name": "quotapilot",
                            "arguments": {"question": "test"},
                        },
                    },
                ]
                data = "".join(
                    json.dumps({"id": n, "jsonrpc": "2.0", **v}) + "\n"
                    for n, v in enumerate(stream)
                )
                answer = subprocess.run(
                    ["node", "editors/opencode/quotapilot.mjs"],
                    env=env,
                    capture_output=True,
                    input=data,
                    text=True,
                    timeout=15,
                    check=True,
                )
                assert len(answer.stdout.splitlines()) == 3
                assert (
                    json.loads(answer.stdout.splitlines()[2])["result"]["content"][0][
                        "type"
                    ]
                    == "text"
                )
                assert not answer.stderr
                subprocess.run(
                    ["node", "tests/editor_mock.cjs"],
                    env=env,
                    capture_output=True,
                    timeout=15,
                    check=True,
                )
                state = client.get("/api/state", headers=headers).json()
                assert [row["status"] for row in state["history"]] == [200, 200]
        finally:
            server.should_exit = True
            thr.join(5)
    print("MCP request and editor command passed against the desktop gateway")


if __name__ == "__main__":
    verify()
