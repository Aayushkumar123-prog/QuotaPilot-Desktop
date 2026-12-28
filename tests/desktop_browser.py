"""Exercise packaged assets and pairing through an isolated local gateway."""

import os
import secrets
import socket
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import Response
from playwright.sync_api import expect, sync_playwright

from desktop.session import Desktop

stub = FastAPI()


@stub.get("/v1/models")
async def models():
    return {"data": [{"id": "sample-1"}]}


credentials = [secrets.token_hex(16) for _ in range(2)]
calls = []


@stub.post("/v1/chat/completions")
async def complete(request: Request):
    auth = request.headers.get("authorization", "").removeprefix("Bearer ")
    if auth not in credentials:
        return Response(status_code=403)
    calls.append(credentials.index(auth) + 1)
    if len(calls) == 4:
        return Response(status_code=401)
    return {
        "choices": [{"message": {"content": "ok"}}],
        "usage": {"total_tokens": 9, "prompt_tokens": 6, "completion_tokens": 3},
    }


def start(app):
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    server = uvicorn.Server(
        uvicorn.Config(
            app,
            log_level="critical",
            access_log=False,
            lifespan="off",
            interface="asgi3",
        )
    )
    thread = threading.Thread(
        target=server.run, kwargs={"sockets": [sock]}, daemon=True
    )
    thread.start()
    for _ in range(150):
        if server.started:
            break
        time.sleep(0.02)
    assert server.started
    return server, "http://127.0.0.1:" + str(sock.getsockname()[1])


def audit(t):
    if not os.getenv("AXE_SCRIPT"):
        return
    if not t.evaluate("!!window.axe"):
        t.add_script_tag(path=os.environ["AXE_SCRIPT"])
    issues = t.evaluate(
        """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])"""
    )
    assert not issues, issues


with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
    desktop = Desktop(Path(folder))
    server, url = start(desktop)
    other, base = start(stub)
    browser = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM") or None,
        args=["--disable-gpu", "--num-raster-threads=2"],
    )
    try:
        t = browser.new_page(reduced_motion="reduce")
        t.set_default_timeout(10000)
        errors = []
        t.on("pageerror", lambda _: errors.append("runtime"))
        if os.getenv("AXE_SCRIPT"):
            t.add_init_script(path=os.environ["AXE_SCRIPT"])
        t.goto(url + "/#pair=" + desktop.ticket())
        t.locator(".desk").wait_for()
        assert t.url == url + "/#setup"
        for w, h in [(1440, 900), (1024, 768), (768, 1024), (390, 844), (320, 640)]:
            t.set_viewport_size({"width": w, "height": h})
            t.evaluate("document.fonts.ready")
            t.wait_for_timeout(250)
            if os.getenv("DESK_SHOTS"):
                t.screenshot(
                    path=str(Path(os.environ["DESK_SHOTS"]) / f"desk{w}.jpg"),
                    full_page=True,
                )
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            print(w, "passed")
            if w in (390, 1440):
                audit(t)
        t.get_by_text("Add another route").click()
        t.get_by_label("Remove route 2").click()
        t.locator(".ds-route select").first.select_option("Custom")
        t.get_by_label("Trusted base URL").fill(base + "/v1")
        t.get_by_role("button", name="Find models", exact=True).click()
        t.get_by_label("Available models").select_option("sample-1")
        t.get_by_text("Add another key").click()
        fields = t.locator(".ds-route input[type=password]")
        fields.first.fill(credentials[0])
        fields.last.fill(credentials[0])
        t.get_by_role("alert").filter(has_text="already on this route").wait_for()
        fields.last.fill(credentials[1])
        t.get_by_label("Text model ID").fill("sample-1")
        submit = t.get_by_text("Connect routes", exact=True)
        assert not submit.is_enabled()
        t.get_by_label("I approve", exact=False).check()
        submit.click()
        expect(t.locator(".ds-live")).to_contain_text("sample-1")
        assert t.evaluate(
            "JSON.stringify({...localStorage,...sessionStorage}).indexOf('sample-1')===-1"
        )
        t.get_by_text("Create editor key").click()
        expect(t.get_by_label("Copy editor key")).to_be_visible()
        t.locator(".ds-ticket a").click()
        model = t.get_by_label("Model alias")
        model.select_option("custom")
        slot = t.get_by_label("Provider key")
        slot.wait_for()
        t.get_by_label("User message").fill("sample")
        for pick, expected in [("", 1), ("", 2), ("2", 2), ("", 2)]:
            slot.select_option(pick)
            count = len(calls)
            t.get_by_text("Preview route", exact=True).click()
            expect(t.locator(".day-result")).to_contain_text(
                "Key " + str(1 if count == 3 else expected)
            )
            assert len(calls) == count
            with t.expect_response(
                lambda r: r.url.endswith("/v1/chat/completions")
            ) as result:
                t.get_by_text("Send live request", exact=True).click()
            assert (
                result.value.status == 200
                and result.value.json()["key_slot"] == expected
            )
            expect(t.locator(".reply-panel .between .micro").first).to_contain_text(
                "Key " + str(expected)
            )
            expect(t.get_by_text("Send live request", exact=True)).to_be_enabled()
        assert calls == [1, 2, 2, 1, 2]
        model.select_option("pilot-text")
        expect(slot).to_have_count(0)
        t.evaluate("location.hash='analytics'")
        ledger = t.locator(".key-ledger")
        expect(ledger).to_contain_text("1 failed")
        expect(ledger).to_contain_text("27 tokens")
        for w in (1440, 1024, 768, 390, 320):
            t.set_viewport_size({"width": w, "height": 900})
            t.wait_for_timeout(180)
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if os.getenv("DESK_SHOTS"):
                t.locator(".key-activity").screenshot(
                    path=str(Path(os.environ["DESK_SHOTS"]) / f"keys{w}.png")
                )
            if w in (1440, 390):
                audit(t)
        print("Rotation, manual pin, key failover and analytics passed")
        t.evaluate("location.hash='setup'")
        t.get_by_text("Disconnect all").click()
        expect(t.locator(".ds-badge")).to_have_text("Demo")
        t.reload()
        expect(t.locator(".desk-locked")).to_be_visible()
        assert not errors
        print(
            "Pair, discovery, approval, live session, key, disconnect and lock passed"
        )
    finally:
        browser.close()
        server.should_exit = True
        other.should_exit = True
