import asyncio
import logging
import os
import secrets
import uuid
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .day import DayPlan
from .engine import Chat, Engine, Policy
from .flights import FlightFeed
from .providers import adapters
from .storage import Store

log = logging.getLogger("uvicorn.error")


class Fault(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message


def error(status, message, rid, wait=None):
    return JSONResponse(
        {
            "error": {"message": message, "type": "gateway_error", "code": status},
            "request_id": rid,
        },
        status_code=status,
        headers={"X-Request-ID": rid, **({"Retry-After": str(wait)} if wait else {})},
    )


def create_app(*, desktop=None, session=None):
    if session is None:
        load_dotenv(".env")
        mode = os.getenv("QP_MODE", "demo")
        admin = os.getenv("QP_ADMIN", "")
        path = os.getenv("QP_DB", "quota.sqlite")
    else:
        mode, admin, path, targets = session
    if mode not in ("live", "demo") or (mode == "live" and len(admin) < 32):
        raise RuntimeError(
            "Use demo or set a strong QP_ADMIN (32+ characters) in live mode"
        )
    db = Store(path, mode)
    engine = Engine(targets if session else adapters(mode), mode, db=db)
    feed = FlightFeed()
    engine.flight_feed = feed
    stored = db.settings()
    if stored:
        previous = Policy(**stored)
        for k, b in engine.policy.providers.items():
            engine.policy.providers[k] = previous.providers.get(k, b)
        engine.policy.priority, engine.policy.attempts = (
            previous.priority,
            previous.attempts,
        )
    app = FastAPI(title="QuotaPilot", version="1.0", docs_url=None, redoc_url=None)
    app.state.engine = engine
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
    )
    slots = asyncio.Semaphore(16)

    @app.middleware("http")
    async def limits(request: Request, call_next):
        rid = request.state.rid = "qp-" + uuid.uuid4().hex
        if (
            request.headers.get("sec-fetch-site") == "cross-site"
            and request.method != "GET"
        ):
            return error(403, "Same-origin requests only", rid)
        if request.method in ("POST", "PUT", "DELETE"):
            origin = request.headers.get("origin")
            if origin and origin != str(request.base_url).rstrip("/"):
                return error(403, "Origin denied", rid)
            length = request.headers.get(
                "content-length", "0" if request.method == "DELETE" else ""
            )
            if (
                not length.isdigit()
                or len(length) > 6
                or int(length) > 65536
                or request.headers.get("transfer-encoding")
            ):
                return error(413, "Send up to 64 KiB with Content-Length", rid)
            if (
                request.method != "DELETE"
                and request.headers.get("content-type", "").split(";")[0]
                != "application/json"
            ):
                return error(415, "JSON required", rid)
        response = await call_next(request)
        response.headers.update(
            {
                "X-Request-ID": rid,
                "X-Frame-Options": "DENY",
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "no-store",
                "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
            }
        )
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        return error(
            422,
            "Invalid or unsupported fields. Check model, messages and token bounds.",
            request.state.rid,
        )

    @app.exception_handler(Fault)
    async def fault(request, exc):
        return error(exc.status, exc.message, request.state.rid)

    def auth(request: Request):
        bearer = request.headers.get("authorization", "")
        if admin and secrets.compare_digest(
            bearer.encode(), ("Bearer " + admin).encode()
        ):
            return
        if (
            request.url.path.startswith("/v1/")
            and bearer.startswith("Bearer qp_")
            and db.valid(bearer[7:])
        ):
            return
        if not admin and not bearer:
            return
        raise Fault(401, "Valid bearer token required")

    protected = [Depends(auth)]

    if desktop:
        desktop.attach(app, protected, admin, mode)

    @app.get("/health")
    async def health():
        return {"status": "ok", "mode": mode, "locked": bool(admin)}

    @app.get("/v1/models", dependencies=protected)
    async def models():
        return {
            "object": "list",
            "data": [
                {"id": k, "object": "model", "owned_by": "quotapilot", "created": 0}
                for k in ["pilot-text", *[n.lower() for n in engine.lanes]]
            ],
        }

    def validate_target(chat):
        if chat.key_slot is not None:
            if chat.model == "pilot-text":
                raise Fault(422, "Choose a model alias to pin a key.")
            lane = next(
                (
                    lane
                    for lane in engine.lanes.values()
                    if lane.adapter.accepts(chat.model)
                ),
                None,
            )
            if not lane or not lane.adapter.key or chat.key_slot > len(lane.slots):
                raise Fault(422, "Unknown key slot for this route.")
        elif not any(p.adapter.accepts(chat.model) for p in engine.lanes.values()):
            raise Fault(404, "Unknown model alias")

    @app.post("/v1/chat/completions", dependencies=protected)
    async def complete(chat: Chat, request: Request):
        rid = request.state.rid
        if (
            chat.workload == "important"
            and admin
            and not secrets.compare_digest(
                request.headers.get("authorization", "").encode(),
                ("Bearer " + admin).encode(),
            )
        ):
            raise Fault(403, "Using the reserve requires the console operator.")
        if request.headers.get("x-qp-mode", mode) != mode:
            raise Fault(409, "Gateway mode changed. Reload before sending.")
        validate_target(chat)
        preference = request.headers.get("prefer", "")
        if preference.startswith("wait=") and preference not in {
            f"wait={n}" for n in range(6)
        }:
            raise Fault(422, "Prefer wait must be an integer from 0 to 5")
        budget = int(preference[-1]) if preference.startswith("wait=") else 0
        if slots.locked():
            return error(503, "Concurrency limit reached", rid, 1)
        async with slots:
            try:
                row, answer = await engine.run(chat, rid)
                # Wait once only if no request has left the gateway. Both the wait
                # and the second eligibility check remain inside the concurrency cap.
                if (
                    row["status"] == 429
                    and not row["attempts"]
                    and row["retry_after"] <= budget
                ):
                    first = row
                    await asyncio.sleep(first["retry_after"])
                    auth(request)
                    row, answer = await engine.run(chat, rid)
                    row["scheduled_seconds"] = first["retry_after"]
                    row["initial_block"] = first["blocked"]
                    row["ms"] += first["ms"] + 1000 * first["retry_after"]
                    row["created"] = first["created"]
                db.record(row)
                feed.publish(row, done=True)
            finally:
                if rid in feed.active:
                    feed.publish(
                        {"id": rid, "attempts": feed.active[rid]["steps"]},
                        done=True,
                        cancelled=True,
                    )
            log.info(
                "route %s %s %s %dms", rid, row["status"], row["selected"], row["ms"]
            )
            if not answer:
                return error(
                    row["status"],
                    {
                        429: "Capacity unavailable",
                        503: "No eligible routes",
                        400: "Provider rejected input",
                        502: "Upstream failed",
                    }[row["status"]],
                    rid,
                    row["retry_after"],
                )
            return {
                "id": rid,
                "object": "chat.completion",
                "created": row["created"],
                "model": chat.model,
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": answer.content},
                        "finish_reason": answer.finish,
                    }
                ],
                "usage": answer.usage,
                "provider": row["selected"],
                "key_slot": row["key_slot"],
                "mode": mode,
            }

    @app.get("/api/flights", dependencies=protected)
    async def flights(after: int | None = Query(None, ge=0), wait: bool = False):
        return await feed.read(after, wait)

    @app.get("/api/state", dependencies=protected)
    async def state():
        return {
            "mode": mode,
            "providers": engine.snapshot(),
            "day": engine.day.state(),
            **({"desktop": desktop.info()} if desktop else {}),
            "policy": engine.policy,
            "keys": db.keys(),
            "history": db.history(50, 0),
        }

    @app.get("/api/requests", dependencies=protected)
    async def history(
        limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0, le=10000000)
    ):
        return db.history(limit, offset)

    @app.put("/api/day", dependencies=protected)
    async def day_plan(plan: DayPlan, request: Request):
        if request.headers.get("x-qp-mode", mode) != mode:
            raise Fault(409, "Gateway mode changed. Reload before saving.")
        try:
            with engine.lock:
                engine.day.save(plan)
                return engine.day.state()
        except ValueError as exc:
            raise Fault(422, str(exc)) from None

    @app.post("/api/route-preview", dependencies=protected)
    async def route_preview(chat: Chat):
        validate_target(chat)
        return engine.preview(chat)

    @app.put("/api/settings", dependencies=protected)
    async def configure(policy: Policy):
        if set(policy.providers) != set(engine.lanes):
            raise Fault(422, "Supply all configured providers")
        db.settings(policy.model_dump())
        with engine.lock:
            engine.policy = policy
        return policy

    @app.post("/api/keys", dependencies=protected, status_code=201)
    async def issue():
        if len(db.keys()) >= 20:
            raise Fault(409, "Revoke a key first")
        return {"key": db.issue()}

    @app.delete("/api/keys/{key_id}", dependencies=protected)
    async def revoke(key_id: str):
        db.revoke(key_id)
        return {"revoked": True}

    build = Path(__file__).resolve().parents[1] / "frontend" / "dist"
    if build.exists():
        app.mount("/", StaticFiles(directory=build, html=True))
    return app
