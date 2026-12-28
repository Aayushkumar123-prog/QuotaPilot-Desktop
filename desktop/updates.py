"""User-enabled release checks. Verified packages are staged, never executed."""

import hashlib
import os
import re
import sys
import threading
import time
from pathlib import Path

import httpx

VERSION = "1.2.0"
REPO = "Aayushkumar123-prog/QuotaPilot-Desktop"


def version(s):
    return (
        tuple(map(int, s.removeprefix("v").split(".")))
        if re.fullmatch(r"v?[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}", s)
        else ()
    )


class Updates:
    def __init__(self, home):
        self.flag = home / "check-updates"
        self.status = "No check yet"
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.last = 0

    def info(self):
        return {
            "enabled": self.flag.exists(),
            "status": self.status,
            "busy": self.lock.locked(),
        }

    def enable(self, on):
        if on:
            self.flag.touch()
            self.start()
        else:
            self.flag.unlink(missing_ok=True)

    def watch(self):
        while not self.stop.is_set():
            self.start()
            self.stop.wait(3600)

    def start(self, force=False):
        if not force and (not self.flag.exists() or time.time() - self.last < 86400):
            return
        if not self.lock.acquire(False):
            return

        def task():
            try:
                self.last = time.time()
                self.status = "Checking GitHub Releases…"
                with httpx.Client(timeout=15, trust_env=False) as client:
                    self.status = self.fetch(client, Path.home() / "Downloads")
            except (
                ValueError,
                TypeError,
                KeyError,
                OSError,
                httpx.HTTPError,
                AttributeError,
            ):
                self.status = "Release unavailable. Check your network or try later."
            finally:
                self.lock.release()

        threading.Thread(target=task, daemon=True).start()

    def fetch(self, client, folder):
        result = client.get(f"https://api.github.com/repos/{REPO}/releases/latest")
        if result.status_code == 404:
            return "No published release found."
        rel = result.raise_for_status().json()
        tag = rel["tag_name"]
        if not version(tag) or rel.get("draft") or rel.get("prerelease"):
            raise ValueError()
        if version(tag) <= version(VERSION):
            return "Up to date"
        name = {"win32": "QuotaPilot-Setup.exe", "darwin": "QuotaPilot-Mac.dmg"}.get(
            sys.platform
        )
        for asset in rel["assets"]:
            if name is None or asset["name"] != name:
                continue
            address = f"https://github.com/{REPO}/releases/download/{tag}/{name}"
            digest = asset.get("digest") or ""
            if asset["browser_download_url"] != address or not re.fullmatch(
                "sha256:[0-9a-f]{64}", digest
            ):
                raise ValueError()
            folder.mkdir(exist_ok=True)
            target = folder / (tag + "-" + name)
            message = "Ready in Downloads · " + target.name + " · Open it to install."
            if target.exists():
                with target.open("rb") as f:
                    if hashlib.file_digest(f, "sha256").hexdigest() == digest[7:]:
                        return message
                raise ValueError()
            self.status = "Downloading " + tag
            partial = folder / (target.name + "." + os.urandom(6).hex() + ".partial")
            try:
                h = hashlib.sha256()
                with (
                    client.stream("GET", address, follow_redirects=True) as response,
                    partial.open("xb") as f,
                ):
                    response.raise_for_status()
                    if response.url.scheme != "https":
                        raise ValueError()
                    for block in response.iter_bytes(65536):
                        if f.tell() + len(block) > 250_000_000:
                            raise ValueError()
                        h.update(block)
                        f.write(block)
                    if h.hexdigest() != digest[7:] or f.tell() != asset["size"]:
                        raise ValueError()
                partial.replace(target)
                return message
            finally:
                partial.unlink(missing_ok=True)
        return "New version " + tag + " · View GitHub Releases"
