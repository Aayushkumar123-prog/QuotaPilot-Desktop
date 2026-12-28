"""Assemble native app trees with redistributable interpreters and pre-installed wheels."""

import hashlib
import plistlib
import shutil
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
stage = Path(sys.argv[1]).resolve()
platform = sys.argv[2]
ignore = shutil.ignore_patterns(
    "__pycache__", "*.pyc", "*.pyo", "Xlib", "python_xlib*", "*.nsi", "bundle.py"
)


def check(name, digest):
    with (stage / name).open("rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != digest:
            raise ValueError("Unexpected interpreter download")


def copy(src, dst):
    shutil.copytree(src, dst, ignore=ignore, dirs_exist_ok=True)


def common(path):
    path.mkdir(parents=True, exist_ok=True)
    for rel in ("backend", "desktop", "frontend/dist"):
        copy(root / rel, path / rel)
    for rel in ("desktop_app.py", "LICENSE", "docs/notices.txt"):
        shutil.copy2(root / rel, path)


if platform == "windows":
    check("win.zip", "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3")
    app = stage / "payload"
    common(app)
    with zipfile.ZipFile(stage / "win.zip") as z:
        z.extractall(app / "runtime")
    copy(stage / "windows", app / "runtime" / "packages")
    (app / "runtime" / "python312._pth").write_text(
        "python312.zip\n.\n..\npackages\nimport site\n"
    )
    shutil.copy2(root / "desktop" / "setup.nsi", stage)
elif platform == "mac":
    import tarfile

    from PIL import Image

    check(
        "mac.tar.gz", "608715a9847420a9928bdf8d2fb8138b85fdd688880a5f957c25513160597255"
    )
    if not (stage / "base").exists():
        with tarfile.open(stage / "mac.tar.gz") as tar:
            tar.extractall(stage / "base", filter="data")
    contents = stage / "image" / "QuotaPilot.app" / "Contents"
    res = contents / "Resources"
    common(res)
    macos = contents / "MacOS"
    macos.mkdir(exist_ok=True)
    with (contents / "Info.plist").open("wb") as f:
        plistlib.dump(
            {
                "CFBundleIdentifier": "local.quotapilot.desktop",
                "CFBundleExecutable": "QuotaPilot",
                "CFBundlePackageType": "APPL",
                "CFBundleName": "QuotaPilot",
                "CFBundleDisplayName": "QuotaPilot",
                "CFBundleShortVersionString": "1.2.0",
                "CFBundleVersion": "120",
                "CFBundleIconFile": "plane.icns",
                "LSMinimumSystemVersion": "14.0",
                "LSUIElement": True,
                "NSHighResolutionCapable": True,
            },
            f,
        )
    Image.open(root / "desktop" / "plane.png").save(res / "plane.icns")
    launcher = macos / "QuotaPilot"
    launcher.write_text("""#!/bin/sh
set -eu
cd "$(dirname "$0")/../Resources"
exec ./runtime/bin/python3.12 -EsB ./desktop_app.py
""")
    launcher.chmod(0o755)
    base = stage / "base" / "python"
    target = res / "runtime"
    for f in ("bin/python3.12", "lib/libpython3.12.dylib"):
        (target / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(base / f, target / f)
    stdlib = target / "lib" / "python3.12"
    shutil.copytree(
        base / "lib" / "python3.12",
        stdlib,
        ignore=shutil.ignore_patterns(
            "site-packages", "ensurepip", "idlelib", "__pycache__", "*.pyc"
        ),
        dirs_exist_ok=True,
    )
    copy(stage / "mac", stdlib / "site-packages")
    (stage / "image" / "Install.txt").write_text(
        "Copy QuotaPilot to Applications. Requires Apple silicon and macOS 14+. This beta has no Developer ID signature or notarization. If blocked, use the source version. Quit from the menu bar before replacing the app."
    )
else:
    raise ValueError("Choose mac or windows")
