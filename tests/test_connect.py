"""Contract checks use local generated values and mock transports only."""

import asyncio
import json
import secrets

import httpx
import pytest

import connect
from backend.catalog import BASES, LOCAL, URLS, custom_url
from backend.engine import Chat, Engine
from backend.providers import adapters


def message(model="pilot-text"):
    return Chat(
        model=model,
        messages=[
            {"role": "system", "content": "instruction"},
            {"role": "user", "content": "test"},
        ],
        max_tokens=50,
    )


def reply():
    return {
        "choices": [{"message": {"content": "ok"}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 4, "completion_tokens": 1, "total_tokens": 5},
    }


@pytest.mark.parametrize("name", list(BASES))
def test_preset(monkeypatch, name):
    key = secrets.token_hex() if name not in LOCAL else ""
    monkeypatch.setenv(name.upper() + "_API_KEY", key)
    monkeypatch.setenv(
        "QP_ROUTES",
        json.dumps([{"provider": name, "model": "chosen/model:tag", "alias": "First"}]),
    )
    (lane,) = adapters("live")

    def handle(request):
        assert str(request.url) == URLS[name] and request.method == "POST"
        data = json.loads(request.content)
        assert data["model"] == "chosen/model:tag" and data["stream"] is False
        assert (
            data[
                "max_completion_tokens" if name in ("OpenAI", "Groq") else "max_tokens"
            ]
            == 50
        )
        if name == "Anthropic":
            assert secrets.compare_digest(request.headers["x-api-key"], key)
            assert (
                "authorization" not in request.headers
                and "anthropic-version" in request.headers
            )
            assert len(data["messages"]) == 1 and "system" in data
            return httpx.Response(
                200,
                json={
                    "content": [{"type": "text", "text": "ok"}],
                    "usage": {
                        "input_tokens": 2,
                        "cache_read_input_tokens": 2,
                        "output_tokens": 1,
                    },
                    "stop_reason": "max_tokens",
                },
            )
        if name in LOCAL:
            assert "authorization" not in request.headers
        else:
            assert secrets.compare_digest(
                request.headers["authorization"], "Bearer " + key
            )
        return httpx.Response(200, json=reply())

    result = asyncio.run(
        lane.execute(message(), 60, transport=httpx.MockTransport(handle))
    )
    assert result.status == 200 and result.usage["total_tokens"] == 5
    assert result.finish == ("length" if name == "Anthropic" else "stop")
    assert lane.accepts("first") and not lane.accepts("other")


@pytest.mark.parametrize(
    "base",
    [
        "http://example.org",
        "http://127.0.0.1.example.org",
        "https://a:b@test.example",
        "https://example.org?a=b",
        "https://host/v1/chat/completions",
        "file:///tmp",
        "http://127.0.0.1:70000",
        "http://localhost/../admin",
    ],
)
def test_invalid_url(base):
    with pytest.raises(ValueError):
        custom_url(base)


def test_custom(monkeypatch):
    spec = {
        "provider": "Custom",
        "base_url": "http://localhost:7878/v1/",
        "model": "text",
        "alias": "Lab",
        "token_field": "max_completion_tokens",
    }
    monkeypatch.setenv("QP_ROUTES", json.dumps([spec]))
    monkeypatch.setenv("OPENAI_API_KEY", secrets.token_hex())
    monkeypatch.delenv("QP_LAB_API_KEY", raising=False)
    (lane,) = adapters("live")

    def handle(request):
        assert str(request.url) == "http://localhost:7878/v1/chat/completions"
        assert "authorization" not in request.headers
        assert json.loads(request.content)["max_completion_tokens"] == 50
        return httpx.Response(200, json=reply())

    result = asyncio.run(
        lane.execute(message(), 60, transport=httpx.MockTransport(handle))
    )
    assert result.status == 200
    for invalid in [
        [spec, spec],
        [spec | {"alias": "pilot-text"}],
        [spec | {"alias": "OpenAI"}],
        [spec | {"provider": "OpenAI"}],
        [spec | {"base_url": "https://example.org/v1"}],
        [spec | {"token_field": "other"}],
        [spec | {"api_key": "invalid"}],
    ]:
        monkeypatch.setenv("QP_ROUTES", json.dumps(invalid))
        with pytest.raises(RuntimeError):
            adapters("live")


def test_handoff(monkeypatch):
    monkeypatch.setenv(
        "QP_ROUTES",
        json.dumps([{"provider": n, "model": "test"} for n in ("Anthropic", "Ollama")]),
    )
    monkeypatch.setenv("ANTHROPIC_API_KEY", secrets.token_hex())
    events = []

    def handle(request):
        events.append(request.url.host)
        if request.url.host == "api.anthropic.com":
            return httpx.Response(429, headers={"Retry-After": "15"})
        assert "x-api-key" not in request.headers
        return httpx.Response(200, json=reply())

    def engine():
        lanes = adapters("live")
        for lane in lanes:
            original = lane.execute

            async def mock(chat, estimate, execute=original):
                return await execute(
                    chat, estimate, transport=httpx.MockTransport(handle)
                )

            lane.execute = mock
        return Engine(lanes, "live")

    row, _ = asyncio.run(engine().run(message(), "retry"))
    assert row["selected"] == "Ollama" and events == ["api.anthropic.com", "127.0.0.1"]
    events.clear()
    row, _ = asyncio.run(engine().run(message("anthropic"), "pin"))
    assert row["selected"] is None and events == ["api.anthropic.com"]


def test_session(monkeypatch):
    user = iter(["a", "b", "http://localhost:8080/v1", "", "c", "CONNECT"])
    tokens = iter([secrets.token_hex(), "", secrets.token_hex()])
    monkeypatch.setattr("builtins.input", lambda _: next(user))
    monkeypatch.setattr(connect, "secret", lambda _: next(tokens))
    cfg = connect.configure(["openai", "OpenAI", "Custom"])
    for key in ["OPENAI_API_KEY", "QP_ROUTES", "QP_CUSTOM_API_KEY"]:
        monkeypatch.setenv(key, cfg[key])
    assert [a.name for a in adapters("live")] == ["OpenAI", "OpenAI2", "Custom"]
    assert [a.name for a in adapters("demo")] == ["Groq", "Gemini", "Cerebras"]
