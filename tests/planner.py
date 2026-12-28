"""Browser checks for the standalone planner. Optional screenshots only cover synthetic budgets."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def audit(t):
    if not os.getenv("AXE_SCRIPT"):
        return
    if not t.evaluate("!!window.axe"):
        t.add_script_tag(path=os.environ["AXE_SCRIPT"])
    issues = t.evaluate(
        """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])"""
    )
    assert not issues, issues


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM") or None,
        args=["--disable-gpu", "--num-raster-threads=2"],
    )
    t = browser.new_page(offline=True, reduced_motion="reduce")
    errors = []
    t.on("pageerror", lambda e: errors.append(type(e).__name__))
    t.on(
        "request",
        lambda r: errors.append("network") if r.url.startswith("http") else None,
    )
    t.set_default_timeout(10000)
    t.goto((Path(__file__).resolve().parents[1] / "QuotaPilot-Planner.html").as_uri())
    expect(t.locator(".day-ticket")).to_be_visible()
    for w, h in [(1440, 900), (1024, 768), (768, 1024), (390, 844), (320, 640)]:
        t.set_viewport_size({"width": w, "height": h})
        t.evaluate("document.fonts.ready")
        t.wait_for_timeout(240)
        if os.getenv("PLANNER_SHOTS"):
            t.screenshot(
                path=str(Path(os.environ["PLANNER_SHOTS"]) / f"day{w}.jpg"),
                full_page=True,
            )
        assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if w in (1440, 390):
            audit(t)
        if w == 1440:
            t.get_by_label("Use dark mode", exact=True).click()
            t.wait_for_timeout(500)
            audit(t)
            t.get_by_label("Use light mode", exact=True).click()
        print("planner", w)
    t.get_by_label("Routine", exact=True).fill("300")
    expect(t.locator(".day-fit")).to_contain_text("short")
    t.get_by_label("Important", exact=True).fill("63")
    t.locator(".day-protect").click()
    assert (
        sum(
            int(t.get_by_label(n + " reserve").input_value())
            for n in ("Groq", "Gemini")
        )
        == 63
    )
    t.get_by_role("button", name="Block paid").click()
    for n in ["Groq", "Gemini"]:
        t.get_by_label(n + " reserve").fill("100")
    expect(t.locator(".day-fit")).to_contain_text("0 routine")
    t.get_by_role("button", name="Save plan").click()
    expect(t.locator(".day-actions")).to_contain_text("applied")
    t.get_by_text("Try in Playground").click()
    t.get_by_text("Use example", exact=True).click()
    t.get_by_text("Preview route", exact=True).click()
    expect(t.locator(".day-result")).to_contain_text("No eligible route")
    t.get_by_label("Workload").select_option("important")
    t.get_by_text("Preview route", exact=True).click()
    expect(t.locator(".day-result")).to_contain_text("Would use")
    audit(t)
    assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
    t.get_by_text("Send request", exact=True).click()
    expect(t.locator(".reply")).to_be_visible()
    assert not errors, errors
    browser.close()
    print("Planner checks passed")
