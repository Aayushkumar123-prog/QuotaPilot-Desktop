import { useEffect, useState } from "react";
import type { Trace } from "./Console";
import { api } from "./Console";
import { offline } from "./Landing";

export type Signal = {
  id: string;
  status: number | null;
  ms: number | null;
  steps: { provider: string; status: number | null; ms: number | null }[];
};
type Packet = { cursor: number; reset: boolean; updates: Signal[] };
export type Aircraft = Signal & {
  since: number;
  landed?: number;
  replay?: boolean;
};
export const legDuration = 1150;
export function publish(signal: Signal) {
  window.dispatchEvent(new CustomEvent("qp-flight", { detail: signal }));
}
export function recorded(item: Trace): Signal {
  return {
    id: item.id,
    ms: item.ms,
    status: item.status,
    steps: item.attempts.map(({ provider, ms, status }) => ({
      provider,
      ms,
      status,
    })),
  };
}
export function numberOf(id: string) {
  return id.startsWith("sample-")
    ? "QP " + id.slice(-3)
    : id.startsWith("preview-")
      ? "QP " + id.slice(8).padStart(3, "0")
      : "QP " + id.slice(-6).toUpperCase();
}
export function flightState(t: Signal) {
  if (t.status === 499) return "Interrupted";
  if (t.status !== null)
    return t.status === 200
      ? "Delivered"
      : t.steps.length
        ? "Failed"
        : "Blocked";
  if (t.steps.at(-1)?.status && t.steps.at(-1)?.status !== 200)
    return "Checking";
  return t.steps.length > 1 ? "Rerouting" : "In flight";
}
export function useTraffic(refresh: () => Promise<void>) {
  const [planes, set] = useState<Aircraft[]>([]);
  const [link, connect] = useState(offline ? "Simulation" : "Connecting");
  useEffect(() => {
    let live = true,
      cursor: number | undefined,
      timer = 0,
      reload = 0;
    const controller = new AbortController();
    function update(events: Signal[], reset = false) {
      if (!live) return;
      const now = performance.now();
      set((prev) => {
        const next = new Map((reset ? [] : prev).map((p) => [p.id, p]));
        for (const e of events) {
          const before = next.get(e.id);
          // A slow upstream may take much longer than the visual approach.
          // Resume near its beacon when the next real attempt starts.
          const maxElapsed =
            e.steps.length > (before?.steps.length ?? 0)
              ? Math.max(0, (e.steps.length - 1) * legDuration - 150)
              : Math.max(0, e.steps.length * legDuration - 150);
          const since =
            before &&
            before.steps.length === e.steps.length &&
            e.status === null
              ? before.since
              : Math.max(before?.since ?? now, now - maxElapsed);
          next.delete(e.id);
          next.set(e.id, {
            ...e,
            since,
            landed: e.status === null ? undefined : now,
          });
        }
        const all = Array.from(next.values());
        return all.filter((p, i) => !p.landed || i >= all.length - 24);
      });
      if (
        !offline &&
        !reload &&
        (reset || events.some((e) => e.status !== null))
      ) {
        reload = window.setTimeout(() => {
          reload = 0;
          void refresh();
        }, 120);
      }
    }
    function receive(e: Event) {
      update([(e as CustomEvent<Signal>).detail]);
    }
    async function poll() {
      if (!live) return;
      if (document.hidden) {
        timer = window.setTimeout(poll, 1200);
        return;
      }
      let delay = 25;
      try {
        const packet: Packet = await api<Packet>(
          "/api/flights" +
            (cursor === undefined ? "" : "?after=" + cursor + "&wait=true"),
          undefined,
          "GET",
          undefined,
          controller.signal,
        );
        if (!live) return;
        connect("Connected");
        cursor = packet.cursor;
        if (packet.updates.length || packet.reset)
          update(packet.updates, packet.reset);
      } catch {
        if (!live) return;
        connect("Reconnecting");
        delay = 2500;
      }
      timer = window.setTimeout(poll, delay);
    }
    if (offline) window.addEventListener("qp-flight", receive);
    else void poll();
    const cleanup = window.setInterval(() => {
      const now = performance.now();
      set((old) =>
        old.some(
          (p) =>
            p.landed && now - p.landed > Math.max(3200, 1800 * p.steps.length),
        )
          ? old.filter(
              (p) =>
                !p.landed ||
                now - p.landed <= Math.max(3200, 1800 * p.steps.length),
            )
          : old,
      );
    }, 500);
    return () => {
      live = false;
      controller.abort();
      window.clearTimeout(timer);
      window.clearTimeout(reload);
      window.clearInterval(cleanup);
      window.removeEventListener("qp-flight", receive);
    };
  }, [refresh]);
  return { planes, link };
}
