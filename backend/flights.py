"""Bounded, worker-local stream of routing metadata, independent of request content."""

import asyncio
from collections import deque


class FlightFeed:
    def __init__(self):
        self.sequence = 0
        self.entries = deque(maxlen=384)
        self.active = {}
        self.changed = asyncio.Event()

    def publish(self, row, provider=None, *, done=False, cancelled=False):
        steps = [
            {key: attempt[key] for key in ("provider", "status", "ms")}
            for attempt in row["attempts"]
        ]
        if provider:
            steps.append({"provider": provider, "status": None, "ms": None})
        rid = row["id"]
        self.sequence += 1
        item = {
            "id": rid,
            "steps": steps,
            "status": (499 if cancelled else row["status"]) if done else None,
            "ms": row.get("ms") if done else None,
            "sequence": self.sequence,
        }
        if done:
            self.active.pop(rid, None)
        else:
            self.active[rid] = item
        self.entries.append(item)
        self.changed.set()
        self.changed = asyncio.Event()

    async def read(self, after, wait):
        if after == self.sequence and wait:
            try:
                await asyncio.wait_for(self.changed.wait(), 8)
            except TimeoutError:
                pass
        reset = (
            after is None
            or after > self.sequence
            or after < self.sequence - len(self.entries)
        )
        updates = (
            list(self.active.values())
            if reset
            else [e for e in self.entries if e["sequence"] > after]
        )
        return {"cursor": self.sequence, "updates": updates, "reset": reset}
