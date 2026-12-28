export const defaults = {
  seed: 117,
  rate: 5,
  burst: 3,
  reset: 30,
  capacity: [85, 155, 95],
  latency: [85, 230, 140],
  incident: "Outage",
};
export type Config = typeof defaults;
export const names = ["Groq", "Gemini", "Cerebras"];
export const strategies = ["QuotaPilot", "Round robin", "Reactive"];
export function workload(c: Config) {
  let s = c.seed >>> 0;
  function random() {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  }
  return Array.from({ length: 60 }, (_, t) =>
    Array.from({ length: c.rate * (t >= 20 && t < 30 ? c.burst : 1) }, () => ({
      t,
      tokens: 1 + Math.floor(random() * 3),
      jitter: names.map(() => Math.round(random() * 30)),
    })),
  ).flat();
}
export function compare(c: Config) {
  const jobs = workload(c);
  return strategies.map((name, k) => {
    let calls = 0,
      retries = 0,
      used = 0,
      spent = [0, 0, 0],
      blockedUntil = 0;
    const times: number[] = [],
      byProvider = [0, 0, 0],
      points = Array.from({ length: 60 }, () => ({ ok: 0, lost: 0, calls: 0 }));
    for (const [i, job] of jobs.entries()) {
      const { t, tokens, jitter } = job;
      if (!i || Math.floor(t / c.reset) !== Math.floor(jobs[i - 1].t / c.reset))
        spent = [0, 0, 0];
      const active = t >= 12 && t < 36;
      const outage = active && c.incident === "Outage";
      const limit = active && c.incident === "Rate limit";
      const point = points[t];
      let elapsed = 0,
        ok = false,
        attempts = 0;
      function score(p: number) {
        const free = c.capacity[p] - spent[p];
        const horizon = c.reset - (t % c.reset);
        const projected = (spent[p] / (1 + (t % c.reset))) * horizon;
        return (
          (0.4 * free) / c.capacity[p] +
          0.25 * Math.min(1, free / Math.max(projected, 1)) +
          (0.2 * 500) / (500 + c.latency[p]) +
          0.15
        );
      }
      let order = [0, 1, 2];
      if (k === 0)
        order = order
          .filter(
            (p) =>
              (p !== 0 || t >= blockedUntil) &&
              spent[p] + tokens <= c.capacity[p],
          )
          .sort(
            (a, b) => score(b) - score(a) || names[a].localeCompare(names[b]),
          );
      if (k === 1) order = [i % 3];
      for (const p of order) {
        calls++;
        point.calls++;
        if (attempts++) retries++;
        elapsed += c.latency[p] + jitter[p];
        if (p === 0 && (outage || limit)) {
          blockedUntil = t + (outage ? 5 : 8);
          continue;
        }
        if (spent[p] + tokens > c.capacity[p]) continue;
        spent[p] += tokens;
        used += tokens;
        byProvider[p]++;
        ok = true;
        times.push(elapsed);
        break;
      }
      if (ok) point.ok++;
      else point.lost++;
    }
    times.sort((a, b) => a - b);
    const pct = (n: number) => times[Math.ceil(times.length * n) - 1] ?? null;
    return {
      name,
      total: jobs.length,
      success: times.length,
      rate: ((100 * times.length) / jobs.length).toFixed(1),
      rejected: jobs.length - times.length,
      calls,
      retries,
      p50: pct(0.5),
      p95: pct(0.95),
      utilization: (
        (100 * used) /
        (Math.ceil(60 / c.reset) * c.capacity.reduce((a, b) => a + b))
      ).toFixed(1),
      byProvider,
      points,
    };
  });
}
