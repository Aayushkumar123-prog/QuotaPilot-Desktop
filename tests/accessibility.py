"""Check the offline console with a locally installed copy of axe-core."""

import os
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

root = Path(__file__).resolve().parents[1]
axe = Path(os.getenv("AXE_SCRIPT", root / "frontend/node_modules/axe-core/axe.min.js"))
preview = (root / "QuotaPilot-Preview.html").as_uri()
pages = (
    "console",
    "analytics",
    "requests",
    "providers",
    "playground",
    "settings",
    "map",
    "simulator",
    "docs",
)


def inspect(tab: Page, label: str):
    # Keep only rule names and counts. HTML and user inputs stay in the browser.
    issues = tab.evaluate(
        """async () => {
            const tags = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
            const report = await axe.run(document, {runOnly:{type:'tag',values:tags}});
            return report.violations.map(v=>[v.id,v.nodes.length]);
        }"""
    )
    print(label, issues)
    assert not issues, label


def audit():
    if not axe.exists():
        raise RuntimeError(
            "Install axe-core as described in README.md or set AXE_SCRIPT."
        )
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM") or None,
            args=["--disable-gpu", "--num-raster-threads=2"],
        )
        for w, h in ((1440, 960), (390, 844)):
            tab = browser.new_page(
                viewport={"width": w, "height": h},
                offline=True,
                reduced_motion="reduce",
            )
            tab.goto(preview + "#console")
            tab.locator(".deck").wait_for()
            tab.evaluate("document.fonts.ready")
            tab.add_script_tag(path=axe)
            for name in pages:
                tab.evaluate("v=>location.hash=v", name)
                tab.locator('[data-page="' + name + '"]').wait_for()
                tab.evaluate("document.fonts.ready")
                inspect(tab, f"{w} {name}")
                if name == "analytics":
                    tab.locator(".cap-switch button").last.click()
                    tab.locator(".ski-car").last.click()
                    inspect(tab, f"{w} token balances")
                if name == "requests":
                    tab.get_by_label("Inspect request latency").fill("2")
                    tab.get_by_text("Show details", exact=True).click()
                    inspect(tab, f"{w} ridge details")
                    tab.get_by_text("Hide details", exact=True).click()
                if name == "console":
                    tab.get_by_role("button", name="Fly route").click()
                    tab.locator(".scenic[open]").wait_for()
                    inspect(tab, f"{w} flight")
                    tab.get_by_label("Flight position").fill("960")
                    tab.get_by_label("Fly at night").click()
                    inspect(tab, f"{w} flight at night")
                    tab.keyboard.press("Escape")
                    tab.locator(".scenic").wait_for(state="detached")
                    tab.get_by_label("Open navigation").click()
                    inspect(tab, f"{w} navigation")
                    tab.keyboard.press("Escape")
                    tab.locator(".paper-hud").press("ArrowRight")
                    tab.locator(".paper-hud").press("Enter")
                    tab.locator(".deck-inspect[open]").wait_for()
                    inspect(tab, f"{w} provider details")
                    tab.keyboard.press("Escape")
                if w == 1440:
                    tab.get_by_label("Use dark mode").click()
                    inspect(tab, f"{w} {name} night")
                    tab.get_by_label("Use light mode").click()
            tab.close()
        browser.close()


if __name__ == "__main__":
    audit()
