"""Offline checks for multi-key routes. Never contact a cloud provider."""

import asyncio
import json
import secrets
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.day import Allowance, DayPlan
from backend.engine import Chat, Engine
from backend.providers import Adapter, Answer, adapters
from desktop.session import Desktop, Destination, Plan, approved

message = Chat(model="groq", messages=[{"role": "user", "content": "sample"}])


def build():
    ids = [secrets.token_hex(12) for _ in range(2)]
    dest = Destination(
        provider="Groq", model="text", key=ids[0], additional_keys=ids[1:]
    )
    plan = Plan(destinations=[dest], approved=True)
    return ids, plan


def test_configuration_and_scope(monkeypatch):
    ids, plan = build()
    scope, targets = approved(plan)
    route = targets[0]
    assert route.additional_keys == tuple(ids[1:])
    assert all(k not in repr(route) for k in ids)
    plan.destinations[0].additional_keys = []
    assert scope == approved(plan)[0]
    plan.destinations.append(Destination(provider="Groq", model="other", key=ids[1]))
    assert [a.name for a in approved(plan)[1]] == ["Groq", "Groq2"]
    for val in ("", ids[0], "invalid value"):
        with pytest.raises(ValueError):
            approved(
                Plan(
                    approved=True,
                    destinations=[
                        Destination(
                            provider="Gemini",
                            model="text",
                            key=ids[0],
                            additional_keys=[val],
                        )
                    ],
                )
            )
    monkeypatch.setenv(
        "QP_ROUTES", json.dumps([{"provider": "Groq", "model": "text", "key_count": 2}])
    )
    monkeypatch.setenv("GROQ_API_KEY", ids[0])
    monkeypatch.delenv("GROQ_API_KEY_2", raising=False)
    with pytest.raises(RuntimeError):
        adapters("live")
    monkeypatch.setenv("GROQ_API_KEY_2", ids[1])
    assert adapters("live") == targets


def test_round_robin_under_lock():
    _, plan = build()
    engine = Engine(approved(plan)[1], "live", clock=lambda: 0)
    for _ in range(3):
        assert engine.preview(message)["key_slot"] == 1
    assert not engine.day.usage
    with ThreadPoolExecutor(12) as pool:
        reservations = list(
            pool.map(lambda _: engine.reserve(message, 1, []), range(40))
        )
    assert sum(bool(r[1]) for r in reservations) == 20
    assert [k["attempts"] for k in engine.snapshot()[0]["key_stats"]] == [10, 10]
    assert engine.day.usage["Groq"][0] == 20


@pytest.mark.parametrize("failure", [401, 408, 500, 502, 503, 504])
def test_recovery(monkeypatch, failure):
    ids, plan = build()
    now = 0
    e = Engine(approved(plan)[1], "live", clock=lambda: now)
    order = []

    async def fake(self, *args):
        order.append(ids.index(self.key) + 1)
        return (
            Answer(failure)
            if len(order) == 1
            else Answer(200, usage={"total_tokens": 7})
        )

    monkeypatch.setattr(Adapter, "execute", fake)
    row, _ = asyncio.run(e.run(message, "a"))
    assert row["status"] == 200 and order == [1, 2]
    stats = e.snapshot()[0]["key_stats"]
    assert stats[0]["failures"] == 1 and stats[1]["tokens"] == 7
    assert e.preview(message)["key_slot"] == 2
    assert not e.preview(message.model_copy(update={"key_slot": 1}))["selected"]
    now = 61
    assert e.preview(message)["key_slot"] == 1
    assert e.day.usage["Groq"][0] == 2


@pytest.mark.parametrize("failure", [429, 403, 503])
def test_shared_wait(monkeypatch, failure):
    ids, plan = build()
    plan.destinations.append(Destination(provider="Groq", key=ids[1], model="other"))
    now = 0
    e = Engine(approved(plan)[1], "live", clock=lambda: now)

    async def limited(*args):
        return Answer(failure, wait=90)

    monkeypatch.setattr(Adapter, "execute", limited)
    row, _ = asyncio.run(e.run(message.model_copy(update={"model": "pilot-text"}), "a"))
    assert len(row["attempts"]) == 1
    assert all(s["cooldown"] == 90 for r in e.snapshot() for s in r["key_stats"])
    assert e.preview(message)["selected"] is None
    now = 90
    assert e.preview(message)["selected"] == "Groq"


def test_daily_cap_stops_retry(monkeypatch):
    _, plan = build()
    e = Engine(approved(plan)[1], "live")
    e.day.save(DayPlan(pools={"Groq": Allowance(cap=1)}))

    async def fail(*args):
        return Answer(502)

    monkeypatch.setattr(Adapter, "execute", fail)
    row, _ = asyncio.run(e.run(message, "a"))
    assert row["status"] == 429 and len(row["attempts"]) == 1
    assert e.snapshot()[0]["reason"] == "Daily cap reached"


def test_dispatch_and_privacy(tmp_path, monkeypatch):
    ids, plan = build()
    desk = Desktop(tmp_path)
    auth = {"Authorization": "Bearer " + desk.swap(plan)["token"]}
    order = []

    def handle(request):
        order.append(
            ids.index(request.headers["authorization"].removeprefix("Bearer ")) + 1
        )
        if len(order) == 1:
            return httpx.Response(503)
        return httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]})

    execute = Adapter.execute

    async def fake(self, chat, estimate):
        return await execute(self, chat, estimate, httpx.MockTransport(handle))

    monkeypatch.setattr(Adapter, "execute", fake)
    with TestClient(desk, headers=auth) as client:
        body = message.model_dump()
        url = "/v1/chat/completions"
        for path in [url, "/api/route-preview"]:
            assert client.post(path, json=body | {"key_slot": 3}).status_code == 422
            assert (
                client.post(
                    path, json=body | {"key_slot": 1, "model": "pilot-text"}
                ).status_code
                == 422
            )
        assert client.post(url, json=body | {"key_slot": 2}).status_code == 502
        assert order == [2]
        assert client.post(url, json=body | {"key_slot": 2}).status_code == 429
        assert client.post(url, json=body).json()["key_slot"] == 1
        assert order == [2, 1]
        state = client.get("/api/state")
        assert state.json()["history"][0]["attempts"][0]["key_slot"] == 1
        assert all(key not in state.text for key in ids)
    for f in tmp_path.glob("*.sqlite"):
        assert not any(key.encode() in f.read_bytes() for key in ids)
