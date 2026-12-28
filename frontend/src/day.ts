export const rules = {
  standard: [
    "Standard",
    "Use the routing score across all eligible providers. Paid routes are allowed.",
  ],
  free_first: [
    "Free first",
    "Try free capacity, then local models, then paid or unclassified routes.",
  ],
  no_paid: [
    "Block paid",
    "Use only routes you marked free and local endpoints. Stop when neither fits.",
  ],
  local_only: [
    "Local only",
    "Send only to loopback endpoints. Check whether your local service forwards requests.",
  ],
} as const;
export type Allowance = {
  tier: "free" | "local" | "paid" | "unknown";
  cap: number;
  reserve: number;
};
export type DayPlan = {
  rule: keyof typeof rules;
  pools: Record<string, Allowance>;
};
export type Day = {
  plan: DayPlan;
  members: Record<string, string>;
  now: number;
  reset: number;
  usage: Record<string, { used: number; first: number; last: number }>;
};

export function simulateDay(names: string[]) {
  const plan: DayPlan = {
    rule: "standard",
    pools: Object.fromEntries(
      names.map((n) => [
        n,
        n === "Cerebras"
          ? { tier: "paid", cap: 200, reserve: 0 }
          : { tier: "free", cap: 100, reserve: 10 },
      ]),
    ),
  };
  const state: Day = {
    plan,
    members: Object.fromEntries(names.map((n) => [n, n])),
    now: 0,
    reset: 0,
    usage: {},
  };
  function read() {
    state.now = Math.floor(Date.now() / 1000);
    if (state.now >= state.reset) {
      state.reset = (Math.floor(state.now / 86400) + 1) * 86400;
      state.usage = {};
    }
    return state;
  }
  function debit(pool: string) {
    const { usage, now } = read();
    const u = usage[pool] ?? { first: now, used: 0 };
    usage[pool] = { ...u, used: u.used + 1, last: now };
  }
  function evaluate(pool: string, workload: string, reason: string) {
    const { usage, plan } = read();
    const { cap, reserve, tier } = plan.pools[pool],
      left = cap ? Math.max(0, cap - (usage[pool]?.used ?? 0)) : null;
    if (!["Disabled", "Model mismatch"].includes(reason)) {
      if (plan.rule === "local_only" && tier !== "local")
        reason = "Local routes only";
      else if (plan.rule === "no_paid" && tier !== "free" && tier !== "local")
        reason = "Paid or unclassified";
      else if (left === 0) reason = "Daily cap reached";
      else if (left !== null && left <= reserve && workload !== "important")
        reason = "Reserved for important work";
    }
    const rank =
      plan.rule === "standard"
        ? 0
        : tier === "free"
          ? 0
          : tier === "local"
            ? 1
            : 2;
    return {
      reason,
      eligible: reason === "Eligible",
      rank,
      tier,
      pool,
      day_left: left,
      protected: Math.min(left ?? 0, reserve),
    };
  }
  return { read, debit, evaluate };
}
