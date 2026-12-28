"""Run against an isolated demo server. The test sets temporary budgets and issues a demo key."""

import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

expect.set_options(timeout=15000)
root = Path(__file__).resolve().parents[1]
url = "http://127.0.0.1:8231"


def inspect(browser):
    errors = []

    def page(w, h):
        t = browser.new_page(
            viewport={"width": w, "height": h},
            reduced_motion="reduce" if w != 1440 else "no-preference",
        )
        t.set_default_timeout(25000)
        t.on("pageerror", lambda e: errors.append(str(e)))
        t.on(
            "console",
            lambda msg: errors.append(msg.text[:200]) if msg.type == "error" else None,
        )
        t.goto(url, wait_until="networkidle")
        t.evaluate("document.fonts.ready")
        return t

    def shot(t, name):
        assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
        t.screenshot(path=root / "screenshots" / (name + ".png"))

    t = page(1440, 900)
    # Page evaluation avoids injecting eval into a server with a strict script CSP.
    for _ in range(90):
        if t.evaluate(
            "document.querySelector('.air-plane')?.getAnimations()[0]?.currentTime > 120"
        ):
            break
        t.wait_for_timeout(30)
    else:
        raise AssertionError("The plane animation did not start")
    assert t.locator(".film-intro video, .film-intro img").count() == 0
    plane = t.locator(".air-plane")
    start_x = plane.bounding_box()["x"]
    t.wait_for_timeout(680)
    assert plane.bounding_box()["x"] < start_x - 65
    assert t.locator(".flight-dash").count() > 15
    shot(t, "intro")
    t.locator(".film-intro").wait_for(state="detached")
    t.wait_for_timeout(1250)
    assert t.locator(".air-film, .air-paper, .air-end").count() == 0
    assert t.locator(".flight-dash").count() == 0
    if t.evaluate("matchMedia('(hover: hover) and (pointer: fine)').matches"):
        assert t.evaluate(
            "getComputedStyle(document.body).cursor.includes('data:image/svg+xml')"
        )
        assert t.locator(".intro-link").evaluate(
            "el=>getComputedStyle(el).cursor.endsWith('pointer')"
        )
        t.mouse.move(193, 246)
        t.mouse.move(427, 245, steps=8)
        assert t.locator(".pointer-wake").evaluate_all(
            "els => els.some(e=>!!e.style.translate)"
        )
    box = t.locator(".air-plane").bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    t.mouse.move(x, y)
    t.mouse.down()
    t.mouse.move(x - 195, y - 80, steps=9)
    t.mouse.up()
    t.wait_for_timeout(550)
    assert t.locator(".air-plane").bounding_box()["x"] < box["x"] - 100
    t.locator(".air-plane").press("Home")
    t.wait_for_timeout(700)
    shot(t, "landing")
    t.get_by_role("button", name="Take Groq offline").click()
    expect(t.locator(".air-base")).to_contain_text("Gemini")
    t.get_by_label("Toggle navigation").click()
    t.locator("nav").get_by_text("Route demo").click()
    t.get_by_label("Reset routing demo").click()
    video = t.locator(".film-stage video")
    expect(video).to_have_js_property("duration", 6)
    t.get_by_label("Groq · Take offline").click()
    expect(t.locator(".air-result strong")).to_contain_text("Gemini")
    t.get_by_label("Reset routing demo").click()
    t.get_by_label("Demo scenario").select_option("2")
    expect(t.locator(".air-result strong")).to_contain_text("Gemini")
    t.locator(".film-nav button").nth(2).click()
    expect(t.locator(".film-copy")).to_contain_text("Reserve a seat.")

    def wait_for_frame(condition):
        for _ in range(100):
            if t.evaluate(
                "document.querySelector('.film-stage video').currentTime" + condition
            ):
                return
            t.wait_for_timeout(100)
        raise AssertionError("Scroll video didn't seek to chapter " + condition)

    wait_for_frame(">3")
    t.wait_for_timeout(600)
    shot(t, "engine")
    t.locator(".film-nav button").first.click()
    wait_for_frame("<1")
    t.get_by_text("← QuotaPilot").click()
    t.get_by_label("Toggle navigation").click()
    t.locator("nav").get_by_text("Simulation lab").click()
    t.wait_for_timeout(1000)
    lab = t.locator(".lab")
    lab.get_by_label("Seed").fill("92")
    lab.get_by_text("Run simulation").click()
    expect(lab).to_contain_text("Seed 92")
    lab.get_by_text("Round robin", exact=True).first.click()
    expect(lab.locator("button[aria-pressed=true]")).to_have_text("Round robin")
    lab.get_by_text("Reset", exact=True).click()
    expect(lab).to_contain_text("Seed 117")
    t.goto(url + "/#home")
    t.locator("header").get_by_text("Enter cockpit").click()
    expect(t.locator(".on-board .deck")).to_be_visible()
    t.locator(".topline .brand-qp").click()
    t.wait_for_timeout(1330)
    t.evaluate(
        "scrollTo({top:(document.body.scrollHeight-innerHeight)*.67,behavior:'instant'})"
    )
    expect(t.locator(".fly-now")).to_be_visible()
    t.wait_for_timeout(280)
    shot(t, "approach")
    t.mouse.wheel(0, -540)
    expect(t.locator(".fly-now")).to_be_hidden()
    t.mouse.wheel(0, 900)
    expect(t.locator(".on-board .deck")).to_be_visible()
    t.wait_for_timeout(820)
    t.get_by_role("button", name="Console guide").click()
    expect(t.get_by_role("dialog", name="Console guide")).to_be_visible()
    t.keyboard.press("Escape")
    expect(t.locator(".how-sheet")).to_be_hidden()
    t.locator(".paper-hud").drag_to(t.locator(".station").last)
    expect(t.locator(".deck-inspect h2")).to_have_text("Cerebras")
    expect(t.locator(".deck-inspect")).to_be_visible()
    t.keyboard.press("Escape")
    t.locator(".paper-hud").press("ArrowRight")
    t.keyboard.press("Enter")
    expect(t.locator(".deck-inspect")).to_be_visible()
    t.get_by_label("Close details").click()
    t.mouse.move(40, 35)
    t.get_by_role("button", name="Run demo traffic").click()
    expect(t.locator(".stat strong").first).to_have_text("12", timeout=35000)
    t.wait_for_timeout(2100)
    shot(t, "console")
    t.locator(".switcher").get_by_text("Tokens").click()
    expect(t.locator(".plot-area")).to_have_attribute("data-tokens", "true")
    t.locator(".plot-area input").press("ArrowLeft")
    t.locator(".plot-area input").press("Enter")
    expect(t.locator(".inspection .trace")).to_be_visible()
    t.keyboard.press("Escape")
    t.locator(".switcher").get_by_text("Latency").click()
    t.get_by_role("button", name="Traffic report", exact=True).click()
    expect(t.locator(".ops")).to_have_class(re.compile("compact"))
    t.get_by_label("Show landscape").click()
    t.wait_for_timeout(300)
    t.locator(".recent button.req").first.click()
    expect(t.locator(".inspection .trace")).to_be_visible()
    t.keyboard.press("Escape")
    t.get_by_label("Use dark mode").click()
    t.wait_for_timeout(500)
    t.evaluate("window.scrollTo(0, 0)")
    t.mouse.move(40, 35)
    t.wait_for_timeout(400)
    shot(t, "night")
    t.get_by_label("Open route map", exact=True).click()
    expect(t.locator(".heading h1")).to_have_text("Route map")
    t.keyboard.press("Escape")
    expect(t.locator(".on-board .deck")).to_be_visible()
    t.keyboard.press("Control+k")
    t.get_by_label("Find a command").fill("route map")
    t.keyboard.press("Enter")
    expect(t.locator(".heading h1")).to_have_text("Route map")
    t.wait_for_timeout(2000)
    shot(t, "map")
    t.locator(".aircraft.latest").click()
    expect(t.locator(".inspection .trace")).to_be_visible()
    t.keyboard.press("Escape")
    expect(t.locator(".inspection")).not_to_be_visible()
    t.get_by_label("Use light mode").click()

    def tool(label):
        t.get_by_label("Open navigation").click()
        t.locator("dialog[open] .flight-tabs").get_by_text(label, exact=True).click()

    tool("Providers")
    t.get_by_label("Enable Groq").uncheck()
    t.get_by_text("Save changes").click()
    expect(t.get_by_role("status")).to_have_text("Saved")
    tool("Playground")
    t.get_by_label("User message").fill("")
    t.wait_for_timeout(550)
    shot(t, "playground")
    t.get_by_label("User message").fill("Test routing")
    t.get_by_text("Send request").click()
    expect(t.locator(".trace")).to_contain_text("Disabled")
    expect(t.locator(".reply")).to_contain_text("Simulated reply")
    tool("Request history")
    expect(t.locator(".spark")).to_be_visible()
    t.locator(".spark").press("ArrowLeft")
    t.locator(".log summary").first.click()
    expect(t.locator(".log details[open]")).to_contain_text("Highest score")
    tool("Quota analytics")
    expect(t.locator(".dial-wrap")).to_have_count(3)
    shot(t, "analytics")
    expect(t.locator(".forecast")).to_have_count(3)
    tool("Routing settings")
    expect(t.locator(".factors")).to_be_visible()
    t.get_by_label("Priority").select_option("Latency")
    t.get_by_text("Save changes").click()
    expect(t.get_by_role("status")).to_have_text("Saved")
    tool("API keys")
    t.get_by_text("Create key").click()
    expect(t.locator("pre")).to_contain_text("qp_")
    t.on("dialog", lambda dialog: dialog.accept())
    t.get_by_role("button", name="Revoke", exact=True).click()
    expect(t.locator("pre")).to_have_count(0)
    tool("Documentation")
    expect(t.locator(".docs")).to_contain_text("GET /v1/models")
    tool("Simulation lab")
    t.wait_for_timeout(1000)
    shot(t, "lab")
    t.close()
    for w, h in [(1024, 768), (768, 1024), (390, 844)]:
        t = page(w, h)
        shot(t, "landing-" + str(w))
        t.keyboard.press("Tab")
        assert t.evaluate("document.activeElement.classList.contains('air-plane')")
        assert t.locator(".film-intro").count() == 0
        jet = t.locator(".air-plane")
        box = jet.bounding_box()
        assert box["width"] > w * 0.33
        t.keyboard.press("ArrowLeft")
        t.wait_for_timeout(140)
        assert t.evaluate(
            "x=>document.querySelector('.air-plane').getBoundingClientRect().x<x-20",
            arg=box["x"],
        )
        t.keyboard.press("Enter")
        t.get_by_role("button", name="Take Groq offline").click()
        expect(t.locator(".air-base")).to_contain_text("Gemini")
        t.get_by_role("button", name="Take Gemini offline").click()
        t.get_by_role("button", name="Take Cerebras offline").click()
        expect(t.locator(".air-base")).to_contain_text("No routes available")
        t.get_by_role("button", name="Restore routes").click()
        expect(t.locator(".air-base")).to_contain_text("Groq")
        t.get_by_label("Toggle navigation").click()
        t.locator("nav").get_by_text("How it works").click()
        t.locator(".film-nav button").last.click()
        expect(t.locator(".film-copy")).to_contain_text("Change course.")
        t.get_by_text("← QuotaPilot").click()
        t.locator("header").get_by_text("Enter cockpit").click()
        expect(t.locator(".station")).to_have_count(3)
        expect(t.locator(".run")).to_be_in_viewport()
        expect(t.locator(".open-menu")).to_be_in_viewport()
        t.wait_for_timeout(420)
        shot(t, "console-" + str(w))
        t.locator(".station").first.click()
        expect(t.locator(".deck-inspect h2")).to_have_text("Groq")
        t.get_by_label("Close details").click()
        t.get_by_label("Open navigation").click()
        t.locator(".flight-tabs:visible").get_by_text("Simulation lab").click()
        expect(t.locator(".bars")).to_be_visible()
        assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
        t.close()
    assert not errors, errors
    print("Browser checks passed at 1440, 1024, 768, 390. No console errors.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        env = {
            **os.environ,
            "QP_MODE": "demo",
            "QP_DB": str(Path(tmp) / "browser.sqlite"),
            "QP_ADMIN": "",
        }
        proc = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.main:create_app",
                "--factory",
                "--port",
                "8231",
                "--log-level",
                "warning",
            ],
            env=env,
            cwd=root,
        )
        try:
            for _ in range(60):
                if proc.poll() is not None:
                    raise RuntimeError("Isolated server failed")
                try:
                    if (
                        httpx.get(url + "/health", trust_env=False).json()["mode"]
                        == "demo"
                    ):
                        break
                except httpx.HTTPError:
                    time.sleep(0.1)
            browser = p.chromium.launch(
                executable_path=os.getenv("CHROMIUM") or None,
                args=["--disable-gpu", "--num-raster-threads=2"],
            )
            print(browser.version)
            inspect(browser)
            browser.close()
        finally:
            proc.terminate()
            proc.wait()
