"""Double-click launcher. The system browser hosts the cockpit on loopback."""

import os
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

import uvicorn

from desktop.session import Desktop

ROOT = Path(__file__).resolve().parent


def location():
    if sys.platform == "win32":
        return Path(os.environ["LOCALAPPDATA"]) / "QuotaPilot" / "Data"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "QuotaPilot"
    return Path.home() / ".local" / "share" / "QuotaPilot"


def message(body):
    if sys.platform == "win32":
        import ctypes

        ctypes.windll.user32.MessageBoxW(None, body, "QuotaPilot", 0x40)
    elif sys.platform == "darwin":
        import subprocess

        subprocess.run(
            ["osascript", "-e", 'display alert "QuotaPilot" message "' + body + '"'],
            check=False,
        )
    else:
        print(body)


def main():
    home = location()
    desk = Desktop(home)
    sock = socket.socket()
    if sys.platform == "win32":
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    try:
        sock.bind(("127.0.0.1", 8000))
    except OSError:
        message(
            "Port 8000 is busy. If QuotaPilot is already running, open the cockpit from its paper plane icon."
        )
        return
    server = uvicorn.Server(
        uvicorn.Config(
            desk,
            host="127.0.0.1",
            port=8000,
            interface="asgi3",
            lifespan="off",
            log_config=None,
            access_log=False,
            log_level="critical",
            workers=1,
            timeout_graceful_shutdown=3,
        )
    )
    thread = threading.Thread(
        target=server.run, kwargs={"sockets": [sock]}, daemon=True
    )
    thread.start()
    for _ in range(200):
        if server.started:
            break
        time.sleep(0.025)
    if not server.started:
        raise RuntimeError()

    def show():
        webbrowser.open("http://127.0.0.1:8000/#pair=" + desk.ticket())

    try:
        import pystray
        from PIL import Image

        def exit_app(icon):
            icon.stop()

        menu = pystray.Menu(
            pystray.MenuItem("Open cockpit", show, default=True),
            pystray.MenuItem("Quit QuotaPilot", exit_app),
        )
        tray = pystray.Icon(
            "QuotaPilot", Image.open(ROOT / "desktop" / "plane.png"), "QuotaPilot", menu
        )

        def ready(icon):
            icon.visible = True
            show()

        threading.Thread(target=desk.updates.watch, daemon=True).start()
        tray.run(setup=ready)
    finally:
        desk.updates.stop.set()
        server.should_exit = True
        thread.join(5)
        sock.close()


if __name__ == "__main__":
    try:
        main()
    except Exception:  # noqa: BLE001 -- GUI entrypoint must not expose tracebacks
        message(
            "QuotaPilot could not start. Check folder access and reinstall the app if needed."
        )
