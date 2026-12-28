"""One desktop process. A live session is authorized explicitly and kept in memory."""

import hashlib
import json
import re
import secrets
import threading
import time
from urllib.parse import urlsplit

import httpx
from fastapi import Request
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from backend.catalog import BASES, custom_url, routes, validate_model
from backend.main import Fault, create_app
from backend.providers import Adapter, adapters

from .updates import VERSION, Updates


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider: str
    key: SecretStr = SecretStr("")
    base_url: str = ""

    def base(self):
        if self.provider == "Custom":
            return custom_url(self.base_url).removesuffix("/chat/completions")
        if self.base_url or self.provider not in BASES:
            raise ValueError()
        return BASES[self.provider]

    def credential(self, base):
        key = self.key.get_secret_value()
        if not key and urlsplit(base).hostname in ("localhost", "127.0.0.1"):
            return ""
        if not re.fullmatch(r"[!-~]{1,8192}", key):
            raise ValueError()
        return key


class Destination(Source):
    model: str
    additional_keys: list[SecretStr] = Field(default_factory=list, max_length=7)


class Plan(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    approved: bool
    destinations: list[Destination] = Field(min_length=1, max_length=32)


def approved(plan):
    if not plan.approved:
        raise ValueError()
    specs = []
    config = {}
    credentials = {}
    counts = {}
    for d in plan.destinations:
        key = d.credential(d.base())
        name = d.provider
        n = counts[name] = counts.get(name, 0) + 1
        alias = name if n == 1 else name + str(n)
        spec = {"provider": name, "alias": alias, "model": validate_model(d.model)}
        if name == "Custom":
            spec["base_url"] = d.base_url
        credentials[alias] = (key,) + tuple(
            k.get_secret_value() for k in d.additional_keys
        )
        specs.append(spec)
    config["QP_ROUTES"] = json.dumps(specs)
    targets = [
        Adapter(
            alias,
            model,
            keys[0],
            additional_keys=keys[1:],
            service=provider,
            endpoint=url,
            token_field=field,
        )
        for alias, model, keys, provider, url, field in routes(
            config, credentials=credentials
        )
    ]
    scope = hashlib.sha256(config["QP_ROUTES"].encode()).hexdigest()[:20]
    return scope, targets


async def discover(source, transport=None):
    try:
        base = source.base()
        key = source.credential(base)
    except ValueError:
        raise Fault(422, "Check the service, base URL and API key.") from None
    headers = {"Authorization": "Bearer " + key} if key else {}
    if source.provider == "Anthropic":
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    try:
        async with (
            httpx.AsyncClient(
                timeout=8, trust_env=False, transport=transport, follow_redirects=False
            ) as client,
            client.stream("GET", base + "/models", headers=headers) as reply,
        ):
            if reply.status_code in (401, 403):
                raise Fault(
                    422,
                    "Access denied. Check the key or enter a model ID manually.",
                )
            reply.raise_for_status()
            buf = bytearray()
            async for chunk in reply.aiter_bytes(65536):
                buf.extend(chunk)
                if len(buf) > 5242880:
                    raise ValueError()
        models = json.loads(buf)["data"]
        ids = set()
        for m in models:
            try:
                ids.add(validate_model(m["id"]))
            except (KeyError, TypeError, ValueError):
                continue
        if not ids:
            raise ValueError()
        return sorted(ids)[:2000]
    except (httpx.HTTPError, KeyError, TypeError, ValueError, RecursionError):
        raise Fault(
            422,
            "Could not list models. Check the service or enter the exact text model ID.",
        ) from None


class Desktop:
    def __init__(self, home):
        self.home = home
        home.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.guard = threading.Lock()
        self.codes = {}
        self.updates = Updates(home)
        self.busy = 0
        self.swap()

    def swap(self, plan=None):
        if self.busy:
            raise Fault(409, "Wait for active requests to finish.")
        try:
            scope, targets = approved(plan) if plan else ("demo", adapters("demo"))
        except ValueError:
            raise Fault(
                422,
                "Check model IDs and URLs. Use distinct, nonempty keys on each route.",
            ) from None
        admin = secrets.token_urlsafe(40)
        mode = "live" if plan else "demo"
        next_app = create_app(
            desktop=self,
            session=(mode, admin, self.home / (scope + ".sqlite"), targets),
        )
        with self.guard:
            self.codes.clear()
            self.app = next_app
        return {"token": admin, "mode": mode}

    def ticket(self):
        with self.guard:
            now = time.monotonic()
            self.codes = {k: v for k, v in self.codes.items() if v > now}
            code = secrets.token_urlsafe(32)
            self.codes[code] = now + 60
            return code

    def info(self):
        return {
            "version": VERSION,
            "providers": list(BASES) + ["Custom"],
            "updates": self.updates.info(),
        }

    async def __call__(self, scope, receive, send):
        # Each request stays with exactly one app, including its history and ledger.
        active = scope.get("path") == "/v1/chat/completions"
        if active:
            self.busy += 1
        try:
            await self.app(scope, receive, send)
        finally:
            if active:
                self.busy -= 1

    def attach(self, app, protected, admin, mode):
        def current():
            if app is not self.app:
                raise Fault(409, "Session changed. Open the cockpit from the tray.")

        @app.post("/api/desktop/pair")
        async def pair(request: Request, body: dict):
            code = body.get("code")
            if not isinstance(code, str) or len(code) > 100:
                raise Fault(403, "Invalid pairing code.")
            with self.guard:
                current()
                if self.codes.pop(code, 0) <= time.monotonic():
                    raise Fault(403, "Reopen the cockpit from the tray.")
            return {"token": admin}

        @app.post("/api/desktop/discover", dependencies=protected)
        async def models(source: Source):
            current()
            return {"models": await discover(source)}

        @app.post("/api/desktop/connect", dependencies=protected)
        async def connect(plan: Plan):
            current()
            return self.swap(plan)

        @app.post("/api/desktop/disconnect", dependencies=protected)
        async def stop():
            current()
            return self.swap()

        @app.post("/api/desktop/updates", dependencies=protected)
        async def updates(body: dict):
            current()
            if type(body.get("enabled")) is bool:
                self.updates.enable(body["enabled"])
            if body.get("check") is True:
                self.updates.start(force=True)
            return self.updates.info()
