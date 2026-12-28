import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

expect.set_options(timeout=15000)
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM") or None,
        args=["--disable-gpu", "--num-raster-threads=2"],
    )
    page = b.new_page(
        offline=True, reduced_motion="reduce", viewport={"width": 1440, "height": 900}
    )
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "request", lambda r: errors.append(r.url) if r.url.startswith("http") else None
    )
    page.goto(
        (Path(__file__).resolve().parents[1] / "QuotaPilot-Preview.html").as_uri()
    )
    # Reduced motion skips automatic playback but still supports a manual replay.
    expect(page.locator(".film-intro")).to_have_count(0)
    page.get_by_label("Play intro", exact=True).click()
    page.wait_for_function(
        "document.querySelector('.air-plane')?.getAnimations()[0]?.currentTime > 100"
    )
    page.keyboard.press("Escape")
    expect(page.locator(".film-intro")).to_have_count(0)
    page.locator("header").get_by_text("Enter cockpit").click()
    expect(page.locator(".stat strong").first).to_have_text("40")
    # Test the selected record in a fly-through with reduced motion.
    fly = page.get_by_role("button", name="Fly route")
    fly.click()
    progress = page.get_by_label("Flight position")
    expect(progress).to_have_value("0")
    expect(page.get_by_label("Play flight", exact=True)).to_be_visible()
    page.get_by_label("Flight sound").click()
    page.get_by_label("Play flight", exact=True).click()
    page.wait_for_function("document.querySelector('.flight-rail input').valueAsNumber > 12")
    page.get_by_label("Pause flight").click()
    page.get_by_label("Flight sound").click()
    page.keyboard.press("ArrowRight")
    for stop, phase in [(308, "Route selection"), (645, "Dispatch"), (910, "Arrival")]:
        progress.fill(str(stop))
        expect(page.locator(".scenic-copy small")).to_contain_text(phase)
    page.get_by_label("Fly at night").click()
    expect(page.get_by_label("Fly in daylight")).to_be_visible()
    page.locator(".scenic-help button").click()
    expect(page.locator(".inspection .trace")).to_be_visible()
    page.keyboard.press("Escape")
    expect(fly).to_be_focused()
    expect(page.locator(".stat strong").first).to_have_text("40")
    # Replaying and scrubbing must leave the recorded history untouched.
    bell = page.get_by_label("Route chimes", exact=True)
    expect(bell).to_have_attribute("aria-pressed", "false")
    bell.click()
    expect(bell).to_have_attribute("aria-pressed", "true")
    bell.click()
    expect(bell).to_have_attribute("aria-pressed", "false")
    strip = page.get_by_label("Recorded request", exact=True)
    expect(strip).to_have_value("39")
    page.get_by_label("Play request history").click()
    expect(strip).to_have_value("0")
    expect(strip).to_have_value("1")
    page.get_by_label("Pause replay").click()
    strip.press("End")
    strip.press("ArrowLeft")
    expect(strip).to_have_value("38")
    strip.press("Enter")
    expect(page.locator(".inspection .trace")).to_be_visible()
    page.keyboard.press("Escape")
    page.get_by_label("Next request", exact=True).click()
    expect(strip).to_have_value("39")
    expect(page.locator(".stat strong").first).to_have_text("40")
    expect(page.locator(".mission .aviation-field img")).to_have_count(3)
    assert page.locator(".mission .aviation-field img").evaluate_all(
        "async links=>{await Promise.all(links.map(img=>img.decode())); return links.every(img=>img.naturalWidth>0)}"
    )
    page.get_by_role("button", name="Traffic report", exact=True).click()
    expect(page.locator(".airspace")).to_have_count(0)
    # A size-contained panorama must grow to fit its controls when collapsed.
    assert page.get_by_label("Show landscape").evaluate(
        """el => {
          const box = el.getBoundingClientRect()
          const parent = el.closest('.mission').getBoundingClientRect()
          return box.top >= parent.top && box.bottom <= parent.bottom
        }"""
    )
    page.get_by_label("Show landscape").click()
    expect(page.locator(".station")).to_have_count(3)
    page.get_by_label("Overview request range").select_option("12")
    expect(page.locator(".stat strong").first).to_have_text("12")
    page.get_by_label("Overview request range").select_option("50")
    page.get_by_role("button", name="Run demo traffic").click()
    expect(page.locator(".stat strong").first).to_have_text("50", timeout=30000)
    expect(page.get_by_role("button", name="Run demo traffic")).to_be_enabled(
        timeout=12000
    )

    def tool(label):
        page.get_by_label("Open navigation").click()
        page.locator("dialog[open] .flight-tabs").get_by_text(label, exact=True).click()

    tool("Quota analytics")
    page.locator(".cap-switch button").last.click()
    page.locator(".ski-car").last.click()
    expect(page.locator(".station-slip strong").first).to_have_text("Cerebras")
    expect(page.locator(".ski-car").last).to_have_attribute("aria-pressed", "true")
    tool("Request history")
    ridge = page.get_by_label("Inspect request latency")
    ridge.fill("3")
    page.get_by_text("Show details", exact=True).click()
    expect(page.locator(".ridge-detail")).to_be_visible()
    page.locator(".profile-controls .take-route").click()
    expect(page.locator(".scenic[open]")).to_be_visible()
    page.keyboard.press("Escape")
    expect(ridge).to_have_value("3")
    page.get_by_label("Filter by provider").select_option("Groq")
    expect(page.locator(".log-provider").first).to_have_text("Groq")
    page.get_by_label("Search requests on this page").fill("sample-")
    expect(page.locator(".log summary").first).to_contain_text("sample-")
    page.get_by_label("Filter requests").select_option("Failed")
    page.get_by_role("button", name="Clear filters").click()
    expect(page.locator(".log summary")).to_have_count(50)
    page.get_by_role("button", name="Older", exact=True).click()
    expect(page.locator(".log summary")).to_have_count(2)
    tool("Providers")
    page.get_by_label("Enable Gemini").uncheck()
    page.get_by_text("Save changes").click()
    expect(page.get_by_role("status")).to_have_text("Saved")
    tool("Playground")
    page.locator(".alias-nav button").last.click()
    expect(page.get_by_label("Model alias")).to_have_value("cerebras")
    page.locator(".alias-nav button").first.click()
    expect(page.get_by_label("Model alias")).to_have_value("pilot-text")
    page.get_by_text("Use example").click()
    page.get_by_text("Send request").click()
    expect(page.locator(".trace")).to_contain_text("Disabled")
    tool("Simulation lab")
    page.get_by_label("Seed").fill("78")
    page.get_by_text("Run simulation").click()
    expect(page.locator(".readout")).to_contain_text("Seed 78")
    race = page.get_by_label("Compare at second")
    expect(race).to_have_value("59")
    lanes = page.locator(".race-lane")
    for i in range(3):
        lanes.nth(i).click()
        total = lanes.nth(i).locator("strong").inner_text().replace(",", "")
        expect(page.locator(".readlegend span").first).to_have_text("● Delivered " + total)
    page.get_by_label("Play comparison").click()
    page.wait_for_function("document.querySelector('.race-foot input').valueAsNumber < 59")
    page.get_by_label("Pause comparison").click()
    race.fill("12")
    expect(page.get_by_label("Inspect second")).to_have_value("12")
    home = page.url.split("#")[0]
    page.close()
    fallback = b.new_page(offline=True, reduced_motion="reduce")
    fallback.add_init_script("""(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        return type === "webgl2" ? null : get.call(this,type,...args)
      }
    })()""")
    fallback.goto(home + "#console")
    expect(fallback.locator(".station")).to_have_count(3)
    assert fallback.locator(".high-ridge").evaluate(
        "async img => {await img.decode(); return img.naturalWidth>0}"
    )
    fallback.get_by_role("button", name="Fly route").click()
    expect(fallback.locator(".alternate .high-ridge")).to_be_visible()
    fallback.get_by_label("Flight position").fill("1000")
    expect(fallback.get_by_label("Replay flight")).to_be_visible()
    fallback.keyboard.press("Escape")
    fallback.locator(".station").last.click()
    expect(fallback.locator(".deck-inspect h2")).to_have_text("Cerebras")
    fallback.close()
    phone = b.new_page(
        offline=True,
        has_touch=True,
        is_mobile=True,
        viewport={"width": 390, "height": 844},
    )
    phone.on("pageerror", lambda e: errors.append(str(e)))
    phone.on(
        "request", lambda r: errors.append(r.url) if r.url.startswith("http") else None
    )
    phone.goto(home + "#home")
    phone.wait_for_function(
        "document.querySelector('.air-plane')?.getAnimations()[0]?.currentTime > 100"
    )
    assert phone.evaluate("!getComputedStyle(document.body).cursor.includes('url(')")
    phone.locator(".skip-intro").tap()
    # Simulate a browser that disallows video, including a user-initiated replay.
    phone.evaluate("""() => {
      HTMLMediaElement.prototype.play = function () {
        return Promise.reject(new DOMException('Restricted','NotAllowedError'))
      }
    }""")
    phone.get_by_label("Play intro", exact=True).tap()
    phone.wait_for_function(
        "document.querySelector('.air-plane')?.getAnimations()[0]?.currentTime > 140"
    )
    expect(phone.locator(".film-intro")).to_have_count(0, timeout=15000)
    for method in ["skip", "auto", "swipe"]:
        if method == "swipe":
            session = phone.context.new_cdp_session(phone)
            for _ in range(4):

                def finger(action, y, session=session):
                    session.send(
                        "Input.dispatchTouchEvent",
                        {
                            "type": action,
                            "touchPoints": [] if y is None else [{"x": 36, "y": y}],
                        },
                    )

                finger("touchStart", 680)
                for y in range(680, 115, -40):
                    finger("touchMove", y)
                finger("touchEnd", None)
                phone.wait_for_timeout(600)
                if phone.url.endswith("#console"):
                    break
        else:
            phone.locator("header").get_by_text("Enter cockpit").tap()
            expect(phone.locator(".direct")).to_be_in_viewport()
            if method == "skip":
                phone.locator(".fly-now").tap()
        expect(phone.locator(".on-board .station")).to_have_count(3, timeout=15000)
        phone.wait_for_timeout(650)
        assert phone.evaluate("scrollY") == 0, method
        if method == "skip":
            phone.get_by_role("button", name="Fly route").tap()
            phone.locator(".crossing-paper").tap(position={"x": 55, "y": 330})
            phone.get_by_label("Exit flight").tap()
            expect(phone.locator(".scenic")).to_have_count(0)
            phone.go_back()
        else:
            phone.get_by_label("Open navigation").tap()
            phone.locator("dialog[open] .brand-qp").tap()
        expect(phone.locator(".air-plane")).to_be_visible()
        phone.wait_for_timeout(620)
        assert phone.evaluate("scrollY") == 0, method
    assert not errors, errors
    print("Standalone preview passed offline with no network requests")
    b.close()
