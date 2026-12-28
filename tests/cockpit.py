"""Exercise the tracker offline and with a separate client on an isolated gateway."""

import os
import tempfile
import threading
import time
from pathlib import Path

import httpx
import uvicorn
from playwright.sync_api import expect, sync_playwright

from backend.main import create_app
from backend.providers import Answer

root = Path(__file__).resolve().parents[1]
axe = Path(os.getenv("AXE_SCRIPT", root / "frontend/node_modules/axe-core/axe.min.js"))


def audit(page):
    page.locator(".br-modal").evaluate(
        "el=>Promise.all(el.getAnimations().map(a=>a.finished))"
    )
    if not axe.exists():
        return
    if not page.evaluate("!!window.axe"):
        page.add_script_tag(path=axe)
    results = page.evaluate(
        """async()=> (await axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])"""
    )
    assert not results, results


def offline(browser):
    errors = []
    page = browser.new_page(offline=True, viewport={"width": 1440, "height": 900})
    page.on("pageerror", lambda _: errors.append("runtime"))
    page.on(
        "request",
        lambda r: errors.append("network") if r.url.startswith("http") else None,
    )
    page.goto((root / "QuotaPilot-Detour.html").as_uri() + "#console")
    expect(page.locator(".br-dial")).to_have_count(3)
    for w, h in ((390, 844), (1440, 900)):
        page.set_viewport_size({"width": w, "height": h})
        page.locator(".br-dial").last.click()
        expect(page.locator(".deck-inspect h2")).to_have_text("Cerebras")
        page.keyboard.press("Escape")
        page.locator(".br-radar").click()
        expect(page.locator(".br-list button")).to_have_count(8)
        audit(page)
        page.locator(".br-list button").first.click()
        expect(page.locator(".br-page h2")).to_have_text("QP 040")
        audit(page)
        page.keyboard.press("Escape")
    page.locator(".run").click()
    expect(page.locator(".br-way button").first).to_be_visible(timeout=4000)
    expect(page.locator(".run")).to_be_enabled(timeout=18000)
    page.locator(".br-radar").click()
    page.locator(".br-back").click()
    page.locator(".br-list button").filter(has_text="QP 043").click()
    expect(page.locator(".br-page li")).to_have_count(2)
    expect(page.locator(".br-page li").first).to_contain_text("429")
    expect(page.locator(".br-page li").last).to_contain_text("200")
    page.locator(".br-page footer button").last.click()
    expect(page.locator(".br-way path").first).to_have_attribute("pathLength", "1")
    expect(page.locator(".br-way button").first).to_be_visible()
    page.locator(".br-way button").first.evaluate("node=>node.click()")
    expect(page.locator(".br-page h2")).to_have_text("QP 043")
    page.locator(".br-page footer button").first.click()
    expect(page.locator(".deck-inspect .trace")).to_contain_text("preview-43")
    page.keyboard.press("Escape")
    expect(page.locator(".stat strong").first).to_have_text("50")
    assert not errors, errors
    page.close()
    print("Offline gauges, tracker, retry, replay and route details passed")


def connected(browser):
    import asyncio
    import socket

    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        os.environ.update(
            QP_MODE="demo", QP_DB=str(Path(tmp) / "demo.sqlite"), QP_ADMIN=""
        )
        sock.bind(("127.0.0.1", 0))
        app = create_app()

        async def limited(*args):
            await asyncio.sleep(1.2)
            return Answer(429, wait=9)

        app.state.engine.lanes["Groq"].adapter.execute = limited
        server = uvicorn.Server(
            uvicorn.Config(app, log_level="warning", access_log=False)
        )
        runner = threading.Thread(
            target=server.run, kwargs={"sockets": [sock]}, daemon=True
        )
        runner.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            url = "http://127.0.0.1:" + str(sock.getsockname()[1])
            t = browser.new_page(viewport={"width": 1366, "height": 768})
            t.goto(url + "/#console")
            expect(t.locator(".br-radar")).to_contain_text("Connected")
            result = []

            def outside():
                r = httpx.post(
                    url + "/v1/chat/completions",
                    json={
                        "model": "pilot-text",
                        "messages": [{"role": "user", "content": "test"}],
                    },
                    trust_env=False,
                    timeout=12,
                )
                result.append(r.headers["x-request-id"])

            thread = threading.Thread(target=outside)
            thread.start()
            expect(t.locator(".br-radar b")).to_have_text("1 in flight")
            t.locator(".br-lcd").click()
            expect(t.locator(".br-page li")).to_have_count(2)
            expect(t.locator(".br-page li").last).to_contain_text("200")
            thread.join()
            expect(t.locator(".br-code")).to_have_text(result[0])
            expect(t.locator(".stat strong").first).to_have_text("1")
            t.close()
            print(
                "External request tracked while pending, through retry and successful delivery"
            )
        finally:
            server.should_exit = True
            runner.join(12)


if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM"),
            args=["--disable-gpu", "--num-raster-threads=2"],
        )
        offline(b)
        connected(b)
        b.close()
