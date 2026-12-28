"""Generate the views with the TypeScript illustrator and Chromium Canvas 2D."""

import base64
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

frontend = Path(__file__).resolve().parents[1] / "frontend"
destination = frontend / "src/air/plates"
destination.mkdir(exist_ok=True)
program = subprocess.check_output(
    [
        "node",
        "-e",
        """const {stripTypeScriptTypes} = require('node:module')
        const src = require('fs').readFileSync('src/air/Valley.ts', 'utf-8')
        process.stdout.write(stripTypeScriptTypes(src))""",
    ],
    cwd=frontend,
    text=True,
).replace("export function ", "function ")
with sync_playwright() as runner:
    browser = runner.chromium.launch(
        executable_path=os.getenv("CHROMIUM") or None,
        args=["--disable-gpu", "--num-raster-threads=2"],
    )
    page = browser.new_page(offline=True)
    page.add_script_tag(content=program)
    for name, width, height in [
        ("valley", 2460, 1250),
        ("phone", 920, 1360),
        ("letter", 1900, 550),
    ]:
        page.set_viewport_size(dict(width=width, height=height))
        for night in (False, True):
            variant = name + ("-night" if night else "")
            result = page.evaluate(
                """({width,height,night,banner})=>{
              document.body.innerHTML = '<canvas></canvas><canvas></canvas><canvas></canvas>'
              const root=document.body
              root.style.cssText='width:'+width+'px;height:'+height+'px;margin:0;overflow:hidden'
              paintValley(root,night,banner)
              return Array.from(root.children,el=>el.toDataURL("image/webp",.91).split(",")[1])
            }""",
                dict(width=width, height=height, night=night, banner=name == "letter"),
            )
            for layer, data in enumerate(result):
                (destination / f"{variant}-{layer}.webp").write_bytes(
                    base64.b64decode(data)
                )
            print(variant, flush=True)
    browser.close()
