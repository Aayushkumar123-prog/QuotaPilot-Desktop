"""Verify the optional offline opening, its recorder entry and reduced motion."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
demo = (root / "QuotaPilot-Detour.html").as_uri()
axe = Path(os.getenv("AXE_SCRIPT", root / "frontend/node_modules/axe-core/axe.min.js"))


def inspect(page):
    return page.evaluate("""async () => {
      const tags = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
      const report = await axe.run(document,{runOnly:{type:'tag',values:tags}});
      return report.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
    }""")


def test_demo():
    failed = []
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM"),
            args=["--disable-gpu", "--num-raster-threads=2"],
        )
        page = b.new_page(offline=True, viewport={"width": 1440, "height": 900})
        page.on("pageerror", lambda _: failed.append("runtime"))
        page.on(
            "request",
            lambda r: failed.append("network") if r.url.startswith("http") else None,
        )
        page.goto(demo)
        action = page.locator(".send-flight")
        stops = page.locator(".dt-timeline button")
        opening = page.locator(".dt-opening")
        expect(opening).to_be_visible()
        expect(page.locator(".dt > .direct")).to_have_attribute("inert", "")
        plane_in_intro = opening.locator(".air-plane")
        first = plane_in_intro.bounding_box()
        page.wait_for_timeout(700)
        assert abs(first["x"] - plane_in_intro.bounding_box()["x"]) > 15
        expect(opening).to_have_count(0, timeout=6500)
        expect(page.locator(".dt-plane")).to_be_visible()
        expect(page.locator(".dt > .direct")).not_to_have_attribute("inert", "")
        page.locator(".dt-intro").click()
        expect(opening).to_be_visible()
        page.keyboard.press("Escape")
        expect(opening).to_have_count(0)
        assert page.evaluate("document.body.style.overflow") != "hidden"
        print("Intro motion, natural finish, replay and Escape passed")
        action.focus()
        page.keyboard.press("Enter")
        page.locator(".dt[data-step='2']").wait_for()
        action.click()
        expect(action).to_have_text("Resume flight")
        action.click()
        page.locator(".dt[data-step='4']").wait_for(timeout=12000)
        for i, status in enumerate(("Sent", "429", "200", "331 ms")):
            expect(stops.nth(i)).to_contain_text(status)
        page.locator(".dt-again").click()
        expect(action).to_have_text("Pause flight")
        stops.last.click()
        action.click()
        expect(page.locator(".on-board .station")).to_have_count(3, timeout=12000)
        expect(page.locator(".stat strong").first).to_have_text("41")
        page.locator(".rec-detail").click()
        for value in ("sample-QP041", "Groq / HTTP 429", "Gemini / HTTP 200"):
            expect(page.locator(".deck-inspect .trace")).to_contain_text(value)
        page.keyboard.press("Escape")
        print("Keyboard, playback, pause, replay, runway and both attempts passed")
        page.goto(demo)
        page.reload()
        page.locator(".skip-intro").click()
        expect(opening).to_have_count(0)
        plane = page.locator(".dt-plane")
        plane.wait_for()
        box = plane.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 70, y - 30, steps=6)
        page.mouse.up()
        expect(action).to_have_text("Pause flight")
        page.evaluate("scrollTo(0,document.documentElement.scrollHeight)")
        expect(page.locator(".on-board .station")).to_have_count(3, timeout=9000)
        expect(page.locator(".stat strong").first).to_have_text("41")
        print("Drag and mid-flight scroll passed")
        page.emulate_media(reduced_motion="reduce")
        page.goto(demo)
        page.reload()
        action.wait_for()
        expect(opening).to_have_count(0)
        page.evaluate("document.fonts.ready")
        if axe.exists():
            page.add_script_tag(path=axe)
        for w, h in ((1440, 900), (1024, 768), (768, 1024), (320, 640), (390, 844)):
            page.set_viewport_size({"width": w, "height": h})
            for i in range(4):
                stops.nth(i).click()
                expect(stops.nth(i)).to_have_attribute("aria-current", "step")
                assert page.evaluate(
                    "document.documentElement.scrollWidth<=innerWidth"
                ), (w, i)
                if axe.exists() and w in (1440, 390):
                    problems = inspect(page)
                    print(w, i, problems)
                    failed.extend(problems)
        stops.first.click()
        action.click()
        expect(action).to_have_text("View in cockpit")
        action.click()
        expect(page.locator(".on-board .station")).to_have_count(3, timeout=9000)
        b.close()
    assert not failed, failed
    print("Responsive layout, reduced motion and offline checks passed")


if __name__ == "__main__":
    test_demo()
