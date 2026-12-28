"""Check connection setup, provider navigation and real HTTP against loopback stubs."""

import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
AXE = Path(os.getenv("AXE_SCRIPT", ROOT / "frontend/node_modules/axe-core/axe.min.js"))
WIDTHS = [(1440, 900), (1024, 768), (768, 1024), (390, 844), (320, 640)]


class Stub(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        self.server.routes.append(self.path)
        result = json.dumps(
            {"choices": [{"message": {"content": "ok"}, "finish_reason": "stop"}]}
        ).encode()
        self.send_response(429 if self.path.startswith("/0/") else 200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(result)))
        self.end_headers()
        self.wfile.write(result)


def gallery(browser):
    t = browser.new_page(offline=True, reduced_motion="reduce")
    t.goto((ROOT / "QuotaPilot-Developer.html").as_uri())
    t.locator(".connect-link").click()
    if AXE.exists():
        t.add_script_tag(path=str(AXE))
    for name in ["Anthropic", "Ollama", "OpenAI-compatible URL"]:
        t.get_by_role("button", name=name, exact=True).click()
    assert (
        "--connect Anthropic Ollama Custom"
        in t.locator(".connect-chosen code").first.inner_text()
    )
    for w, h in WIDTHS:
        t.set_viewport_size({"width": w, "height": h})
        t.wait_for_timeout(250)
        assert t.locator(".connect-modal").evaluate(
            "e=>e.scrollWidth<=e.clientWidth+1"
        ), w
        if AXE.exists():
            issues = t.evaluate(
                """async () => (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])"""
            )
            assert not issues, (w, issues)
    t.keyboard.press("Escape")
    expect(t.locator(".connect-link")).to_be_focused()
    t.close()
    print("Setup, keyboard and five widths passed. Axe enabled:", AXE.exists())


def connected(browser, folder, stub):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    aliases = [
        "Alpine",
        "Bravo",
        "Charlie",
        "Delta",
        "HuggingRoute",
        "Foxtrot",
        "LocalTest",
    ]
    routes = [
        {
            "provider": "Custom",
            "alias": alias,
            "model": "local-test",
            "base_url": f"http://127.0.0.1:{stub.server_port}/{i}/v1",
        }
        for i, alias in enumerate(aliases)
    ]
    admin = secrets.token_hex(32)
    env = dict(
        os.environ,
        QP_MODE="live",
        QP_ROUTES=json.dumps(routes),
        QP_ADMIN=admin,
        QP_DB=str(Path(folder) / "routes.sqlite"),
        PYTHON_DOTENV_DISABLED="1",
    )
    for name in aliases:
        env.pop("QP_" + name.upper() + "_API_KEY", None)
    base = f"http://127.0.0.1:{port}"
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:create_app",
            "--factory",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--no-access-log",
        ],
        cwd=ROOT,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        with httpx.Client(
            base_url=base, trust_env=False, headers={"Authorization": "Bearer " + admin}
        ) as client:
            for _ in range(150):
                try:
                    assert client.get("/health").json()["locked"]
                    break
                except httpx.ConnectError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("No gateway")
            t = browser.new_page(reduced_motion="reduce")
            errors = []
            t.on("pageerror", lambda _: errors.append(True))
            t.goto(base + "/#developer")
            t.get_by_label("Admin token").fill(admin)
            t.get_by_role("button", name="Unlock console").click()
            expect(t.locator(".dev-probe")).to_contain_text("8 aliases verified")
            expect(t.locator(".dev-send")).to_be_disabled()
            for model, expected in [
                ("pilot-text", "Bravo"),
                ("localtest", "LocalTest"),
            ]:
                t.locator(".dev-controls select").first.select_option(model)
                t.locator(".dev-block input[type=checkbox]").check()
                t.locator(".dev-send").click()
                expect(t.locator(".dev-receipt b").first).to_contain_text(expected)
            assert stub.routes == [f"/{i}/v1/chat/completions" for i in [0, 1, 6]]
            print("Live protocol via loopback: failover and seventh route pin passed")
            for page, selector in [
                ("console", ".br-bank"),
                ("map", ".atlas"),
                ("analytics", ".cable-stage"),
                ("providers", ".budget-grid"),
                ("playground", ".alias-nav"),
                ("developer", ".dev-send"),
            ]:
                t.goto(base + "/#" + page)
                t.locator(selector).wait_for()
                if page in ("console", "map", "analytics"):
                    t.locator(".route-switcher select").select_option("2")
                    assert "LocalTest" in t.locator(selector).text_content()
                for w, h in WIDTHS:
                    t.set_viewport_size({"width": w, "height": h})
                    t.wait_for_timeout(160)
                    assert t.evaluate(
                        "document.documentElement.scrollWidth<=innerWidth+1"
                    ), (page, w)
                print(page, "passed")
            assert not errors
            t.close()
    finally:
        proc.terminate()
        proc.wait(timeout=10)


if __name__ == "__main__":
    with (
        sync_playwright() as p,
        tempfile.TemporaryDirectory() as tmp,
        ThreadingHTTPServer(("127.0.0.1", 0), Stub) as stub,
    ):
        stub.routes = []
        threading.Thread(target=stub.serve_forever, daemon=True).start()
        b = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM"),
            args=["--disable-gpu", "--num-raster-threads=2"],
        )
        gallery(b)
        connected(b, tmp, stub)
        b.close()
        stub.shutdown()
