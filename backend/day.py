"""Daily attempt accounting. Invoked under the single worker's routing lock."""

import json
import time
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Allowance(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    tier: Literal["unknown", "free", "paid", "local"] = "unknown"
    cap: int = Field(default=0, ge=0, le=10000000)
    reserve: int = Field(default=0, ge=0, le=10000000)

    @model_validator(mode="after")
    def limits(self):
        if self.reserve > self.cap or (self.tier == "free" and not self.cap):
            raise ValueError("Free routes need a cap. A reserve must fit inside it.")
        return self


class DayPlan(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    rule: Literal["standard", "free_first", "no_paid", "local_only"] = "standard"
    pools: dict[str, Allowance]


def pool_for(adapter):
    # A custom URL is a separate operator-approved destination per alias.
    if adapter.service and adapter.service != "Custom":
        return adapter.service
    return adapter.name


class DayBook:
    def __init__(self, adapters, db=None, wall=time.time):
        self.db = db
        self.wall = wall
        self.day = None
        self.usage = {}
        self.members = {}
        self.local = set()
        initial = {}
        for a in adapters:
            pool = pool_for(a)
            self.members[a.name] = pool
            local = urlsplit(a.endpoint).hostname in ("127.0.0.1", "localhost")
            if local:
                self.local.add(pool)
            if a.delay:
                tier = "paid" if a.name == "Cerebras" else "free"
                initial[pool] = Allowance(
                    tier=tier,
                    cap=200 if tier == "paid" else 100,
                    reserve=0 if tier == "paid" else 10,
                )
            else:
                initial[pool] = Allowance(tier="local" if local else "unknown")
        self.plan = DayPlan(pools=initial)
        saved = db.query("SELECT data FROM day_plans WHERE mode=?") if db else []
        if saved:
            old = DayPlan.model_validate_json(saved[0][0])
            self.plan.rule = old.rule
            for pool, limit in old.pools.items():
                if pool in initial and (pool in self.local) == (limit.tier == "local"):
                    self.plan.pools[pool] = limit
        self.roll()

    def save(self, plan):
        if set(plan.pools) != set(self.plan.pools) or any(
            (p in self.local) != (b.tier == "local") for p, b in plan.pools.items()
        ):
            raise ValueError("The provider list or local routes changed. Reload first.")
        if self.db:
            self.db.query(
                "REPLACE INTO day_plans VALUES(?,?)", json.dumps(plan.model_dump())
            )
        self.plan = plan

    def roll(self):
        now = int(self.wall())
        day = now // 86400
        if self.day != day:
            used = {}
            if self.db:
                for name, n, first, last in self.db.query(
                    "SELECT pool,used,first_at,last_at FROM day_usage WHERE mode=? AND day=?",
                    day,
                ):
                    used[name] = (n, first, last)
            self.usage = used
            self.day = day
        return now

    def state(self):
        now = self.roll()
        return {
            "plan": self.plan.model_dump(),
            "members": self.members,
            "now": now,
            "reset": (self.day + 1) * 86400,
            "usage": {
                k: {"used": v[0], "first": v[1], "last": v[2]}
                for k, v in self.usage.items()
                if k in self.plan.pools
            },
        }

    def filter(self, rows, workload):
        now = self.roll()
        for row in rows:
            pool = self.members[row["name"]]
            budget = self.plan.pools[pool]
            used = self.usage.get(pool, (0, 0, 0))[0]
            tier = budget.tier
            left = max(0, budget.cap - used) if budget.cap else None
            rank = 0
            rule = self.plan.rule
            reason = ""
            if rule == "local_only" and tier != "local":
                reason = "Local routes only"
            elif rule == "no_paid" and tier not in ("free", "local"):
                reason = "Paid or unclassified"
            elif left == 0:
                reason = "Daily cap reached"
            elif (
                left is not None and left <= budget.reserve and workload != "important"
            ):
                reason = "Reserved for important work"
            if rule in ("no_paid", "free_first"):
                rank = {"free": 0, "local": 1, "unknown": 2, "paid": 2}[tier]
            row.update(
                pool=pool,
                tier=tier,
                day_left=left,
                protected=min(left or 0, budget.reserve),
                rank=rank,
                day_reset=(self.day + 1) * 86400 - now,
            )
            if reason and row["reason"] not in (
                "Model mismatch",
                "Disabled",
                "Already attempted",
            ):
                row.update(eligible=False, reason=reason)
        return now

    def debit(self, pool, now):
        # Commit before any network call. Crashes and failed attempts remain charged.
        used, first, _ = self.usage.get(pool, (0, now, now))
        if self.db:
            self.db.query(
                """INSERT INTO day_usage VALUES(?,?,?,?,?,?)
               ON CONFLICT(mode,day,pool) DO UPDATE SET used=day_usage.used+1,last_at=excluded.last_at""",
                self.day,
                pool,
                1,
                now,
                now,
            )
        self.usage[pool] = (used + 1, first, now)
