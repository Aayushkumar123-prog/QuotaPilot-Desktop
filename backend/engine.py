import asyncio
import math
import random
import time
from collections import deque
from dataclasses import dataclass, field, replace
from threading import Lock
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .day import DayBook
from .providers import Adapter


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False, strict=True)


class Message(Strict):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=16000)


class Chat(Strict):
    model: str = Field(min_length=1, max_length=64)
    messages: list[Message] = Field(min_length=1, max_length=32)
    max_tokens: int = Field(default=256, ge=1, le=4096)
    stream: Literal[False] = False
    key_slot: int | None = Field(default=None, ge=1, le=8)
    workload: Literal["routine", "important"] = "routine"

    def estimate(self):
        return self.max_tokens + sum(
            5 + math.ceil(len(m.content.encode()) / 3) for m in self.messages
        )


class Budget(Strict):
    enabled: bool = True
    rpm: int = Field(default=20, ge=1, le=10000)
    tpm: int = Field(default=12000, ge=1, le=10000000)


class Policy(Strict):
    providers: dict[str, Budget]
    priority: Literal["Balanced", "Capacity", "Latency"] = "Balanced"
    attempts: int = Field(default=2, ge=1, le=3)


WEIGHTS = {
    "Balanced": (0.4, 0.25, 0.20, 0.15),
    "Capacity": (0.55, 0.30, 0.05, 0.10),
    "Latency": (0.15, 0.10, 0.65, 0.10),
}


@dataclass
class Slot:
    number: int
    adapter: Adapter = field(repr=False)
    cooldown: float = 0
    attempts: int = 0
    failures: int = 0
    consecutive: int = 0
    tokens: int = 0
    status: int | None = None

    def state(self, now, shared):
        return {
            "slot": self.number,
            "attempts": self.attempts,
            "failures": self.failures,
            "tokens": self.tokens,
            "last_status": self.status,
            "cooldown": math.ceil(max(0, self.cooldown - now, shared - now)),
        }


