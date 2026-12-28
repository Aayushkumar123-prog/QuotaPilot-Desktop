import asyncio
import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.engine import Budget, Chat, Engine
from backend.main import create_app
from backend.providers import URLS, Adapter, Answer, adapters, hints

payload = {
    "model": "pilot-text",
    "messages": [{"role": "user", "content": "sensitive prompt"}],
}
chat = Chat(**payload)
url = "/v1/chat/completions"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("QP_MODE", "demo")
    monkeypatch.setenv("QP_ADMIN", "")
    monkeypatch.setenv("QP_DB", str(tmp_path / "test.sqlite"))
    with TestClient(create_app()) as c:
        yield c


def test_contract(client):
    assert len(client.get("/v1/models").json()["data"]) == 4
    r = client.post(url, json=payload)
    assert r.status_code == 200 and r.json()["id"] == r.headers["x-request-id"]
    assert "sensitive prompt" not in client.get("/api/state").text
    for field in [{"stream": True}, {"tools": []}, {"max_tokens": -1}]:
        assert client.post(url, json=payload | field).status_code == 422
    assert client.post(url, json=payload | {"model": "other"}).status_code == 404
    assert (
        client.post(
            url, json=payload, headers={"origin": "https://other.org"}
        ).status_code
        == 403
    )
    assert client.post(url, json={"data": "x" * 66000}).status_code == 413


def test_auth(client, monkeypatch):
    secret = "a" * 32
    monkeypatch.setenv("QP_ADMIN", secret)
    with TestClient(create_app()) as c:
        admin = {"Authorization": "Bearer " + secret}
        assert c.get("/api/state").status_code == 401
        key = c.post("/api/keys", headers=admin, json={}).json()["key"]
        h = {"Authorization": "Bearer " + key}
        assert c.get("/v1/models", headers=h).is_success
        assert c.get("/api/state", headers=h).status_code == 401
        assert c.get("/api/flights", headers=h).status_code == 401
        assert c.get("/api/flights", headers=admin).status_code == 200
        state = c.get("/api/state", headers=admin)
        assert key not in state.text and secret not in state.text
        c.delete("/api/keys/" + key[:11], headers=admin)
        assert c.get("/v1/models", headers=h).status_code == 401


def test_boundary_reset_concurrency():
    e = Engine(adapters("demo")[:1], "demo", clock=lambda: 0)
    e.policy.providers["Groq"] = Budget(tpm=chat.estimate(), rpm=1)
    with ThreadPoolExecutor(12) as pool:
        assert (
            sum(
                bool(x[1])
                for x in pool.map(
                    lambda _: e.reserve(chat, chat.estimate(), []), range(30)
                )
            )
            == 1
        )
    assert e.snapshot()[0]["tokens"] == 0
    e.clock = lambda: 60
    assert e.snapshot()[0]["tokens"] == chat.estimate()
    assert not e.reserve(chat, chat.estimate() + 1, [])[1]


def test_tie_alias_forecast():
    e = Engine([Adapter(n, "test") for n in ("Z", "A")], "demo", clock=lambda: 0)
    assert e.reserve(chat, 1, [])[1].adapter.name == "A"
    for i in range(4):
        e.clock = lambda t=i + 1: t
        e.reserve(chat.model_copy(update={"model": "z"}), 5, [])
    assert e.snapshot()[0]["eta"] is not None
    e.clock = lambda: 67
    assert e.snapshot()[0]["eta"] is None


@pytest.mark.parametrize("code", [429, 500, 504, 400, 401, 403])
def test_retry(code, monkeypatch):
    e = Engine(adapters("demo"), "demo", clock=lambda: 0)

    async def fake(*args):
        return Answer(code, wait=9)

    monkeypatch.setattr(e.lanes["Groq"].adapter, "execute", fake)
    row, answer = asyncio.run(e.run(chat, "id"))
    assert row["attempts"][0]["provider"] == "Groq"
    assert len(row["attempts"]) == (2 if code in (429, 500, 504) else 1)
    if code == 429:
        assert answer and e.snapshot()[0]["cooldown"] == 9
    for p in e.policy.providers.values():
        p.enabled = False
    assert asyncio.run(e.run(chat, "id"))[0]["status"] == 503


@pytest.mark.parametrize("name", ["Groq", "Gemini"])
def test_real_contract(name):
    a = Adapter(name, "approved", "secret")

    def respond(r):
        assert (
            str(r.url) == URLS[name] and r.headers["authorization"] == "Bearer secret"
        )
        data = json.loads(r.content)
        assert (
            data["model"] == "approved"
            and data["max_completion_tokens" if name == "Groq" else "max_tokens"] == 256
        )
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": "ok"}}],
                "usage": {
                    "prompt_tokens": 3,
                    "completion_tokens": 2,
                    "total_tokens": 5,
                },
            },
        )

    def run(f):
        return asyncio.run(a.execute(chat, 10, httpx.MockTransport(f)))

    ans = run(respond)
    assert ans.content == "ok" and ans.usage["total_tokens"] == 5 and not ans.reported
    err = run(
        lambda r: httpx.Response(429, text="secret", headers={"Retry-After": "12"})
    )
    assert err.wait == 12 and "secret" not in repr(err)

    def timeout(r):
        raise httpx.ReadTimeout("wait")

    assert run(timeout).status == 504


