/** Local, in-memory illustration for the standalone HTML. No network or credentials. */
import type { State, Trace, Policy } from "./Console";
import { publish, recorded } from "./traffic";
import { names } from "./simulation";
import { simulateDay, type DayPlan } from "./day";
const book = simulateDay(names);
function order(a: State["providers"][number], b: State["providers"][number]) {
  return (
    (a.rank ?? 0) - (b.rank ?? 0) ||
    b.score - a.score ||
    a.name.localeCompare(b.name)
  );
}
let start = performance.now();
let initialized = false;
let serial = 0;
const lanes = names.map((name, i) => ({
  name,
  ms: [145, 285, 210][i],
  spent: 0,
  used: 0,
  calls: 0,
}));
const history: Trace[] = [];
let policy: Policy = {
  attempts: 2,
  priority: "Balanced",
  providers: Object.fromEntries(
    names.map((name, i) => [
      name,
      { enabled: true, rpm: 20 + i * 6, tpm: 12000 + i * 4000 },
    ]),
  ),
};
function inspect(
  model = "pilot-text",
  estimate = 1,
  workload = "routine",
): State["providers"] {
  const now = performance.now();
  if (now - start >= 60000) {
    start = now;
    for (const l of lanes) {
      l.used = 0;
      l.spent = 0;
    }
  }
  const elapsed = Math.max(0.1, (now - start) / 1000),
    reset = Math.ceil(60 - elapsed);
  return lanes.map((l) => {
    const name = l.name,
      b = policy.providers[name],
      requests = Math.max(0, b.rpm - l.used),
      tokens = Math.max(0, b.tpm - l.spent);
    const headroom = Math.min(requests / b.rpm, tokens / b.tpm);
    const eta =
      l.used < 3
        ? null
        : Math.round(
            10 * elapsed * Math.min(requests / l.used, tokens / l.spent),
          ) / 10;
    const weights =
      policy.priority === "Capacity"
        ? [0.55, 0.3, 0.05, 0.1]
        : policy.priority === "Latency"
          ? [0.15, 0.1, 0.65, 0.1]
          : [0.4, 0.25, 0.2, 0.15];
    const score =
      weights[0] * headroom +
      weights[1] * (eta === null ? 0.5 : Math.min(1, eta / reset)) +
      (weights[2] * 500) / (500 + l.ms) +
      weights[3];
    const reason = !b.enabled
      ? "Disabled"
      : model !== "pilot-text" && model !== name.toLowerCase()
        ? "Model mismatch"
        : !requests
          ? "Request limit"
          : tokens < estimate
            ? "Token shortfall"
            : "Eligible";
    return {
      name,
      ...book.evaluate(name, workload, reason),
      score,
      headroom,
      requests,
      tokens,
      reset,
      eta,
      calls: l.calls,
      model: "preview-text",
      latency: l.calls ? l.ms : 0,
      cooldown: 0,
      failures: 0,
      reports: {},
      confidence: l.used < 8 ? "low" : "medium",
      quota: "simulated",
      upstream: "simulated",
    };
  });
}
export async function preview(path: string, body: unknown): Promise<unknown> {
  if (path === "/api/state" && !initialized) {
    initialized = true;
    prime();
  }
  if (path === "/api/state")
    return {
      mode: "demo",
      day: book.read(),
      providers: inspect(),
      history: history.slice(0, 50),
      policy,
      keys: [],
    };
  if (path.startsWith("/api/requests")) {
    const offset = Number(path.split("=")[1]);
    return history.slice(offset, offset + 50);
  }
  if (path === "/api/settings") {
    policy = body as Policy;
    return policy;
  }
  if (path === "/api/day") {
    book.read().plan = body as DayPlan;
    return book.read();
  }
  if (
    path !== "/api/route-preview" &&
    path !== "/v1/chat/completions" &&
    path !== "/preview/divert"
  )
    throw new Error("Start the local server to use this action.");
  const {
    model,
    messages,
    max_tokens,
    workload = "routine",
  } = body as {
    workload?: string;
    model: string;
    messages: { content: string }[];
    max_tokens: number;
  };
  const estimate =
    max_tokens +
    5 +
    Math.ceil(new TextEncoder().encode(messages[0].content).length / 3);
  let candidates = inspect(model, estimate, workload);
  let best = candidates.filter((c) => c.eligible).sort(order)[0];
  const rule = book.read().plan.rule;
  function picked(tier?: string) {
    return (
      (rule === "standard"
        ? "Highest score"
        : tier === "free"
          ? "Free allowance"
          : tier === "paid"
            ? "Paid fallback"
            : "Unclassified fallback") +
      " · " +
      policy.priority
    );
  }
  if (path === "/api/route-preview") {
    if (best) best.reason = picked(best.tier);
    return {
      selected: best?.name ?? null,
      candidates,
      estimate,
      rule,
      workload,
    };
  }
  serial = Math.max(serial + 1, history.length + 1);
  const trace: Trace = {
    workload,
    day_rule: rule,
    model,
    estimate,
    id: "preview-" + serial,
    created: Math.floor(Date.now() / 1000),
    selected: null,
    attempts: [],
    ms: 0,
    status: 429,
    usage: null,
  };
  if (!best) {
    trace.blocked = candidates;
    history.unshift(trace);
    publish(recorded(trace));
    throw Object.assign(
      new Error("No eligible provider in this preview window"),
      { rid: trace.id },
    );
  }
  // One offline exercise per batch. Only eligible alternatives can receive it.
  if (
    path === "/preview/divert" &&
    policy.attempts > 1 &&
    candidates.filter((c) => c.eligible).length > 1
  ) {
    const source = lanes[names.indexOf(best.name)];
    book.debit(source.name);
    source.used++;
    source.calls++;
    best.reason = picked(best.tier);
    publish({
      id: trace.id,
      status: null,
      ms: null,
      steps: [{ provider: source.name, status: null, ms: null }],
    });
    await new Promise((resolve) => setTimeout(resolve, 1050));
    trace.attempts.push({
      provider: source.name,
      ms: 1050,
      status: 429,
      candidates,
    });
    candidates = inspect(model, estimate, workload).map((c) =>
      c.name === source.name
        ? { ...c, eligible: false, reason: "Rate limited · 429" }
        : c,
    );
    const backup = candidates.filter((c) => c.eligible).sort(order)[0];
    if (!backup) {
      trace.ms = 1050;
      trace.blocked = candidates;
      history.unshift(trace);
      publish(recorded(trace));
      throw Object.assign(new Error("No backup route available"), {
        rid: trace.id,
      });
    }
    best = backup;
  }
  const lane = lanes[names.indexOf(best.name)];
  const content = (
    "Simulated reply from " +
    lane.name +
    ". This preview runs locally in your browser. The full project runs the gateway with FastAPI."
  )
    .split(" ")
    .slice(0, max_tokens);
  const tokens = estimate - max_tokens + content.length;
  book.debit(lane.name);
  lane.used++;
  lane.calls++;
  lane.spent += tokens;
  best.reason = picked(best.tier);
  Object.assign(trace, {
    selected: lane.name,
    ms: lane.ms + (trace.attempts.length ? 1050 : 0),
    status: 200,
    usage: { total_tokens: tokens },
    attempts: [
      ...trace.attempts,
      { provider: lane.name, status: 200, ms: lane.ms, candidates },
    ],
  });
  publish({
    id: trace.id,
    status: null,
    ms: null,
    steps: [
      ...recorded(trace).steps.slice(0, -1),
      { provider: lane.name, status: null, ms: null },
    ],
  });
  await new Promise((resolve) => setTimeout(resolve, lane.ms));
  history.unshift(trace);
  publish(recorded(trace));
  return {
    id: trace.id,
    provider: lane.name,
    choices: [{ message: { content: content.join(" ") } }],
  };
}

