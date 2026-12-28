import asyncio
import hashlib
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import Fault
from desktop.session import Desktop, Source, discover
from desktop.updates import REPO, Updates


def test_isolation(tmp_path, monkeypatch):
    monkeypatch.setenv("QP_ROUTES", "[]")
    monkeypatch.setenv("QP_MODE", "live")
    desktop = Desktop(tmp_path)
    with TestClient(desktop) as c:
        api = "/api/desktop/"

        def auth(key):
            return {"Authorization": "Bearer " + key}

        assert c.get("/api/state").status_code == 401
        code = desktop.ticket()
        assert (
            c.post(
                api + "pair",
                json={"code": code},
                headers={"origin": "https://other.example"},
            ).status_code
            == 403
        )
        hdr = auth(c.post(api + "pair", json={"code": code}).json()["token"])
        assert c.post(api + "pair", json={"code": code}).status_code == 403
        state = c.get("/api/state", headers=hdr).json()
        assert state["mode"] == "demo" and not state["desktop"]["updates"]["enabled"]
        key = auth(c.post("/api/keys", headers=hdr, json={}).json()["key"])
        assert (
            c.post(
                api + "discover", headers=key, json={"provider": "Ollama"}
            ).status_code
            == 401
        )
        plan = {
            "approved": False,
            "destinations": [{"provider": "Ollama", "model": "sample"}],
        }
        assert c.post(api + "connect", headers=hdr, json=plan).status_code == 422
        plan["approved"] = True
        plan["destinations"].append(
            {"provider": "Groq", "key": "test-nonsecret-data", "model": "demo-text"}
        )
        desktop.busy = 1
        assert c.post(api + "connect", headers=hdr, json=plan).status_code == 409
        desktop.busy = 0
        live = auth(c.post(api + "connect", headers=hdr, json=plan).json()["token"])
        assert c.get("/api/state", headers=hdr).status_code == 401
        assert c.get("/v1/models", headers=key).status_code == 401
        response = c.get("/api/state", headers=live)
        assert (
            response.json()["mode"] == "live"
            and "test-nonsecret-data" not in response.text
        )
        assert [r["tier"] for r in response.json()["providers"]] == ["local", "unknown"]
        assert (
            c.post(api + "disconnect", headers=live, json={}).json()["mode"] == "demo"
        )
        assert c.get("/api/state", headers=live).status_code == 401
    for f in tmp_path.glob("*.sqlite"):
        assert b"test-nonsecret-data" not in f.read_bytes()


def test_discover():
    def respond(r):
        assert (
            r.url.path == "/v1/models"
            and r.method == "GET"
            and r.headers.get("x-api-key")
        )
        return httpx.Response(
            200,
            json={
                "data": [
                    {"id": "text-small"},
                    {"id": "text-small"},
                    {"id": "<invalid>"},
                ]
            },
        )

    source = Source(provider="Anthropic", key="dummy")
    assert asyncio.run(discover(source, httpx.MockTransport(respond))) == ["text-small"]

    def redirect(_):
        return httpx.Response(307, headers={"location": "https://example.org/"})

    with pytest.raises(Fault):
        asyncio.run(discover(source, httpx.MockTransport(redirect)))
    with pytest.raises(Fault):
        asyncio.run(
            discover(
                Source(provider="Groq", base_url="https://example.org"),
                httpx.MockTransport(respond),
            )
        )


def test_updates(tmp_path, monkeypatch):
    monkeypatch.setattr(sys, "platform", "win32")
    name = "QuotaPilot-Setup.exe"
    body = b"synthetic test"
    digest = hashlib.sha256(body).hexdigest()
    url = f"https://github.com/{REPO}/releases/download/v2.0.0/{name}"

    def reply(r):
        if str(r.url) == url:
            return httpx.Response(200, content=body)
        return httpx.Response(
            200,
            json={
                "tag_name": "v2.0.0",
                "assets": [
                    {
                        "name": name,
                        "digest": "sha256:" + digest,
                        "size": len(body),
                        "browser_download_url": url,
                    }
                ],
            },
        )

    u = Updates(tmp_path)
    with httpx.Client(transport=httpx.MockTransport(reply)) as c:
        assert "Ready" in u.fetch(c, tmp_path)
        out = Path(tmp_path) / ("v2.0.0-" + name)
        assert out.read_bytes() == body
        out.unlink()
        digest = "0" * 64
        with pytest.raises(ValueError):
            u.fetch(c, tmp_path)
        assert not out.exists()
