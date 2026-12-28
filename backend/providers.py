import asyncio
import math
import re
import time
from dataclasses import dataclass, field
from email.utils import parsedate_to_datetime

import httpx

from .catalog import URLS, routes


def retry_after(value):
    try:
        delay = (
            float(value)
            if value.isdigit()
            else parsedate_to_datetime(value).timestamp() - time.time()
        )
        return max(1, math.ceil(delay))
    except (TypeError, ValueError, OverflowError, OSError):
        return 0


def hints(headers):
    result = {}
    for unit in ("tokens", "requests"):
        value = headers.get("x-ratelimit-remaining-" + unit, "")
        reset = headers.get("x-ratelimit-reset-" + unit, "")
        if re.fullmatch(r"[0-9]{1,12}", value):
            parts = re.findall(r"(\d+(?:\.\d+)?)(ms|s|m|h|d)", reset)
            seconds = sum(
                float(n) * {"ms": 0.001, "s": 1, "m": 60, "h": 3600, "d": 86400}[u]
                for n, u in parts
                if len(n) < 12
            )
            result[unit] = (int(value), seconds)
    return result


@dataclass
class Answer:
    status: int
    content: str = ""
    usage: dict | None = None
    wait: int = 0
    reported: dict = field(default_factory=dict)
    finish: str = "stop"


@dataclass
class Adapter:
    name: str
    model: str
    key: str = field(default="", repr=False)
    delay: int = 0
    service: str = ""
    endpoint: str = field(default="", repr=False)
    token_field: str = ""
    additional_keys: tuple[str, ...] = field(default=(), repr=False)

    def accepts(self, alias):
        return alias in ("pilot-text", self.name.lower())

    async def execute(self, chat, estimate, transport=None):
        if self.delay:
            await asyncio.sleep(self.delay / 1000)
            words = f"Simulated reply from {self.name}. The gateway reserved {estimate} tokens and routed this request to {self.model}. Open the trace to inspect the other candidates.".split()
            output = min(len(words), chat.max_tokens)
            prompt = estimate - chat.max_tokens
            return Answer(
                200,
                " ".join(words[:output]),
                {
                    "prompt_tokens": prompt,
                    "completion_tokens": output,
                    "total_tokens": prompt + output,
                },
                finish="length" if output < len(words) else "stop",
            )
        service = self.service or self.name
        messages = [m.model_dump() for m in chat.messages]
        body = {"model": self.model, "messages": messages, "stream": False}
        field_name = self.token_field or (
            "max_completion_tokens" if service in ("Groq", "OpenAI") else "max_tokens"
        )
        body[field_name] = chat.max_tokens
        headers = {"Authorization": "Bearer " + self.key} if self.key else {}
        if service == "Anthropic":
            # Only initial system messages have the same meaning in Messages.
            system = []
            while messages and messages[0]["role"] == "system":
                system.append(messages.pop(0)["content"])
            if (
                not messages
                or messages[0]["role"] != "user"
                or any(m["role"] == "system" for m in messages)
            ):
                return Answer(400)
            if system:
                body["system"] = "\n\n".join(system)
            headers = {"x-api-key": self.key, "anthropic-version": "2023-06-01"}
        try:
            async with (
                asyncio.timeout(15),
                httpx.AsyncClient(
                    timeout=12, transport=transport, trust_env=False
                ) as client,
            ):
                r = await client.post(
                    self.endpoint or URLS[service],
                    json=body,
                    headers=headers,
                )
                signals = hints(r.headers) if service == "Groq" else {}
                if r.status_code != 200:
                    return Answer(
                        r.status_code,
                        wait=retry_after(r.headers.get("retry-after", "")),
                        reported=signals,
                    )
                data = r.json()
                if service == "Anthropic":
                    parts = [b["text"] for b in data["content"] if b["type"] == "text"]
                    if not parts or not all(isinstance(t, str) for t in parts):
                        return Answer(502)
                    used = data.get("usage") or {}
                    usage = None
                    counts = [
                        used.get("input_tokens"),
                        used.get("cache_creation_input_tokens", 0),
                        used.get("cache_read_input_tokens", 0),
                        used.get("output_tokens"),
                    ]
                    if all(type(v) is int and 0 <= v < 10**9 for v in counts):
                        usage = {
                            "prompt_tokens": sum(counts[:-1]),
                            "completion_tokens": counts[-1],
                            "total_tokens": sum(counts),
                        }
                    return Answer(
                        200,
                        "".join(parts),
                        usage,
                        finish="length"
                        if data.get("stop_reason") == "max_tokens"
                        else "stop",
                    )
                choice = data["choices"][0]
                content = choice["message"]["content"]
                if not isinstance(content, str):
                    return Answer(502)
                keys = ["prompt_tokens", "completion_tokens", "total_tokens"]
                usage = data.get("usage")
                valid = isinstance(usage, dict) and all(
                    type(usage.get(k)) is int and 0 <= usage[k] < 10**9 for k in keys
                )
                finish = choice.get("finish_reason")
                return Answer(
                    200,
                    content,
                    {k: usage[k] for k in keys} if valid else None,
                    reported=signals,
                    finish=finish
                    if finish in ("stop", "length", "content_filter")
                    else "stop",
                )
        except (httpx.TimeoutException, TimeoutError):
            return Answer(504)
        except (
            httpx.HTTPError,
            KeyError,
            ValueError,
            TypeError,
            AttributeError,
            IndexError,
            UnicodeError,
        ):
            return Answer(502)


def adapters(mode):
    if mode == "demo":
        return [
            Adapter(n, "demo-text", delay=d)
            for n, d in [("Groq", 145), ("Gemini", 285), ("Cerebras", 210)]
        ]
    try:
        return [
            Adapter(
                alias,
                model,
                keys[0],
                additional_keys=keys[1:],
                service=service,
                endpoint=url,
                token_field=token_field,
            )
            for alias, model, keys, service, url, token_field in routes()
        ]
    except ValueError as e:
        raise RuntimeError(str(e)) from None
