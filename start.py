"""Start a single-worker local gateway. Defaults to the offline simulator."""

import argparse
import hashlib
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import venv
import webbrowser
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parent


def runtime():
    env = ROOT / ".venv-qp"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    manifest = ROOT / "requirements.txt"
    fingerprint = hashlib.sha256(manifest.read_bytes()).hexdigest()
    stamp = env / ".installed"
    if not python.is_file():
        print("Creating a private Python environment…", flush=True)
        venv.EnvBuilder(with_pip=True).create(env)
        stamp.unlink(missing_ok=True)
    if not stamp.exists() or stamp.read_text() != fingerprint:
        print("Installing the pinned gateway dependencies…", flush=True)
        subprocess.run(
            [str(python), "-m", "pip", "install", "-r", str(manifest)], check=True
        )
        stamp.write_text(fingerprint)
    return str(python)


def launch_browser(base):
    local = build_opener(ProxyHandler({}))
    for _ in range(80):
        time.sleep(0.15)
        try:
            with local.open(base + "/health", timeout=0.5) as response:
                if response.status == 200:
                    webbrowser.open(base + "/#developer")
                    return
        except OSError:
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument(
        "--connect",
        nargs="+",
        metavar="PROVIDER",
        help="Prompt for approved live routes, e.g. --connect OpenAI Ollama",
    )
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("Use a port from 1 to 65535.")
    if sys.version_info[:2] != (3, 12):
        parser.error(
            "This packaged demo uses Python 3.12. Run py -3.12 start.py or python3.12 start.py."
        )
    with socket.socket() as probe:
        try:
            probe.bind(("127.0.0.1", args.port))
        except OSError:
            parser.error("That local port is busy. Try another with --port 8010.")
    try:
        if not (ROOT / "frontend/dist/index.html").is_file():
            npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
            if not npm:
                parser.error(
                    "A source checkout needs Node.js 24 with npm on first run. The packaged release includes the compiled frontend."
                )
            print("Building the cockpit from source…", flush=True)
            for command in [["ci", "--no-audit", "--no-fund"], ["run", "build"]]:
                subprocess.run([npm, *command], cwd=ROOT / "frontend", check=True)
        python = runtime()
    except (OSError, subprocess.CalledProcessError):
        parser.error(
            "Setup failed. Check internet access, Python 3.12 with venv and pip, "
            "and write access to this folder. Then run the same command again."
        )
    base = f"http://127.0.0.1:{args.port}"
    # A double click should never enable a paid provider via an existing .env.
    config = dict(
        os.environ,
        QP_MODE="demo",
        QP_DB=str(ROOT / "developer-demo.sqlite"),
        PYTHON_DOTENV_DISABLED="1",
    )
    if args.connect:
        from connect import configure

        try:
            config = configure(args.connect)
        except (ValueError, EOFError, KeyboardInterrupt) as exc:
            parser.error(str(exc) if isinstance(exc, ValueError) else "Cancelled.")
        # Keep gateway keys and budgets separate when destinations change.
        scope = hashlib.sha256(config["QP_ROUTES"].encode()).hexdigest()[:20]
        config["QP_DB"] = str(ROOT / f"connected-{scope}.sqlite")
    print(
        ("Live session. Open " if args.connect else "Demo only. Open ")
        + base
        + "/#developer",
        flush=True,
    )
    print("Keep this terminal open. Press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        threading.Thread(target=launch_browser, args=(base,), daemon=True).start()
    try:
        result = subprocess.run(
            [
                python,
                "-m",
                "uvicorn",
                "backend.main:create_app",
                "--factory",
                "--host",
                "127.0.0.1",
                "--port",
                str(args.port),
                "--workers",
                "1",
                "--no-access-log",
            ],
            check=False,
            env=config,
            cwd=ROOT,
        )
        return result.returncode
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
