import asyncio
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.day import Allowance, DayPlan
from backend.engine import Chat, Engine
from backend.main import create_app
from backend.providers import Adapter, Answer, adapters
from backend.storage import Store

payload = {"model": "pilot-text", "messages": [{"role": "user", "content": "sample"}]}
chat = Chat(**payload)
url = "/v1/chat/completions"
pre = "/api/route-preview"


@pytest.fixture
def demo(tmp_path, monkeypatch):
    monkeypatch.setenv("QP_MODE", "demo")
    monkeypatch.setenv("QP_ADMIN", "")
    monkeypatch.setenv("QP_DB", str(tmp_path / "demo.sqlite"))
    with TestClient(create_app()) as c:
        yield c


def test_preview_and_reserve(demo):
    plan = demo.get("/api/state").json()["day"]["plan"]
    plan["rule"] = "no_paid"
    for p in ["Groq", "Gemini"]:
        plan["pools"][p] = {"tier": "free", "cap": 2, "reserve": 1}
    assert demo.put("/api/day", json=plan).is_success
    msg = payload | {"model": "groq"}
    preview = demo.post(pre, json=msg).json()
    assert preview["selected"] == "Groq" and preview["rule"] == "no_paid"
    state = demo.get("/api/state").json()
    assert not state["history"] and not state["day"]["usage"]
    assert demo.post(url, json=msg).is_success
    blocked = demo.post(url, json=msg)
    assert (
        blocked.status_code == 429 and 0 < int(blocked.headers["Retry-After"]) <= 86400
    )
    assert demo.post(pre, json=payload).json()["selected"] == "Gemini"
    assert demo.post(pre, json=msg).json()["selected"] is None
    priority = msg | {"workload": "important"}
    assert demo.post(url, json=priority).is_success
    assert demo.post(url, json=priority).status_code == 429
    assert demo.post(url, json=priority | {"model": "cerebras"}).status_code == 503
    assert demo.get("/api/state").json()["day"]["usage"]["Groq"]["used"] == 2


def test_admin_boundary(demo, monkeypatch):
    secret = "b" * 32
    monkeypatch.setenv("QP_ADMIN", secret)
    with TestClient(create_app()) as c:
        headers = {"Authorization": "Bearer " + secret}
        key = c.post("/api/keys", json={}, headers=headers).json()["key"]
        app = {"Authorization": "Bearer " + key}
        msg = payload | {"workload": "important"}
        assert c.post(pre, json=msg, headers=app).status_code == 401
        assert c.post(url, json=msg, headers=app).status_code == 403
        assert c.post(url, json=msg, headers=headers).is_success
        assert c.post(url, json=payload, headers=app).is_success


@pytest.mark.parametrize(
    "limit",
    [
        {"tier": "local"},
        {"tier": "free", "cap": 0},
        {"cap": 1, "reserve": 2},
        {"cap": -1},
        {"cap": True},
    ],
)
def test_reject_bad_plan(demo, limit):
    plan = demo.get("/api/state").json()["day"]["plan"]
    plan["pools"]["Groq"] = limit
    assert demo.put("/api/day", json=plan).status_code == 422


def test_shared_pool_restart_rollover_and_concurrency(tmp_path):
    now = [86400 - 1]
    path = str(tmp_path / "day.sqlite")

    def make():
        return Engine(
            [Adapter(n, "m", service="Groq") for n in ("a", "b")],
            "live",
            db=Store(path, "live"),
            wall=lambda: now[0],
        )

    e = make()
    e.day.save(DayPlan(rule="no_paid", pools={"Groq": Allowance(tier="free", cap=5)}))

    def reserve(i):
        msg = chat.model_copy(update={"model": "a" if i % 2 else "b"})
        return bool(e.reserve(msg, 1, [])[1])

    with ThreadPoolExecutor(10) as pool:
        assert sum(pool.map(reserve, range(40))) == 5
    e = make()
    assert not reserve(0) and not reserve(1)
    assert e.day.plan.rule == "no_paid"
    assert e.day.state()["usage"]["Groq"]["used"] == 5
    now[0] += 1
    assert reserve(1) and e.day.state()["usage"]["Groq"]["used"] == 1
    assert not Engine(adapters("demo"), "demo", db=Store(path, "demo")).day.state()[
        "usage"
    ]


def test_local_only_and_free_first():
    e = Engine(
        [
            Adapter("a", "m", service="Custom", endpoint="https://example.org"),
            Adapter("b", "m", service="Custom", endpoint="http://127.0.0.1:8080"),
            Adapter("c", "m", service="Groq"),
        ],
        "live",
    )
    e.day.plan.rule = "no_paid"
    assert e.preview(chat)["selected"] == "b"
    e.day.plan.rule = "free_first"
    e.day.plan.pools["Groq"] = Allowance(tier="free", cap=1)
    assert e.reserve(chat, 1, [])[1].adapter.name == "c"
    assert e.preview(chat)["selected"] == "b"
    e.policy.providers["b"].enabled = False
    assert e.preview(chat)["selected"] == "a"
    e.day.plan.rule = "local_only"
    assert e.preview(chat)["selected"] is None
    e.policy.providers["b"].enabled = True
    assert e.preview(chat)["selected"] == "b"


def test_failed_attempt_charged_and_paid_retry_denied(monkeypatch):
    e = Engine(adapters("demo"), "demo")

    async def limited(*args):
        return Answer(429, wait=1)

    for n in ["Groq", "Gemini"]:
        monkeypatch.setattr(e.lanes[n].adapter, "execute", limited)
    e.day.plan.rule = "no_paid"
    e.policy.attempts = 3
    row, _ = asyncio.run(e.run(chat, "test"))
    assert len(row["attempts"]) == 2
    assert {k: v["used"] for k, v in e.day.state()["usage"].items()} == {
        "Gemini": 1,
        "Groq": 1,
    }