def test_report_expiry():
    signal = hints(
        {"x-ratelimit-remaining-requests": "0", "x-ratelimit-reset-requests": "1m2s"}
    )
    e = Engine([Adapter("Groq", "approved")], "live", clock=lambda: 0)
    _, lane, t = e.reserve(chat, 1, [])
    e.reconcile(lane, t, Answer(200, reported=signal), 100)
    assert e.snapshot()[0]["reason"] == "Reported limit"
    e.clock = lambda: 63
    assert e.snapshot()[0]["upstream"] == "unknown"


def test_persistent_policy_and_traces(client):
    state = client.get("/api/state").json()
    policy = state["policy"]
    policy["providers"]["Gemini"]["enabled"] = False
    assert client.put("/api/settings", json=policy).is_success
    r = client.post(url, json=payload | {"model": "gemini"})
    assert r.status_code == 503 and r.headers["retry-after"] == "1"
    with TestClient(create_app()) as again:
        state = again.get("/api/state").json()
        assert not state["policy"]["providers"]["Gemini"]["enabled"]
        assert state["history"][0]["id"] == r.json()["request_id"]
        assert not state["history"][0]["attempts"]


def test_live_guard(monkeypatch, tmp_path):
    monkeypatch.setenv("QP_MODE", "live")
    monkeypatch.setenv("QP_ADMIN", "")
    monkeypatch.setenv("QP_DB", str(tmp_path / "live.sqlite"))
    with pytest.raises(RuntimeError):
        create_app()


def test_reconcile_and_missing_usage():
    e = Engine(adapters("demo")[:1], "demo", clock=lambda: 0)
    _, lane, t = e.reserve(chat, 200, [])
    e.reconcile(lane, t, Answer(200, usage={"total_tokens": 25}), 60)
    assert lane.tokens == 25
    _, lane, t = e.reserve(chat, 200, [])
    e.reconcile(lane, t, Answer(200), 60)
    assert lane.tokens == 225


def test_stale_mode(client):
    assert (
        client.post(url, json=payload, headers={"X-QP-Mode": "live"}).status_code == 409
    )


def test_bounded_schedule(client):
    e = client.app.state.engine
    e.policy.providers["Groq"].rpm = 1
    lane = e.lanes["Groq"]
    lane.calls = 1
    lane.start = e.clock() - 59.2
    data = payload | {"model": "groq"}
    assert client.post(url, json=data, headers={"Prefer": "wait=7"}).status_code == 422
    result = client.post(url, json=data, headers={"Prefer": "wait=2"})
    assert result.status_code == 200
    trace = client.get("/api/requests").json()[0]
    assert trace["scheduled_seconds"] == 1 and len(trace["attempts"]) == 1
    assert trace["initial_block"][0]["reason"] == "Request limit"


def test_flight_feed(client, monkeypatch):
    async def limited(*args):
        return Answer(429, wait=9)

    monkeypatch.setattr(
        client.app.state.engine.lanes["Groq"].adapter, "execute", limited
    )
    initial = client.get("/api/flights").json()
    assert initial["updates"] == []
    response = client.post(url, json=payload)
    assert response.status_code == 200
    result = client.get("/api/flights", params={"after": initial["cursor"]}).json()
    events = result["updates"]
    assert len(events) == 5 and {item["id"] for item in events} == {
        response.headers["x-request-id"]
    }
    assert [item["steps"][-1]["status"] for item in events] == [
        None,
        429,
        None,
        200,
        200,
    ]
    assert events[2]["steps"][0]["provider"] == "Groq"
    assert events[2]["steps"][1]["provider"] != "Groq"
    assert events[-1]["status"] == 200
    assert client.get("/api/flights").json()["updates"] == []
    assert (
        client.get("/api/flights", params={"after": result["cursor"]}).json()["updates"]
        == []
    )
    for item in events:
        assert set(item) == {"id", "sequence", "ms", "steps", "status"}
        for step in item["steps"]:
            assert set(step) == {"provider", "ms", "status"}


def test_flight_wakeup_and_reset():
    from backend.flights import FlightFeed

    async def check():
        feed = FlightFeed()
        task = asyncio.create_task(feed.read(0, True))
        await asyncio.sleep(0)
        row = {"id": "one", "attempts": [], "status": 429, "ms": 0}
        feed.publish(row, "Groq")
        reply = await asyncio.wait_for(task, 1)
        assert reply["updates"][0]["status"] is None
        assert (await feed.read(None, False))["updates"] == reply["updates"]
        for _ in range(400):
            feed.publish(row, done=True)
        assert (await feed.read(0, False)) == {
            "cursor": 401,
            "reset": True,
            "updates": [],
        }

    asyncio.run(check())
