import { Desk, type DeskInfo } from "./Desk";
import { useRoutes } from "./Routes";
import { Developer } from "./Developer";
import { Planner } from "./Planner";
import { rules, type Day, type DayPlan } from "./day";
import { CalendarClock, CodeXml } from "lucide-react";
import {
  Light,
  Destination,
  Scenery,
  Airship,
  Beacon,
  Cableway,
  RidgeHistory,
  RouteFilm,
} from "./Excursions";
import {
  PageIntro,
  Timeline,
  Capacity,
  Weights,
  AccessCard,
  Delivery,
} from "./Instruments";
import { preview } from "./preview";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  CircleHelp,
  Moon,
  Sun,
  Search,
  Map as MapIcon,
  X,
  Pause,
  ArrowRight,
  ArrowUpRight,
  Menu,
  ChevronDown,
  Clock3 as ClockIcon,
  BookOpen,
  Boxes,
  ChartNoAxesCombined,
  ChevronRight,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  List,
  LogOut,
  Play,
  Send,
  Settings2,
  Terminal,
  Trash2,
} from "lucide-react";
import { Chapter } from "./Panorama";
import { Deck } from "./Deck";
import { Atlas } from "./Atlas";
import { Lab } from "./Lab";
import { CopyCode, offline } from "./Landing";
export type Lane = {
  key_stats?: {
    slot: number;
    attempts: number;
    failures: number;
    tokens: number;
    last_status: number | null;
    cooldown: number;
  }[];
  key_slot?: number | null;
  pool?: string;
  tier?: string;
  day_left?: number | null;
  protected?: number;
  rank?: number;
  name: string;
  model: string;
  eligible: boolean;
  reason: string;
  score: number;
  headroom: number;
  eta: number | null;
  reset: number;
  requests: number;
  tokens: number;
  latency: number;
  failures: number;
  calls: number;
  cooldown: number;
  quota: string;
  upstream: string;
  confidence: string;
  reports: Record<
    string,
    {
      scope: string;
      remaining: number;
      expires_in: number;
      observed_at: number;
    }
  >;
};
export type Trace = {
  key_slot?: number | null;
  day_rule?: DayPlan["rule"];
  workload?: string;
  id: string;
  created: number;
  status: number;
  model: string;
  estimate: number;
  ms: number;
  selected: string | null;
  usage: { total_tokens: number } | null;
  attempts: {
    key_slot?: number | null;
    provider: string;
    status: number;
    ms: number;
    candidates: Lane[];
  }[];
  blocked?: Lane[];
};
type Budget = { enabled: boolean; rpm: number; tpm: number };
export type Policy = {
  providers: Record<string, Budget>;
  priority: string;
  attempts: number;
};
export type State = {
  desktop?: DeskInfo;
  day?: Day;
  mode: string;
  providers: Lane[];
  policy: Policy;
  history: Trace[];
  keys: { id: string; created: number }[];
};
type Completion = {
  id: string;
  choices: { message: { content: string } }[];
  provider: string;
};
const nav = [
  ["console", "Overview", LayoutDashboard],
  ["map", "Route map", MapIcon],
  ["analytics", "Quota analytics", ChartNoAxesCombined],
  ["requests", "Request history", List],
  ["playground", "Playground", Terminal],
  ["simulator", "Simulation lab", FlaskConical],
  ["providers", "Providers", Boxes],
  ["keys", "API keys", KeyRound],
  ["settings", "Routing settings", Settings2],
  ["docs", "Documentation", BookOpen],
  ["developer", "Developer", CodeXml],
  ["planner", "Day planner", CalendarClock],
] as const;
export const pages = [...nav.map(([slug]) => String(slug)), "setup"];
let credential = "";
export function enterDesk(token: string) {
  credential = token;
}
export async function pairDesk() {
  if (offline || !location.hash.startsWith("#pair=")) return;
  const code = location.hash.slice(6);
  history.replaceState(null, "", "#setup");
  try {
    sessionStorage.setItem("qp-tray", "1");
  } catch {}
  try {
    enterDesk(
      (await api<{ token: string }>("/api/desktop/pair", { code })).token,
    );
  } catch {
    credential = "";
  }
}
class ApiError extends Error {
  constructor(
    public code: number,
    message: string,
    public rid: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  expectedMode?: string,
  signal?: AbortSignal,
): Promise<T> {
  if (offline) return (await preview(path, body)) as T;
  const response = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(expectedMode ? { "X-QP-Mode": expectedMode } : {}),
      ...(credential ? { Authorization: "Bearer " + credential } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(50000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      response.status,
      data.error?.message || "Request failed",
      data.request_id,
    );
  return data;
}
export function send(
  content: string,
  model = "pilot-text",
  max_tokens = 128,
  mode = "demo",
  workload = "routine",
  key_slot?: number,
) {
  return api<Completion>(
    "/v1/chat/completions",
    {
      model,
      messages: [{ role: "user", content }],
      max_tokens,
      key_slot,
      workload,
    },
    "POST",
    mode,
  );
}

const clock = (value: number) =>
  new Date(value * 1000).toLocaleTimeString("en-GB");
export function Inspect({ trace }: { trace: Trace }) {
  return (
    <div className="trace">
      <p>
        {trace.model} · {trace.estimate} tokens reserved per attempt ·{" "}
        {trace.id}{" "}
        {trace.day_rule &&
          " · " + rules[trace.day_rule][0] + " · " + trace.workload}
      </p>
      {[
        ...trace.attempts,
        ...(trace.blocked
          ? [
              {
                key_slot: null,
                provider: "No eligible provider",
                status: trace.status,
                ms: 0,
                candidates: trace.blocked,
              },
            ]
          : []),
      ].map((a) => (
        <div key={a.provider + ":" + a.key_slot}>
          <h4>
            {a.provider}
            {a.key_slot ? " · Key " + a.key_slot : ""} / HTTP {a.status} /{" "}
            {a.ms} ms
          </h4>
          {a.candidates.map((c) => (
            <div key={c.name} className="candidate">
              <b>{c.name}</b>
              <span>{c.eligible ? c.score.toFixed(3) : "—"}</span>
              <span>{Math.round(c.headroom * 100)}% free</span>
              <span>{c.eta === null ? "Learning" : "ETA " + c.eta + "s"}</span>
              <span
                className={
                  c.name === a.provider ? "accent" : c.eligible ? "" : "orange"
                }
              >
                {c.reason}{" "}
                {c.day_left != null && (
                  <small className="day-meta">
                    {c.day_left} left before attempt · {c.protected} protected
                  </small>
                )}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
function History({ rows, short = false }: { rows: Trace[]; short?: boolean }) {
  const [filter, set] = useState("All");
  const [provider, select] = useState("");
  const [query, search] = useState("");
  const choices = Array.from(
    new Set(
      [...rows.map((r) => r.selected || "Unrouted"), provider].filter(Boolean),
    ),
  ).sort();
  const shown = rows.filter(
    (r) =>
      (filter === "All" || (filter === "Success") === (r.status === 200)) &&
      (!provider || (r.selected || "Unrouted") === provider) &&
      [r.id, r.model, String(r.status)].some((v) =>
        v.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <>
      {!short && shown.length > 0 && <RidgeHistory rows={shown} />}
      <section className="panel flight-register">
        <div className="between">
          <h3>{short ? "Recent requests" : "Routing traces"}</h3>
          {short ? (
            <a href="#requests">
              View all <ArrowRight size={15} />
            </a>
          ) : (
            <span className="micro">
              {shown.length} of {rows.length} on page
            </span>
          )}
        </div>
        {!short && (
          <div className="trace-tools">
            <input
              type="search"
              placeholder="Search ID, model or HTTP status"
              aria-label="Search requests on this page"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filter by provider"
              value={provider}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All providers</option>
              {choices.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select
              aria-label="Filter requests"
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              <option value="All">All results</option>
              <option>Success</option>
              <option>Failed</option>
            </select>
          </div>
        )}
        {shown.length ? (
          <div className="log">
            <div className="logrow micro">
              <span>Time</span>
              <span>Request</span>
              <span>Provider</span>
              <span>Tokens</span>
              <span>Latency</span>
              <span>Status</span>
            </div>
            {shown.map((r) => (
              <details key={r.id}>
                <summary className="logrow">
                  <span>{clock(r.created)}</span>
                  <span>{r.id.slice(0, 11)}</span>
                  <span className="log-provider">{r.selected || "—"}</span>
                  <span>{r.usage?.total_tokens ?? "—"}</span>
                  <span>{r.ms} ms</span>
                  <span className={r.status === 200 ? "accent" : "orange"}>
                    {r.status}
                  </span>
                  <ChevronRight size={15} />
                </summary>
                <Inspect trace={r} />
                <RouteFilm trace={r} />
              </details>
            ))}
          </div>
        ) : (
          <p className="empty">
            {rows.length ? (
              <>
                No matching requests on this page.{" "}
                <button
                  type="button"
                  className="reset-filter"
                  onClick={() => {
                    set("All");
                    select("");
                    search("");
                  }}
                >
                  Clear filters
                </button>
              </>
            ) : (
              <>
                No requests yet.{" "}
                <a className="accent" href="#playground">
                  Open playground <ArrowRight size={15} />
                </a>
              </>
            )}
          </p>
        )}
      </section>
    </>
  );
}
function Requests({ data }: { data: State }) {
  const [offset, set] = useState(0),
    [rows, fill] = useState<Trace[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    if (!offset) return;
    let live = true;
    api<Trace[]>("/api/requests?offset=" + offset)
      .then((r) => {
        if (live) {
          fail("");
          fill(r);
        }
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [offset]);
  const page = offset ? rows : data.history;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {page ? (
        <>
          {!page.length && <Timeline />}
          {page.length > 0 && <History key={offset} rows={page} />}
        </>
      ) : (
        <p>Loading…</p>
      )}
      <div className="between">
        <button
          type="button"
          disabled={!offset}
          onClick={() => {
            fill(undefined);
            set(offset - 50);
          }}
        >
          Newer
        </button>
        Page {offset / 50 + 1}
        <button
          type="button"
          disabled={page?.length !== 50}
          onClick={() => {
            fill(undefined);
            set(offset + 50);
          }}
        >
          Older
        </button>
      </div>
    </>
  );
}
function RouteMap({
  data,
  night,
  still,
}: {
  data: State;
  night: boolean;
  still: boolean;
}) {
  const { visible, switcher } = useRoutes(data);
  return (
    <>
      {switcher}
      <Atlas
        key={visible.providers.map((p) => p.name).join("|")}
        data={visible}
        night={night}
        large
        still={still}
      />
    </>
  );
}
function Analytics({ data }: { data: State }) {
  const { visible, switcher } = useRoutes(data);
  return (
    <>
      {switcher}
      <a className="day-link" href="#planner">
        <CalendarClock size={17} /> Day planner · Daily caps and reserves{" "}
        <ArrowRight size={16} />
      </a>
      <Cableway
        key={visible.providers.map((p) => p.name).join("|")}
        data={visible}
      />
      <div className="between quota-header">
        <h3>Capacity forecast</h3>
        <span className="micro">
          Local reset in {data.providers[0]?.reset}s
        </span>
      </div>
      <div className="limit-group">
        {data.providers.map((p) => (
          <Capacity p={p} max={data.policy.providers[p.name]} key={p.name} />
        ))}
      </div>
      <p className="prose-note">
        The smaller of the request and token balances sets the percentage.
        Forecasts start after three attempts within the current 60-second
        window.
      </p>
      {data.providers.some((p) => p.key_stats?.length) && (
        <section className="panel models key-activity">
          <h3>Key activity</h3>
          <p>
            This session · Keys are numbered in setup order. Tokens count only
            usage reported by the provider.
          </p>
          <div className="key-ledger">
            {data.providers.flatMap(
              (p) =>
                p.key_stats?.map((k) => (
                  <div key={p.name + ":" + k.slot}>
                    <strong>
                      {p.name} · Key {k.slot}
                    </strong>
                    <span
                      data-paused={k.cooldown > 0}
                      data-ok={k.last_status === 200}
                    >
                      {k.cooldown
                        ? "Paused " + k.cooldown + "s"
                        : k.last_status === null
                          ? k.attempts
                            ? "Pending"
                            : "Untested"
                          : k.last_status === 200
                            ? "Healthy"
                            : "Retry available"}
                    </span>
                    <span>
                      {k.attempts} {k.attempts === 1 ? "attempt" : "attempts"}
                    </span>
                    <span>{k.failures} failed</span>
                    <span>{k.tokens.toLocaleString()} tokens</span>
                    <span>{k.last_status ? "HTTP " + k.last_status : "—"}</span>
                  </div>
                )) ?? [],
            )}
          </div>
        </section>
      )}
      <section className="panel models">
        <h3>Model performance</h3>
        <p>This process · latency uses a 30% moving average.</p>
        <section
          className="tablewrap"
          aria-label="Model performance table"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to scroll wide tables on narrow displays.
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[
                  "Provider",
                  "Model",
                  "Attempts",
                  "Failures",
                  "Latency",
                  "State",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.providers.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.model}</td>
                  <td>{p.calls}</td>
                  <td>{p.failures}</td>
                  <td>{p.latency ? p.latency + " ms" : "—"}</td>
                  <td>{p.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </section>
    </>
  );
}
type View = { data: State; refresh: () => Promise<void> };
function Configure({ data, refresh, settings }: { settings: boolean } & View) {
  const [draft, set] = useState(data.policy),
    [note, tell] = useState("");
  function update(changes: Partial<Policy>) {
    set({ ...draft, ...changes });
    tell("Unsaved changes");
  }
  function budget(name: string, changes: Partial<Budget>) {
    update({
      providers: {
        ...draft.providers,
        [name]: { ...draft.providers[name], ...changes },
      },
    });
  }
  return (
    <form
      className={settings ? "panel policy" : "panel budgets"}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("/api/settings", draft, "PUT");
          await refresh();
          tell("Saved");
        } catch (err) {
          tell((err as Error).message);
        }
      }}
    >
      {settings ? (
        <>
          <div className="policy-copy">
            <h3>Selection policy</h3>
            <p>
              Set how the gateway ranks eligible routes. A pinned model alias
              can only use that provider.
            </p>
            <div className="cols">
              <label>
                Priority
                <select
                  value={draft.priority}
                  onChange={(e) => update({ priority: e.target.value })}
                >
                  {["Balanced", "Capacity", "Latency"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label hidden={offline}>
                Maximum attempts
                <input
                  type="number"
                  required
                  min="1"
                  max="3"
                  value={draft.attempts || ""}
                  onChange={(e) => update({ attempts: +e.target.value })}
                />
              </label>
            </div>
          </div>
          <Weights priority={draft.priority} />
        </>
      ) : (
        <>
          <div className="between">
            <h3>Provider budgets</h3>
            <a href="#developer">
              Connect a provider <ArrowUpRight size={15} />
            </a>
          </div>
          <p>
            Local ceilings per 60 seconds. Changes keep current usage.{" "}
            {data.mode === "demo"
              ? "All three adapters are simulated."
              : "Upstream limits may differ."}
          </p>
          <div className="budget-grid">
            {data.providers.map((p, i) => {
              const b = draft.providers[p.name];
              return (
                <div
                  className={
                    "forecast provider-card" + (b.enabled ? "" : " disabled")
                  }
                  key={p.name}
                >
                  <Beacon index={i} on={b.enabled} />
                  <div className="between">
                    <h3>{p.name}</h3>
                    <label className="toggle">
                      <input
                        type="checkbox"
                        checked={b.enabled}
                        onChange={(e) =>
                          budget(p.name, { enabled: e.target.checked })
                        }
                        aria-label={"Enable " + p.name}
                      />
                      {b.enabled ? "Enabled" : "Disabled"}
                    </label>
                  </div>
                  <p>
                    {p.model} · {p.upstream}
                  </p>
                  <div className="provider-use">
                    <b>{Math.round(p.headroom * 100)}%</b> quota left
                    <div className="rail">
                      <i style={{ width: p.headroom * 100 + "%" }} />
                    </div>
                    <small>
                      {b.enabled !== data.policy.providers[p.name].enabled
                        ? "Change pending"
                        : p.reason}{" "}
                      {p.cooldown ? p.cooldown + "s" : ""}
                    </small>
                  </div>
                  <div className="cols">
                    <label>
                      Requests / minute
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        required
                        value={b.rpm || ""}
                        onChange={(e) =>
                          budget(p.name, { rpm: +e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Tokens / minute
                      <input
                        type="number"
                        min="1"
                        max="10000000"
                        required
                        value={b.tpm || ""}
                        onChange={(e) =>
                          budget(p.name, { tpm: +e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      <div className="actions">
        <button type="submit" className="btn primary">
          Save changes
        </button>
        <span role="status">{note}</span>
      </div>
    </form>
  );
}
function Playground({ data, refresh }: View) {
  const [text, write] = useState(""),
    [model, select] = useState("pilot-text"),
    [max, limit] = useState(128),
    [busy, wait] = useState(false),
    [reply, answer] = useState(""),
    [id, show] = useState("");
  const [slot, pin] = useState<number>();
  const keys = data.providers.find(
    (p) => p.name.toLowerCase() === model,
  )?.key_stats;
  const chooseModel = (alias: string) => {
    select(alias);
    pin(undefined);
  };
  const [workload, setWorkload] = useState("routine");
  const [checking, setChecking] = useState(false);
  const [check, predict] = useState<{
    selected: string | null;
    key_slot?: number | null;
    candidates: Lane[];
    rule: DayPlan["rule"];
  } | null>(null);
  const [failure, report] = useState("");
  const clearCheck = () => {
    predict(null);
    report("");
  };
  async function preflight() {
    setChecking(true);
    clearCheck();
    try {
      predict(
        await api<NonNullable<typeof check>>("/api/route-preview", {
          model,
          messages: [{ role: "user", content: text }],
          max_tokens: max,
          key_slot: slot,
          workload,
        }),
      );
    } catch (e) {
      report((e as Error).message);
    } finally {
      setChecking(false);
    }
  }
  const trace = data.history.find((t) => t.id === id);
  return (
    <div className="workbench">
      <Scenery />
      <form
        className="panel"
        onChange={clearCheck}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || checking) return;
          clearCheck();
          wait(true);
          answer("");
          show("");
          try {
            const r = await send(text, model, max, data.mode, workload, slot);
            answer(r.choices[0].message.content);
            show(r.id);
          } catch (err) {
            answer((err as Error).message);
            if (err instanceof ApiError) show(err.rid);
            else if (offline) show((err as ApiError).rid);
          } finally {
            await refresh();
            wait(false);
          }
        }}
      >
        <div className="between">
          <h3>New request</h3>
          <span className="micro">
            {data.mode === "demo" ? "Simulation" : "Live · billable"}
          </span>
        </div>
        <p className="url-path">
          <b>POST</b> /v1/chat/completions
        </p>
        <div className="cols">
          <label>
            Model alias
            <select
              disabled={checking}
              value={model}
              onChange={(e) => chooseModel(e.target.value)}
            >
              {[
                "pilot-text",
                ...data.providers.map((p) => p.name.toLowerCase()),
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Max tokens
            <input
              type="number"
              disabled={checking}
              value={max || ""}
              min="1"
              max="4096"
              required
              onChange={(e) => limit(+e.target.value)}
            />
          </label>
        </div>
        {keys && keys.length > 1 && (
          <label>
            Provider key
            <select
              disabled={checking || busy}
              value={slot ?? ""}
              onChange={(e) => pin(Number(e.target.value) || undefined)}
            >
              <option value="">Auto · rotate ready keys</option>
              {keys.map((k) => (
                <option key={k.slot} value={k.slot}>
                  Key {k.slot}
                  {k.cooldown ? " · paused " + k.cooldown + "s" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="routing-tip">
          {model === "pilot-text"
            ? data.providers.some((p) => (p.key_stats?.length ?? 0) > 1)
              ? "Auto rotates ready keys. Choose a model alias to select a specific key."
              : "Automatic routing picks an available provider."
            : slot
              ? "Only Key " + slot + " on " + model + " will be used. No retry."
              : "Pinned to " + model + ". Other providers will not be used."}
        </p>
        <div className="day-work">
          <label>
            Workload
            <select
              value={workload}
              disabled={checking}
              onChange={(e) => setWorkload(e.target.value)}
            >
              <option value="routine">Routine</option>
              <option value="important">Important · can use reserve</option>
            </select>
          </label>
          <a href="#planner">Day planner ↗</a>
        </div>
        <label>
          User message
          <textarea
            rows={5}
            placeholder="Write a message…"
            maxLength={16000}
            required
            disabled={checking}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="day-check"
          disabled={
            !text.trim() ||
            max < 1 ||
            max > 4096 ||
            !Number.isInteger(max) ||
            checking ||
            busy
          }
          onClick={preflight}
        >
          {checking ? "Checking…" : "Preview route"} <ArrowRight size={16} />
        </button>
        <div role="status">
          {failure}
          {check && (
            <section className="day-result">
              <b>
                {check.selected
                  ? "Would use " +
                    check.selected +
                    (check.key_slot ? " · Key " + check.key_slot : "")
                  : "No eligible route"}{" "}
                · {rules[check.rule][0]}
              </b>
              {check.candidates.map((c) => (
                <div key={c.name}>
                  {c.name} · {c.reason}
                  {c.day_left != null && " · " + c.day_left + " left"}
                </div>
              ))}
              <small>Snapshot only. No provider call or reservation.</small>
            </section>
          )}
        </div>
        <div className="between playfoot">
          <button
            type="button"
            disabled={busy || checking}
            onClick={() => {
              clearCheck();
              write(
                text || reply
                  ? ""
                  : "Explain quota-aware routing in one sentence.",
              );
              show("");
              answer("");
            }}
          >
            {text || reply ? "Clear" : "Use example"}
          </button>
          <button
            type="submit"
            disabled={busy || checking}
            className="btn primary"
          >
            <Send size={16} />
            {busy
              ? "Routing…"
              : data.mode === "demo"
                ? "Send request"
                : "Send live request"}
          </button>
        </div>
      </form>
      <div className={"panel reply-panel" + (reply ? " arrived" : "")}>
        {!reply && (
          <Airship
            data={data}
            model={model}
            pick={(v) => {
              clearCheck();
              chooseModel(v);
            }}
            important={workload === "important"}
            max={max}
            bytes={new TextEncoder().encode(text).length}
            busy={busy || checking}
          />
        )}
        {reply && (
          <>
            <div className="between">
              <h3>Response</h3>
              <span className="micro">
                {trace?.selected ?? "Gateway"}
                {trace?.key_slot ? " · Key " + trace.key_slot : ""}
              </span>
            </div>

            {trace && <Delivery trace={trace} />}
            <p className="reply" aria-live="polite">
              {busy
                ? "Waiting for provider…"
                : reply ||
                  "Send a request to see the response and route selection."}
            </p>
            <div className="reply-tools">
              <button
                type="button"
                onClick={() => {
                  answer("");
                  show("");
                  write("");
                }}
              >
                New message
              </button>
              {trace && <RouteFilm trace={trace} />}
            </div>
            {trace && (
              <>
                <h4>Routing decision</h4>
                <Inspect trace={trace} />
              </>
            )}
          </>
        )}
        <div className="sr-only" role="status">
          {busy ? "Sending request" : reply ? "Response ready" : ""}
        </div>
      </div>
    </div>
  );
}
function Keys({ data, refresh }: View) {
  const [key, reveal] = useState(""),
    [note, tell] = useState("");
  async function change(id?: string) {
    try {
      tell("");
      reveal("");
      if (id) await api("/api/keys/" + id, undefined, "DELETE");
      else reveal((await api<{ key: string }>("/api/keys", {})).key);
      await refresh();
    } catch (err) {
      tell((err as Error).message);
    }
  }
  return (
    <section className="panel">
      <div className="between">
        <h3>Gateway keys</h3>
        <button type="button" className="btn primary" onClick={() => change()}>
          Create key
        </button>
      </div>
      <AccessCard />
      <p>
        Set QP_ADMIN to require authentication in demo mode. Copy a new key when
        it appears. It is shown only once.
      </p>
      {!data.keys.length && !key && (
        <p className="empty-key">No gateway keys yet.</p>
      )}
      {note && <p role="alert">{note}</p>}
      {key && (
        <>
          <CopyCode value={key} />
          <button type="button" onClick={() => reveal("")}>
            Hide key
          </button>
        </>
      )}
      {data.keys.map((k) => (
        <div className="forecast between" key={k.id}>
          <code>{k.id}…</code>
          <span>{new Date(k.created * 1000).toLocaleDateString()}</span>
          <button
            type="button"
            className="orange"
            onClick={() => {
              if (confirm("Revoke this gateway key?")) change(k.id);
            }}
          >
            <Trash2 size={15} /> Revoke
          </button>
        </div>
      ))}
    </section>
  );
}
function Docs() {
  return (
    <div className="handbook">
      <div className="bookmarks">
        <div className="cover">
          <Scenery />
          <strong>
            Flight <em>manual</em>
          </strong>
          <span>QuotaPilot · Vol. 01</span>
        </div>
        <span className="micro">In this guide</span>
        {[
          "Start in demo mode",
          "Choose a model",
          "Read the trace",
          "Live setup",
          "Cockpit controls",
        ].map((name, i) => (
          <button
            type="button"
            key={name}
            onClick={() =>
              document
                .querySelectorAll(".docs h3")
                [i]?.scrollIntoView({ block: "start" })
            }
          >
            <span>0{i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <article className="panel docs">
        <div className="between">
          <h3>Start in demo mode</h3>
          <button
            type="button"
            onClick={() =>
              document.getElementById("provider-setup")?.scrollIntoView()
            }
          >
            Live setup <ArrowRight size={15} />
          </button>
        </div>
        <p>
          From the extracted project root, use Python 3.12 and Node 24. Create
          and activate a virtual environment, then run these commands.
        </p>
        <pre>
          {
            "python -m pip install -r requirements.txt\nnpm --prefix frontend ci\nnpm --prefix frontend run build\npython -m uvicorn backend.main:create_app --factory"
          }
        </pre>
        <a className="dev-external" href="#developer">
          Generate client code <ArrowRight size={15} />
        </a>
        <CopyCode />
        <h3>Choose a model</h3>
        <p>
          GET /v1/models lists aliases. The pilot-text pool uses all approved
          providers. A lowercase provider name pins a request to one route. Use
          text messages with system, user or assistant roles and 1–4096
          max_tokens. Streaming, tools and images are unsupported.
        </p>
        <h3>Keep capacity for later</h3>
        <p>
          Use the <a href="#planner">Day planner</a> to label routes and set
          daily caps. Choose Block paid to allow only free and local routes. Try
          Preview route in
          <a href="#playground"> Playground</a> to see which provider could
          serve a request. Important work can use the reserve. In a locked
          gateway only the operator can mark work important.
        </p>
        <h3>Read the trace</h3>
        <p>
          Look up the response ID in Request history. Scores rank eligible
          providers using capacity, forecast, speed and reliability. A 429
          indicates a capacity block. Respect Retry-After. A 503 can mean no
          eligible provider, and a 502 indicates upstream failure.
        </p>
        <h3 id="provider-setup">Connect a live provider</h3>
        <p>
          Open <a href="#developer">Developer</a> and choose Connect providers.
          Select the services you trust with the same messages and run the
          generated command. Use the terminal for keys. Only approve
          interchangeable text models. Live requests may incur charges. Pin a
          route to restrict its destination.
        </p>
        <h3>Cockpit controls</h3>
        <p>
          Open Overview to check remaining quotas and inspect recent requests.
          Choose a provider or drag the plane onto its name. The valley and
          route map use illustrative positions. Fly route follows the selected
          record in 3D. In History, choose a point on the ridge and press Fly
          this request. Flight recorder replays up to 50 recent requests without
          sending traffic. The bars compare response times within that set.
          Quota labels show current balances. Choose Traffic report to collapse
          the valley. Press Ctrl or Cmd + K to jump between tools. The
          simulation lab runs entirely in your browser. See the included API
          guide for limits and deployment details.
        </p>
      </article>
    </div>
  );
}
function Brand() {
  return (
    <a
      className="brand-qp"
      title="Back to homepage"
      href="#home"
      aria-label="QuotaPilot — Back to site"
    >
      <svg width="36" height="33" viewBox="0 0 60 44" aria-hidden="true">
        <path d="M1 14 59 2 19 25Z" fill="#fff9e9" />
        <path d="M19 25 59 2 23 39Z" fill="#d7b29c" />
        <path d="M13 29 59 2 32 42Z" fill="#fff2ce" />
        <path d="m20 30 9-5-4 7Z" fill="#cc4824" />
      </svg>
      QuotaPilot
    </a>
  );
}
function FlightHelp({ demo }: { demo: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="how"
        aria-label="Console guide"
        title="Console guide"
        onClick={() => sheet.current?.showModal()}
      >
        <CircleHelp size={18} />
      </button>
      <dialog ref={sheet} className="how-sheet" aria-label="Console guide">
        <div className="between">
          <h2>Using QuotaPilot</h2>
          <button
            type="button"
            aria-label="Close guide"
            onClick={() => sheet.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <ol>
          <li>
            <strong>{demo ? "Try the gateway" : "Send a request"}</strong>
            {demo
              ? "Run demo traffic sends twelve simulated requests. Use Playground to send one at a time."
              : "Use Playground to try a model. Live requests can incur charges."}
          </li>
          <li>
            <strong>Check capacity</strong>Quota remaining shows the smaller of
            the request and token balances for each provider. Click a provider
            for the exact counts. On Quotas, switch between requests and tokens
            and choose a cable car to see its forecast.
          </li>
          <li>
            <strong>Track requests</strong>Select the radar to see traffic, or
            click a moving plane for its attempts. The gauges show remaining
            quota. Short flights are slowed for readability.
          </li>
          <li>
            <strong>Follow a route</strong>Drag the plane to a provider, or
            focus it and press an arrow key followed by Enter. Replay recent
            requests in Flight recorder. Choose Fly route to follow one through
            the valley. Select a time on the strip and press Enter for the
            decision. Beacon positions are illustrative.
          </li>
          <li>
            <strong>Explore the charts</strong>Use the left and right arrows to
            select a request. Press Enter to see the decision. In Simulation
            lab, press Play comparison to see all three strategies on the same
            clock. Ctrl or Cmd + K opens search. Escape closes a dialog or
            returns to Overview.
          </li>
        </ol>
        <button
          className="btn primary"
          type="button"
          onClick={() => sheet.current?.close()}
        >
          Got it
        </button>
      </dialog>
    </>
  );
}
function Navigation({
  page,
  close,
  night,
}: {
  page: string;
  close?: () => void;
  night: boolean;
}) {
  const [hover, point] = useState(page);
  const current = nav.find(([slug]) => slug === hover) ?? nav[0];
  return (
    <>
      <Destination
        slot={nav.indexOf(current)}
        slug={current[0]}
        label={current[1]}
        night={night}
      />
      <nav className="flight-tabs" aria-label="Workspace">
        {["Monitor", "Develop", "Manage"].map((group, i) => (
          <div key={group}>
            <div className="group-title">{group}</div>
            {nav
              .filter(
                ([slug], n) =>
                  (n < 4 || slug === "planner"
                    ? 0
                    : n < 6 || slug === "developer"
                      ? 1
                      : 2) === i &&
                  (!offline || slug !== "keys"),
              )
              .map(([slug, title, Icon]) => (
                <a
                  key={slug}
                  href={"#" + slug}
                  aria-label={title}
                  title={title}
                  onPointerEnter={() => point(slug)}
                  onFocus={() => point(slug)}
                  onClick={close}
                  aria-current={page === slug ? "page" : undefined}
                >
                  <Icon size={17} />
                  <span>{title}</span>
                </a>
              ))}
          </div>
        ))}
      </nav>
    </>
  );
}
function Command({
  mode,
  theme,
  motion,
}: {
  mode: boolean;
  theme: () => void;
  motion: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, set] = useState("");
  const [cursor, choose] = useState(0);
  const choices: { title: string; Icon: typeof Moon; fn: () => void }[] = nav
    .filter(([slug]) => slug !== "keys" || !offline)
    .map(([slug, title, Icon]) => ({
      title,
      Icon,
      fn: () => {
        location.hash = slug;
      },
    }));
  choices.push(
    {
      title: mode ? "Use light mode" : "Use dark mode",
      Icon: mode ? Sun : Moon,
      fn: theme,
    },
    { title: "Toggle motion", Icon: Play, fn: motion },
    {
      title: "Back to homepage",
      Icon: LogOut,
      fn: () => {
        location.hash = "home";
      },
    },
  );
  const results = choices.filter((c) =>
    (
      c.title +
      (c.title === "Overview"
        ? " cockpit dashboard"
        : c.title === "Developer"
          ? " quickstart connect python node curl powershell client code"
          : "")
    )
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function open() {
    set("");
    choose(0);
    ref.current?.showModal();
    ref.current?.querySelector("input")?.focus();
  }
  function jump(i: number) {
    const item = results[i];
    if (item) {
      ref.current?.close();
      item.fn();
    }
  }
  useEffect(() => {
    function hot(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (
          document.querySelector(
            ".scenic[open], .inspection[open], .mobile-menu[open], .how-sheet[open], .arriving",
          )
        )
          return;
        e.preventDefault();
        if (ref.current?.open) ref.current.close();
        else open();
      }
    }
    window.addEventListener("keydown", hot);
    return () => window.removeEventListener("keydown", hot);
  }, []);
  return (
    <>
      <button
        className="find-qp"
        type="button"
        onClick={open}
        aria-label="Open command palette"
        title="Search tools (Ctrl / Cmd + K)"
      >
        <Search size={18} />
        <span>Search tools</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog ref={ref} aria-label="Command palette" className="commands">
        <div className="between">
          <Search size={19} />
          <input
            aria-label="Find a command"
            value={query}
            onChange={(e) => {
              set(e.target.value);
              choose(0);
            }}
            placeholder="Find a page or action"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                jump(cursor);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const next =
                  (cursor + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                  (results.length || 1);
                choose(next);
                ref.current
                  ?.querySelectorAll(".cmd")
                  [next]?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close search"
          >
            <X size={18} />
          </button>
        </div>
        <div>
          {results.map(({ title, Icon }, i) => (
            <button
              key={title}
              type="button"
              className={"cmd" + (cursor === i ? " mark" : "")}
              onClick={() => jump(i)}
            >
              <Icon size={16} />
              {title}
            </button>
          ))}
          {!results.length && <p>No commands found.</p>}
        </div>
      </dialog>
    </>
  );
}
function preference(key: string) {
  try {
    return localStorage.getItem("qp-" + key) === "1";
  } catch {
    return false;
  }
}
function remember(key: string, value: boolean) {
  try {
    localStorage.setItem("qp-" + key, value ? "1" : "0");
  } catch {
    /* Private browsing can disable storage. */
  }
}
export function Console({ page }: { page: string }) {
  const [data, load] = useState<State>(),
    [error, fail] = useState(""),
    [locked, lock] = useState(false),
    [busy, wait] = useState(false);
  const sequence = useRef(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const [small, narrow] = useState(() => preference("folded"));
  const [count, range] = useState(50);
  const [sent, progress] = useState(0);
  useEffect(() => {
    if (page) menu.current?.close();
    const content = document.getElementById("workspace-start");
    if (content && !content.closest("[inert]"))
      content.focus({ preventScroll: true });
  }, [page]);
  const [night, setNight] = useState(() => preference("dark"));
  const [still, pause] = useState(
    () =>
      preference("pause") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  function theme() {
    remember("dark", !night);
    setNight(!night);
  }
  function motion() {
    remember("pause", !still);
    pause(!still);
  }

  const refresh = useCallback(async () => {
    const seq = ++sequence.current;
    try {
      const s = await api<State>("/api/state");
      if (sequence.current === seq) {
        load(s);
        lock(false);
        fail("");
      }
    } catch (err) {
      if (sequence.current !== seq) return;
      if (err instanceof ApiError && err.code === 401) {
        lock(true);
        load(undefined);
      }
      fail((err as Error).message);
    }
  }, []);
  useEffect(() => {
    if (locked || page === "docs" || page === "simulator") return;
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [locked, refresh, page]);
  const item = nav.find((n) => n[0] === page) ?? nav[0];
  const demo = data?.mode === "demo";
  async function batch() {
    if (!demo || busy) return;
    progress(0);
    wait(true);
    try {
      for (let i = 0; i < 12; i++) {
        if (offline && i === 2) {
          await preview("/preview/divert", {
            model: "pilot-text",
            messages: [{ content: "Demo routing sample" }],
            max_tokens: 128,
          });
        } else await send("Demo routing sample " + i);
        progress(i + 1);
        await refresh();
      }
    } catch (err) {
      fail((err as Error).message);
    } finally {
      wait(false);
    }
  }
  const overview = page === "console";
  const action = demo ? (
    <button
      className="btn primary run"
      disabled={busy}
      type="button"
      onClick={batch}
    >
      <Play fill="currentColor" size={13} />
      {busy ? "Routing " + sent + " / 12" : "Run demo traffic"}
    </button>
  ) : (
    <a href="#playground" className="btn primary">
      <Terminal size={16} />
      Playground
    </a>
  );
  const rangeControl = (
    <label className="duration">
      <ClockIcon size={15} />
      <select
        aria-label="Overview request range"
        value={count}
        onChange={(e) => range(+e.target.value)}
      >
        {[12, 25, 50].map((n) => (
          <option key={n} value={n}>
            Last {n} requests
          </option>
        ))}
      </select>
      <ChevronDown size={14} />
    </label>
  );

  const status =
    page === "docs"
      ? "Documentation"
      : page === "simulator"
        ? "Isolated simulation"
        : locked
          ? "Locked"
          : error
            ? "Check gateway"
            : offline
              ? "Offline demo"
              : !data
                ? "Connecting"
                : demo
                  ? "Demo mode"
                  : "Live · billable";
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        page !== "console" &&
        !document.querySelector("dialog[open]") &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      )
        location.hash = "console";
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [page]);
  return (
    <main
      className={
        "console directory ops alpine" +
        " airmail-console" +
        (night ? " night" : "") +
        (still ? " parked" : "") +
        (small ? " compact" : "")
      }
    >
      <button
        type="button"
        className="skip-work"
        onClick={() => document.getElementById("workspace-start")?.focus()}
      >
        Skip to workspace
      </button>
      <dialog
        className="mobile-menu"
        ref={menu}
        onClose={() => setMenuOpen(false)}
        aria-label="Navigation"
      >
        <div className="between">
          <Brand />
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => menu.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        {menuOpen && (
          <Navigation
            key={page}
            night={night}
            page={page}
            close={() => menu.current?.close()}
          />
        )}
        {data?.desktop && (
          <a className="exit-site" href="#setup">
            Desktop setup
          </a>
        )}
        <a href="#home" className="exit-site">
          <LogOut size={16} /> Back to homepage
        </a>
      </dialog>
      <div className="workspace">
        <div className="topline between">
          <Brand />
          <nav className="main-links" aria-label="Main">
            {[
              ["console", "Overview"],
              ["analytics", "Quotas"],
              ["requests", "History"],
              ["playground", "Playground"],
              ["developer", "Developer"],
              ...(data?.desktop ? [["setup", "Setup"]] : []),
            ].map(([slug, name]) => (
              <a
                href={"#" + slug}
                key={slug}
                aria-current={page === slug ? "page" : undefined}
              >
                {name}
              </a>
            ))}
            <button
              type="button"
              aria-label="All tools — Open navigation"
              className="open-menu"
              aria-haspopup="dialog"
              onClick={() => {
                setMenuOpen(true);
                menu.current?.showModal();
              }}
            >
              <Menu className="hamburger" size={21} />
              <span>All tools</span>
              <ChevronDown size={15} />
            </button>
          </nav>
          <div className="cockpit-tools">
            <span
              title={offline ? "Simulated traffic. Reload to reset." : status}
              className={
                "mode-status" +
                (error || locked || (!demo && data) ? " warn" : "")
              }
            >
              <i />
              {status}
            </span>
            <Command mode={night} theme={theme} motion={motion} />
            <FlightHelp demo={demo} />
            <button
              type="button"
              aria-label={still ? "Resume motion" : "Pause motion"}
              title={still ? "Resume motion" : "Pause motion"}
              onClick={motion}
            >
              {still ? <Play size={16} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              aria-label={night ? "Use light mode" : "Use dark mode"}
              title={night ? "Use light mode" : "Use dark mode"}
              onClick={theme}
            >
              {night ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {credential && (
              <button
                className="desk-lock"
                type="button"
                onClick={() => {
                  credential = "";
                  if (data?.desktop) history.replaceState(null, "", "#setup");
                  location.reload();
                }}
              >
                Lock
              </button>
            )}
          </div>
        </div>
        <Light.Provider value={{ night, still }}>
          <div
            key={page}
            id="workspace-start"
            tabIndex={-1}
            data-page={page}
            className="view"
          >
            {(!overview || !data) && (
              <Chapter
                night={night}
                index={
                  page === "setup" ? 10 : nav.findIndex(([id]) => id === page)
                }
              >
                <PageIntro
                  page={page}
                  title={
                    page === "setup"
                      ? "Get connected"
                      : overview
                        ? "Flight deck"
                        : item[1]
                  }
                />
                {data && ["map", "analytics", "requests"].includes(page) && (
                  <div className="page-actions">{action}</div>
                )}
              </Chapter>
            )}
            {page === "docs" ? (
              <Docs />
            ) : page === "simulator" ? (
              <Lab race />
            ) : locked &&
              (page === "setup" ||
                sessionStorage.getItem("qp-tray") === "1") ? (
              <p className="desk-locked">
                This tab is locked. Choose Open cockpit from the paper plane
                icon in your system tray or menu bar.
              </p>
            ) : locked ? (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  credential = String(
                    new FormData(e.currentTarget).get("token"),
                  );
                  refresh();
                }}
              >
                <label>
                  Admin token
                  <input
                    type="password"
                    autoComplete="off"
                    name="token"
                    required
                  />
                </label>
                <p>{error}</p>
                <button type="submit" className="btn primary">
                  Unlock console
                </button>
              </form>
            ) : (
              <>
                {error && (
                  <p className="orange gateway-alert" role="alert">
                    {error}{" "}
                    <button type="button" onClick={refresh}>
                      Retry
                    </button>
                  </p>
                )}
                {!data ? (
                  !error && <p role="status">Connecting to gateway…</p>
                ) : page === "console" ? (
                  <Deck
                    refresh={refresh}
                    still={still}
                    busy={busy}
                    data={data}
                    count={count}
                    action={action}
                    rangeControl={rangeControl}
                    small={small}
                    resize={() => {
                      narrow(!small);
                      requestAnimationFrame(() => {
                        window.scrollTo(0, 0);
                        document
                          .getElementById("workspace-start")
                          ?.focus({ preventScroll: true });
                      });
                      remember("folded", !small);
                    }}
                    night={night}
                  />
                ) : page === "map" ? (
                  <>
                    <RouteMap data={data} night={night} still={still} />
                    <History short rows={data.history.slice(0, 9)} />
                  </>
                ) : page === "setup" ? (
                  <Desk data={data} refresh={refresh} />
                ) : page === "planner" ? (
                  <Planner data={data} refresh={refresh} />
                ) : page === "analytics" ? (
                  <Analytics data={data} />
                ) : page === "requests" ? (
                  <Requests data={data} />
                ) : page === "playground" ? (
                  <Playground data={data} refresh={refresh} />
                ) : page === "developer" ? (
                  <Developer data={data} refresh={refresh} />
                ) : page === "keys" ? (
                  <Keys data={data} refresh={refresh} />
                ) : (
                  <Configure
                    settings={page === "settings"}
                    data={data}
                    refresh={refresh}
                  />
                )}
              </>
            )}
          </div>
        </Light.Provider>
      </div>
    </main>
  );
}
