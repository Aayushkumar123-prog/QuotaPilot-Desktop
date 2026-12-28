"""Check generated clients on an isolated local demo, without collecting content."""

import os
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
AXE = Path(os.getenv("AXE_SCRIPT", ROOT / "frontend/node_modules/axe-core/axe.min.js"))


def standalone(browser):
    tab = browser.new_page(offline=True, reduced_motion="reduce")
    network = []
    tab.on(
        "request",
        lambda req: network.append(True) if req.url.startswith("http") else None,
    )
    tab.goto((ROOT / "QuotaPilot-Developer.html").as_uri())
    tab.locator(".dev-send").wait_for()
    tab.evaluate("document.fonts.ready")
    if AXE.exists():
        tab.add_script_tag(path=str(AXE))
    for width, height in [
        (1440, 900),
        (1024, 768),
        (768, 1024),
        (390, 844),
        (320, 640),
    ]:
        tab.set_viewport_size({"width": width, "height": height})
        tab.wait_for_timeout(250)
        assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
        if AXE.exists():
            violations = tab.evaluate("""async () => {
              const values=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
              return (await axe.run(document,{runOnly:{type:'tag',values}}))
                .violations.map(v=>[v.id, v.nodes.map(n=>n.target)]);
            }""")
            assert not violations, (width, violations)
    tab.get_by_role("button", name="Windows", exact=True).click()
    assert "py -3.12" in tab.locator(".dev-command code").first.inner_text()
    tab.locator(".dev-controls select").first.select_option("gemini")
    tab.locator(".dev-send").click()
    expect(tab.locator(".dev-receipt b").first).to_contain_text("Gemini")
    tab.locator(".dev-receipt summary").click()
    tab.locator(".dev-receipt .trace").wait_for()
    assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
    tab.locator(".dev-controls select").last.select_option("64")
    assert not tab.locator(".dev-receipt").count()
    tab.locator(".dev-open").click()
    tab.wait_for_url("**#playground")
    tab.go_back()
    tab.locator(".dev-send").wait_for()
    assert not network
    tab.close()
    print("Standalone passed at five widths. Axe enabled:", AXE.exists())


def verify_clients(browser, tmp, url, admin, client):
    token = (
        client.post("/api/keys", json={}).raise_for_status().json()["key"]
        if admin
        else ""
    )
    tab = browser.new_page(reduced_motion="reduce")
    tab.goto(url + "/#developer")
    if admin:
        tab.get_by_label("Admin token").fill(admin)
        tab.get_by_role("button", name="Unlock console").click()
    expect(tab.locator(".dev-probe")).to_contain_text("4 aliases verified")
    tab.locator(".dev-controls select").first.select_option("gemini")
    tab.locator(".dev-controls select").last.select_option("64")
    tab.locator(".dev-send").click()
    expect(tab.locator(".dev-receipt b").first).to_contain_text("Gemini")
    tab.locator(".dev-receipt summary").click()
    tab.locator(".dev-receipt .trace").wait_for()

    def latest():
        return client.get("/api/state").raise_for_status().json()["history"][0]

    previous = tab.locator(".dev-receipt .dev-command code").inner_text()
    assert previous == latest()["id"]
    commands = {
        "Python": [sys.executable],
        "Node.js": ["node"],
        "cURL": ["sh"],
        "PowerShell": ["pwsh", "-NoProfile", "-File"],
    }
    for language, command in commands.items():
        tab.get_by_role("button", name=language, exact=True).click()
        with tab.expect_download() as event:
            tab.get_by_role("button", name="Download", exact=True).click()
        f = tmp / event.value.suggested_filename
        event.value.save_as(f)
        source = f.read_text()
        assert source == tab.locator(".dev-pre code").text_content()
        assert url in source and '"gemini"' in source and '"max_tokens": 64' in source
        assert ("QP_GATEWAY_KEY" in source) == bool(admin)
        assert not admin or (token not in source and admin not in source)
        if not shutil.which(command[0]):
            print("Runtime unavailable:", language)
            continue
        env = dict(
            os.environ,
            QP_GATEWAY_KEY=token,
            NO_PROXY="127.0.0.1",
            no_proxy="127.0.0.1",
            POWERSHELL_TELEMETRY_OPTOUT="1",
        )
        run = subprocess.run(
            [*command, str(f)],
            cwd=tmp,
            capture_output=True,
            env=env,
            timeout=20,
            check=False,
        )
        assert run.returncode == 0, language
        row = latest()
        assert row["id"] != previous and row["id"].encode() in run.stdout, language
        assert row["selected"] == "Gemini" and row["status"] == 200
        previous = row["id"]
        print(language, "authenticated" if admin else "open", "passed")
    tab.close()


def connected(browser, locked):
    with tempfile.TemporaryDirectory() as folder, socket.socket() as sock:
        tmp = Path(folder)
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        sock.close()
        admin = secrets.token_urlsafe(36) if locked else ""
        url = f"http://127.0.0.1:{port}"
        env = dict(
            os.environ,
            QP_ADMIN=admin,
            QP_MODE="demo",
            QP_DB=str(tmp / "test.sqlite"),
            PYTHON_DOTENV_DISABLED="1",
        )
        process = subprocess.Popen(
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
            headers = {"Authorization": "Bearer " + admin} if locked else {}
            with httpx.Client(base_url=url, headers=headers, trust_env=False) as client:
                for _ in range(150):
                    try:
                        health = client.get("/health").raise_for_status().json()
                        assert health["mode"] == "demo" and health["locked"] == locked
                        break
                    except httpx.ConnectError:
                        time.sleep(0.1)
                else:
                    raise RuntimeError("Demo did not start")
                verify_clients(browser, tmp, url, admin, client)
        finally:
            process.terminate()
            process.wait(timeout=10)


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        standalone(browser)
        connected(browser, False)
        connected(browser, True)
        browser.close()