// Populate the standalone demo only. These simulated traces never reach the server.
function prime() {
  start = performance.now() - 35000;
  const samples = [
    118, 160, 148, 245, 207, 173, 196, 282, 267, 315, 207, 178, 132, 153, 135,
    163, 260, 215, 232, 184, 151, 139, 187, 158, 185, 263, 298, 224, 246, 308,
    342, 323, 268, 286, 222, 191, 211, 155, 202, 238,
  ];
  // Two-second intervals with short bursts and gaps.
  const activity = [2, 1, 3, 2, 4, 1, 2, 3, 1, 1, 0, 2, 4, 3, 4, 2, 3, 2];
  const offsets = activity.flatMap((count, bucket) =>
    Array.from({ length: count }, (_, k) => 2 * bucket + (2 * k) / count),
  );
  const now = Date.now() / 1000;
  for (const [i, ms] of samples.entries()) {
    const tokens = 53 + ((i * i * 67 + i * 113 + 146) % 457);
    const model = "pilot-text",
      estimate = tokens + 35;
    const candidates = inspect(model, estimate);
    const best = candidates.filter((p) => p.eligible).sort(order)[0];
    if (!best) break;
    const lane = lanes[names.indexOf(best.name)];
    lane.spent += tokens;
    lane.calls++;
    book.debit(lane.name);
    lane.used++;
    best.reason = "Highest score · Balanced";
    history.unshift({
      id: "sample-" + String(i + 1).padStart(3, "0"),
      created: now - 35 + offsets[i],
      model,
      estimate,
      selected: lane.name,
      usage: { total_tokens: tokens },
      ms,
      status: 200,
      attempts: [{ provider: lane.name, ms, status: 200, candidates }],
    });
  }
}

// A single recorded incident for the optional opening. This fixture has
// historical snapshots of its own and never edits the user's current budgets.
export function appendDiversion() {
  if (!initialized) {
    initialized = true;
    prime();
  }
  if (history.some((t) => t.id === "sample-QP041")) return;
  const snapshot = lanes.map((lane, i) => {
    const headroom = [17 / 20, 16 / 26, 13 / 32][i];
    return {
      name: lane.name,
      model: "preview-text",
      eligible: true,
      reason: "Eligible",
      score: 0.4 * headroom + 0.25 * 0.5 + (0.2 * 500) / (500 + lane.ms) + 0.15,
      headroom,
      requests: [17, 16, 13][i],
      tokens: [11200, 12300, 14000][i],
      reset: 42,
      latency: lane.ms,
      calls: 2,
      failures: 0,
      cooldown: 0,
      eta: null,
      confidence: "low",
      quota: "simulated",
      upstream: "simulated",
      reports: {},
    };
  });
  const retry = snapshot.map((p, i) =>
    i === 0
      ? {
          ...p,
          eligible: false,
          reason: "Rate limited · 429",
          cooldown: 30,
          failures: 1,
          calls: 3,
        }
      : { ...p },
  );
  snapshot[0].reason = "Highest score · Balanced";
  retry[1].reason = "Highest score · Balanced";
  history.unshift({
    id: "sample-QP041",
    created: Date.now() / 1000,
    model: "pilot-text",
    estimate: 176,
    ms: 331,
    selected: "Gemini",
    status: 200,
    usage: { total_tokens: 92 },
    attempts: [
      { provider: "Groq", ms: 46, status: 429, candidates: snapshot },
      { provider: "Gemini", ms: 285, status: 200, candidates: retry },
    ],
  });
}
