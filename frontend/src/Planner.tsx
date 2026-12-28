import { useState } from "react";
import { ArrowUpRight, Check, Clock3 } from "lucide-react";
import { api, type State } from "./Console";
import { rules, type Allowance, type Day, type DayPlan } from "./day";
import { offline } from "./Landing";

const time = (t: number) =>
  new Date(t * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
const fmt = (n: number) => n.toLocaleString();
function pace(day: Day, id: string, left: number) {
  const log = day.usage[id];
  if (
    !log ||
    log.used < 3 ||
    log.last - log.first < 60 ||
    day.now - log.last > 3600
  )
    return "Gathering pace data";
  const rate = (log.used - 1) / (day.now - log.first);
  const end = day.now + left / rate;
  return (
    (end >= day.reset
      ? "On pace through reset"
      : "Routine limit around " + time(end)) +
    " · " +
    (3600 * rate).toFixed(1) +
    "/h"
  );
}
function RouteStamp() {
  return (
    <svg className="day-stamp" viewBox="0 0 235 108" aria-hidden="true">
      <circle
        cx="162"
        cy="51"
        r="43"
        stroke="#ffbf78"
        strokeDasharray="1 4"
        fill="none"
        strokeWidth="6"
      />
      <path
        d="M2 86C68 122 115 18 65 42S91 132 163 46"
        stroke="#ffeac5"
        strokeWidth="1.7"
        strokeDasharray="4 5"
        fill="none"
      />
      <path fill="#ffc08c" d="M124 38L222 13L167 76L159 53Z" />
      <path fill="#fff3d5" d="M124 38L222 13L159 53Z" />
      <path d="M159 53L222 13L164 60L154 68Z" fill="#dc6133" />
    </svg>
  );
}
export function Planner({
  data,
  refresh,
}: {
  data: State;
  refresh: () => Promise<void>;
}) {
  const [draft, edit] = useState<DayPlan>();
  const [note, tell] = useState("");
  const [saving, wait] = useState(false);
  const [routine, setRoutine] = useState(120),
    [important, setImportant] = useState(20);
  const day = data.day;
  if (!day) return <p>Restart the updated gateway to load the day planner.</p>;
  const plan = draft ?? day.plan;
  function change(next: DayPlan) {
    edit(next);
    tell("Unsaved changes");
  }
  function patch(id: string, changes: Partial<Allowance>) {
    change({
      ...plan,
      pools: { ...plan.pools, [id]: { ...plan.pools[id], ...changes } },
    });
  }
  let free = 0,
    held = 0;
  const rows = Object.entries(plan.pools).map(([id, b]) => {
    const aliases = Object.keys(day.members).filter(
      (n) => day.members[n] === id,
    );
    const active = aliases.some((n) => data.policy.providers[n]?.enabled);
    const used = day.usage[id]?.used ?? 0,
      left = Math.max(0, b.cap - used),
      reserve = Math.max(0, Math.min(left, b.reserve));
    if (active && b.tier === "free" && plan.rule !== "local_only") {
      free += left;
      held += reserve;
    }
    return { id, b, aliases, active, used, left, reserve };
  });
  // Proportionally top up only unprotected capacity. Carry the integer remainder
  // through the shrinking pool so the sum matches the requested number exactly.
  const extra = Math.max(0, Math.min(important, free) - held);
  function protect() {
    let need = extra,
      available = free - held;
    const pools = { ...plan.pools };
    for (const { id, b, active, left, reserve } of rows) {
      if (!active || b.tier !== "free" || left <= reserve || need === 0)
        continue;
      const space = left - reserve;
      const add = Math.round((need * space) / available);
      pools[id] = { ...b, reserve: b.reserve + add };
      need -= add;
      available -= space;
    }
    change({ ...plan, pools });
    tell("Review the new reserves and save to apply them.");
  }
  const protectedFit = Math.min(important, free);
  const regularFit = Math.min(routine, free - held, free - protectedFit);
  const fit = protectedFit + regularFit,
    total = routine + important;
  const valid = rows.every(
    ({ b }) =>
      b.reserve <= b.cap &&
      (b.tier !== "free" || b.cap > 0) &&
      b.cap <= 10000000 &&
      b.reserve >= 0 &&
      b.cap >= 0 &&
      Number.isInteger(b.reserve) &&
      Number.isInteger(b.cap),
  );
  return (
    <div className="day-book">
      <section className="day-ticket" aria-label="Free capacity forecast">
        <div className="day-ticket-main">
          <RouteStamp />
          <div className="day-code">
            {draft ? "Draft · " : ""}
            {data.mode === "demo" ? "Sample " : ""}Free allowance
          </div>
          <div className="day-total">
            {fmt(free)} <span>left today</span>
          </div>
          <div className="day-bar" aria-hidden="true">
            <i
              style={{ width: (free ? (100 * (free - held)) / free : 0) + "%" }}
            />
            <i style={{ width: (free ? (100 * held) / free : 0) + "%" }} />
          </div>
          <div className="day-legend">
            <span>{fmt(free - held)} available to all</span>
            <span>{fmt(held)} protected</span>
          </div>
          <div className="day-clock">
            <Clock3 size={15} /> Resets at {time(day.reset)} your time · 00:00
            UTC
          </div>
        </div>
        <div className="day-stub">
          <h3>Will my batch fit?</h3>
          <div className="day-fields">
            <label>
              Routine
              <input
                type="number"
                min="0"
                max="10000000"
                value={routine}
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                  setRoutine(
                    Math.min(
                      10000000,
                      Math.max(0, Math.floor(+e.target.value)),
                    ),
                  )
                }
              />
            </label>
            <label>
              Important
              <input
                type="number"
                min="0"
                max="10000000"
                value={important}
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                  setImportant(
                    Math.min(
                      10000000,
                      Math.max(0, Math.floor(+e.target.value)),
                    ),
                  )
                }
              />
            </label>
          </div>
          <div role="status" className="day-fit">
            <b>
              {fmt(fit)} of {fmt(total)} fit
            </b>{" "}
            {fit === total ? (
              <Check size={18} />
            ) : (
              <span>· {fmt(total - fit)} short</span>
            )}
            <small>
              {fmt(regularFit)} routine and {fmt(protectedFit)} important
            </small>
          </div>
          {extra > 0 && valid ? (
            <button
              type="button"
              className="day-protect"
              onClick={protect}
              disabled={saving}
            >
              Draft {fmt(extra)} more protected slots <ArrowUpRight size={16} />
            </button>
          ) : held > 0 && important > 0 && important <= held ? (
            <small>Covered by your reserve</small>
          ) : null}
        </div>
      </section>
      <p className="day-fine">
        Best case for enabled free pools. Run the routine portion shown above
        first, then use the reserve for important work. Each attempt uses one
        slot. Retries, model choice and minute limits can reduce how many
        requests finish. Local capacity is separate.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!draft || !valid || saving) return;
          wait(true);
          try {
            await api("/api/day", plan, "PUT", data.mode);
            await refresh();
            edit(undefined);
            tell(offline ? "Plan applied until reload" : "Day plan saved");
          } catch (err) {
            tell((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={saving}>
          <legend>Routing rule</legend>
          {draft && (
            <div className="day-draft">
              Previewing changes ·{" "}
              <button
                type="button"
                onClick={() => document.getElementById("apply-day")?.focus()}
              >
                Review and save ↓
              </button>
            </div>
          )}
          <div className="day-tabs">
            {(Object.keys(rules) as (keyof typeof rules)[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={plan.rule === key}
                onClick={() => change({ ...plan, rule: key })}
              >
                {rules[key][0]}
              </button>
            ))}
          </div>
          <p>
            {rules[plan.rule][1]}{" "}
            {plan.rule === "local_only" &&
              !rows.some((r) => r.active && r.b.tier === "local") &&
              "No local route is enabled. Connect Ollama or LM Studio to send requests."}
          </p>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>Daily allowances</legend>
          <p>
            Set a cap in attempts and save the last few for important work. Zero
            means uncapped and requires zero reserve. Free routes need a cap.
            Check pricing for every model in a group before marking it free.
          </p>
          {rows.map(({ id, b, aliases, active, used, left, reserve }) => (
            <div key={id} className="day-row">
              <div className="day-progress">
                <strong>{id}</strong> {!active && " · Disabled"}
                {aliases.join() !== id && <small>{aliases.join(" · ")}</small>}
                <div>
                  {fmt(used)} used ·{" "}
                  {b.cap
                    ? fmt(left) + " left · " + fmt(reserve) + " protected"
                    : "No daily cap"}
                </div>
                <div className="day-bar" aria-hidden="true">
                  <i
                    style={{
                      width: (b.cap ? 100 * (1 - left / b.cap) : 0) + "%",
                    }}
                  />
                  <i
                    style={{
                      width: (b.cap ? (100 * reserve) / b.cap : 0) + "%",
                    }}
                  />
                </div>
                <small>
                  {!active
                    ? "Paused"
                    : !b.cap
                      ? "Usage tracked"
                      : left === 0
                        ? "Daily limit reached"
                        : left === reserve
                          ? "Important requests only"
                          : pace(day, id, left - reserve)}
                </small>
              </div>
              <label>
                Route type
                <select
                  aria-label={id + " route type"}
                  disabled={b.tier === "local"}
                  value={b.tier}
                  onChange={(e) =>
                    patch(id, { tier: e.target.value as Allowance["tier"] })
                  }
                >
                  {b.tier === "local" ? (
                    <option value="local">Local</option>
                  ) : (
                    <>
                      <option value="unknown">Unclassified</option>
                      <option value="free">Free</option>
                      <option value="paid">Paid</option>
                    </>
                  )}
                </select>
              </label>
              <label>
                Daily cap
                <input
                  type="number"
                  required
                  min={b.tier === "free" ? 1 : 0}
                  max={10000000}
                  aria-label={id + " daily cap"}
                  value={b.cap}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => patch(id, { cap: +e.target.value })}
                />
              </label>
              <label>
                Reserve
                <input
                  type="number"
                  required
                  min="0"
                  max={b.cap}
                  aria-label={id + " reserve"}
                  value={b.reserve}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => patch(id, { reserve: +e.target.value })}
                />
              </label>
            </div>
          ))}
        </fieldset>
        <div className="day-actions">
          <button
            className="btn primary"
            id="apply-day"
            type="submit"
            disabled={!draft || !valid || saving}
          >
            {saving ? "Saving…" : "Save plan"}
          </button>
          {draft && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                edit(undefined);
                tell("");
              }}
            >
              Discard
            </button>
          )}
          <span role="status">
            {valid
              ? note
              : "Check caps and reserves. Reserve cannot exceed the cap."}
          </span>
          <a href="#playground">
            Try in Playground <ArrowUpRight size={16} />
          </a>
        </div>
      </form>
      <p className="day-fine">
        {offline ? "Offline sample. Changes reset on reload. " : ""}Counts cover
        only attempts through this gateway. A free label cannot guarantee zero
        charges. Pace uses today’s activity and needs at least three attempts
        over a minute.
      </p>
    </div>
  );
}