@dataclass
class Lane:
    adapter: Adapter
    start: float
    calls: int = 0
    tokens: int = 0
    cooldown: float = 0
    latency: float = 0
    failures: int = 0
    count: int = 0
    history: deque = field(default_factory=lambda: deque(maxlen=10000))
    reports: dict = field(default_factory=dict)

    cursor: int = 0
    slots: list[Slot] = field(init=False)

    def __post_init__(self):
        self.slots = [Slot(1, self.adapter)] + [
            Slot(i, replace(self.adapter, key=k, additional_keys=()))
            for i, k in enumerate(self.adapter.additional_keys, 2)
        ]

    def refresh(self, now):
        if now >= self.start + 60:
            self.start += 60 * int((now - self.start) // 60)
            self.calls = self.tokens = 0
        while self.history and self.history[0][0] <= now - 60:
            self.history.popleft()
        self.reports = {k: h for k, h in self.reports.items() if h[1] > now}

    def inspect(
        self, now, policy, mode, estimate=0, alias="pilot-text", tried=(), key_slot=None
    ):
        self.refresh(now)
        name = self.adapter.name
        ordered = self.slots[self.cursor :] + self.slots[: self.cursor]
        available = [
            s
            for s in ordered
            if (key_slot is None or s.number == key_slot)
            and (name, s.number) not in tried
        ]
        selected = next((s for s in available if s.cooldown <= now), None)
        cooldown = max(self.cooldown, min((s.cooldown for s in available), default=0))
        b = policy.providers[name]
        remaining = [max(0, b.rpm - self.calls), max(0, b.tpm - self.tokens)]
        seconds = self.start + 60 - now
        head = min(remaining[0] / b.rpm, remaining[1] / b.tpm)
        exhausted = False
        reports = {}
        for k, (value, expiry, observed, stamp) in self.reports.items():
            reports[k] = {
                "remaining": observed,
                "available": value,
                "observed_at": stamp,
                "expires_in": math.ceil(expiry - now),
                "scope": "RPD" if k == "requests" else "TPM",
            }
            if value < (1 if k == "requests" else max(1, estimate)):
                exhausted = True
        eta = None
        if len(self.history) >= 3:
            span = max(now - self.history[0][0], 1)
            eta = round(
                min(
                    remaining[0] * span / len(self.history),
                    remaining[1] * span / max(1, sum(v for _, v in self.history)),
                ),
                1,
            )
        safety = 0.5 if eta is None else min(1, eta / seconds)
        speed = 500 / (500 + (self.latency or self.adapter.delay or 500))
        reliability = (self.count - self.failures + 2) / (self.count + 2)
        score = sum(
            w * v
            for w, v in zip(
                WEIGHTS[policy.priority], (head, safety, speed, reliability)
            )
        )
        if mode == "live" and not reports:
            score *= 0.85
        reason = ""
        if not b.enabled:
            reason = "Disabled"
        elif not self.adapter.accepts(alias):
            reason = "Model mismatch"
        elif not available:
            reason = "Already attempted"
        elif cooldown > now:
            reason = "Cooling down"
        elif exhausted:
            reason = "Reported limit"
        elif remaining[0] < 1:
            reason = "Request limit"
        elif remaining[1] < max(1, estimate):
            reason = "Token shortfall"
        return {
            "name": name,
            "model": self.adapter.model,
            "eligible": not reason,
            "reason": reason or "Eligible",
            "score": round(score, 5),
            "headroom": round(head, 4),
            "eta": eta,
            "reset": math.ceil(seconds),
            "requests": remaining[0],
            "tokens": remaining[1],
            "latency": round(self.latency),
            "failures": self.failures,
            "calls": self.count,
            "cooldown": math.ceil(max(0, cooldown - now)),
            "key_slot": selected.number if selected and self.adapter.key else None,
            "reports": reports,
            "quota": "simulated" if mode == "demo" else "estimated",
            "upstream": "simulated"
            if mode == "demo"
            else "reported"
            if reports
            else "unknown",
            "confidence": "low" if len(self.history) < 8 else "medium",
        }


class Engine:
    def __init__(
        self, adapters, mode, policy=None, clock=time.monotonic, db=None, wall=time.time
    ):
        self.clock, self.mode = clock, mode
        self.flight_feed = None
        adapters = list(adapters)
        self.day = DayBook(adapters, db, wall)
        self.lock = Lock()
        start = clock()
        self.lanes = {a.name: Lane(a, start) for a in adapters}
        self.policy = policy or Policy(
            providers={
                n: Budget(rpm=20 + i * 6, tpm=12000 + i * 4000)
                for i, n in enumerate(self.lanes)
            }
        )

    def snapshot(self):
        with self.lock:
            now = self.clock()
            rows = []
            for lane in self.lanes.values():
                row = lane.inspect(now, self.policy, self.mode)
                if lane.adapter.key:
                    row["key_stats"] = [s.state(now, lane.cooldown) for s in lane.slots]
                rows.append(row)

            self.day.filter(rows, "routine")
            return rows

    def preview(self, chat):
        rows, best, _ = self.reserve(chat, chat.estimate(), [], dry=True)
        return {
            "selected": best.adapter.name if best else None,
            "key_slot": next(
                (
                    r["key_slot"]
                    for r in rows
                    if best and r["name"] == best.adapter.name
                ),
                None,
            ),
            "workload": chat.workload,
            "estimate": chat.estimate(),
            "candidates": rows,
            "rule": self.day.plan.rule,
        }

    def reserve(self, chat, estimate, tried, dry=False):
        with self.lock:
            now = self.clock()
            rows = [
                p.inspect(
                    now,
                    self.policy,
                    self.mode,
                    estimate,
                    chat.model,
                    tried,
                    chat.key_slot,
                )
                for p in self.lanes.values()
            ]
            stamp = self.day.filter(rows, chat.workload)
            best = min(
                (r for r in rows if r["eligible"]),
                key=lambda r: (r["rank"], -r["score"], r["name"]),
                default=None,
            )
            if not best:
                return rows, None, None
            lane = self.lanes[best["name"]]
            best["reason"] = "Highest score · " + self.policy.priority
            if self.day.plan.rule in ("free_first", "no_paid"):
                best["reason"] = (
                    {
                        "free": "Free allowance",
                        "local": "Local fallback",
                        "paid": "Paid fallback",
                        "unknown": "Unclassified fallback",
                    }[best["tier"]]
                    + " · "
                    + self.policy.priority
                )
            if dry:
                return rows, lane, None
            self.day.debit(best["pool"], stamp)
            # Choose and advance under the same lock as budget reservation.
            slot = lane.slots[(best["key_slot"] or 1) - 1]
            if chat.key_slot is None:
                lane.cursor = slot.number % len(lane.slots)
            slot.attempts += 1
            lane.calls += 1
            lane.tokens += estimate
            entry = [now, estimate]
            lane.history.append(entry)
            for k, h in lane.reports.items():
                h[0] -= 1 if k == "requests" else estimate
            return rows, lane, (lane.start, entry, slot)

    def reconcile(self, lane, ticket, answer, ms):
        with self.lock:
            now = self.clock()
            lane.refresh(now)
            start, entry, slot = ticket
            slot.status = answer.status
            if answer.usage:
                actual = answer.usage["total_tokens"]
                slot.tokens += actual
                if lane.start == start:
                    lane.tokens += actual - entry[1]
                entry[1] = actual
            lane.count += 1
            lane.latency = ms if not lane.latency else 0.7 * lane.latency + 0.3 * ms
            for k, (value, ttl) in answer.reported.items():
                # Never increase a still-current bound from an out-of-order response.
                old = lane.reports.get(k)
                lane.reports[k] = [
                    min(value, old[0]) if old else value,
                    now + (ttl or 10),
                    value,
                    int(time.time()),
                ]
            if answer.status == 200:
                slot.consecutive = 0
            else:
                lane.failures += 1
                slot.failures += 1
                slot.consecutive += 1
                if answer.status in (401, 403, 408, 429) or answer.status >= 500:
                    delay = max(
                        answer.wait,
                        60
                        if answer.status in (401, 403)
                        else 30
                        if slot.consecutive >= 3
                        else 3,
                    )
                    until = now + delay
                    slot.cooldown = max(slot.cooldown, until)
                    # Rate limits, explicit waits and policy denials apply to the
                    # whole destination, including its other model aliases.
                    for other in self.lanes.values():
                        if (other.adapter.endpoint or other.adapter.name) != (
                            lane.adapter.endpoint or lane.adapter.name
                        ):
                            continue
                        if answer.status in (429, 403) or answer.wait:
                            other.cooldown = max(other.cooldown, until)
                        elif answer.status == 401:
                            for peer in other.slots:
                                if peer.adapter.key == slot.adapter.key:
                                    peer.cooldown = max(peer.cooldown, until)

    async def run(self, chat, rid):
        start = self.clock()
        estimate = chat.estimate()
        row = {
            "id": rid,
            "created": int(time.time()),
            "mode": self.mode,
            "model": chat.model,
            "workload": chat.workload,
            "day_rule": self.day.plan.rule,
            "estimate": estimate,
            "attempts": [],
            "selected": None,
            "usage": None,
        }
        tried = []
        status, wait = 503, 1
        result = None
        for step in range(self.policy.attempts):
            rows, lane, ticket = self.reserve(chat, estimate, tried)
            if not lane:
                row["blocked"] = rows
                delays = [
                    r["day_reset"]
                    if r["reason"]
                    in ("Daily cap reached", "Reserved for important work")
                    else r["cooldown"]
                    or max(
                        (h["expires_in"] for h in r["reports"].values()),
                        default=r["reset"],
                    )
                    if r["reason"] == "Reported limit"
                    else r["cooldown"] or r["reset"]
                    for r in rows
                    if r["reason"]
                    in (
                        "Cooling down",
                        "Reported limit",
                        "Request limit",
                        "Token shortfall",
                        "Daily cap reached",
                        "Reserved for important work",
                    )
                ]
                if delays:
                    status = 429
                    wait = max(wait, min(delays))
                break
            name = lane.adapter.name
            slot = ticket[2]
            tried.append((name, slot.number))
            if self.flight_feed:
                self.flight_feed.publish(row, name)
            before = self.clock()
            answer = await slot.adapter.execute(chat, estimate)
            ms = round(1000 * (self.clock() - before))
            self.reconcile(lane, ticket, answer, ms)
            row["attempts"].append(
                {
                    "provider": name,
                    "key_slot": slot.number if slot.adapter.key else None,
                    "status": answer.status,
                    "ms": ms,
                    "candidates": rows,
                }
            )
            if self.flight_feed:
                self.flight_feed.publish(row)
            if answer.status == 200:
                result = answer
                row.update(
                    selected=name,
                    usage=answer.usage,
                    key_slot=row["attempts"][-1]["key_slot"],
                )
                status = 200
                break
            status = (
                429
                if answer.status == 429
                else 400
                if answer.status in (400, 422)
                else 502
            )
            wait = max(wait, answer.wait)
            if chat.key_slot is not None or step + 1 >= self.policy.attempts:
                break
            if answer.status == 401 and len(lane.slots) > 1 and not answer.wait:
                # Only another approved key for this exact model can recover authentication.
                chat = chat.model_copy(update={"model": name.lower()})
            elif answer.status not in (408, 429, 500, 502, 503, 504):
                break
            await asyncio.sleep(0.035 * 2**step + random.uniform(0, 0.02))
        row.update(
            status=status,
            ms=round(1000 * (self.clock() - start)),
            retry_after=wait if status in (429, 503) else None,
        )
        return row, result
