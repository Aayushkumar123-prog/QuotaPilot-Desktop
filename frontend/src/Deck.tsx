import { useState, useRef, useId } from "react";
import {
  Activity,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Layers3,
  X,
  SlidersHorizontal,
  Send,
  LineChart,
  ChevronRight,
} from "lucide-react";
import { Airfield } from "./Airfield";
import { QuickLinks } from "./Panorama";
import { Inspect, type State, type Trace } from "./Console";

type Lane = State["providers"][number];
const fmt = (n: number) => n.toLocaleString("en-US");
const time = (t: number) => new Date(t * 1000).toLocaleTimeString("en-GB");
const pct = (p: Lane) => Math.round(p.headroom * 100);
export function ProviderMark({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      className="provider-icon"
    >
      {name === "Groq" ? (
        <g fill="none" stroke="#f15a2c" strokeWidth="2.35">
          <circle cx="11" cy="10" r="6.8" />
          <path d="M17.8 10v4.5a6.7 6.7 0 0 1-11 5" />
        </g>
      ) : name === "Gemini" ? (
        <path
          fill="#5484ef"
          d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0"
        />
      ) : name === "Cerebras" ? (
        <g fill="none" stroke="var(--teal)" strokeWidth="2">
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <path d="M7 1v5m5-5v5m5-5v5M7 18v5m5-5v5m5-5v5M1 7h5m-5 5h5m-5 5h5M18 7h5m-5 5h5m-5 5h5M9 9h6v6H9z" />
        </g>
      ) : (
        <circle cx="12" cy="12" r="8" fill="currentColor" />
      )}
    </svg>
  );
}
function path(values: number[], w: number, h: number, max: number) {
  const pts = values.map((v, i) => [
    values.length === 1 ? w / 2 : (i * w) / (values.length - 1),
    h - (h * v) / Math.max(max, 1),
  ]);
  const d = pts
    .map(([x, y], i) => {
      if (!i) return "M" + x + " " + y;
      const [px, py] = pts[i - 1],
        dx = (x - px) * 0.36;
      return (
        "C" +
        (px + dx) +
        " " +
        py +
        " " +
        (x - dx) +
        " " +
        y +
        " " +
        x +
        " " +
        y
      );
    })
    .join(" ");
  return { pts, d };
}
function Spark({ values }: { values: number[] }) {
  const id = useId();
  if (values.length < 2) return null;
  const lo = Math.min(...values),
    { d } = path(
      values.map((v) => v - lo),
      100,
      27,
      Math.max(...values) - lo,
    );
  return (
    <svg
      aria-hidden="true"
      viewBox="-1 -3 102 38"
      className="trend"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".22" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + "L100 36H0Z"} fill={"url(#" + id + ")"} />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function RequestBars({
  rows,
  status = false,
}: {
  rows: Trace[];
  status?: boolean;
}) {
  if (rows.length < 2) return null;
  const bins = Array<number>(18).fill(0);
  const span = Math.max(0.01, rows[rows.length - 1].created - rows[0].created);
  for (const r of rows) {
    const bucket = Math.floor((18 * (r.created - rows[0].created)) / span);
    bins[Math.max(0, Math.min(17, bucket))]++;
  }
  const counts = status
    ? rows.slice(-18).map((r) => (r.status === 200 ? 1 : -1))
    : bins;
  const peak = Math.max(1, ...counts);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 108 32"
      className="trend"
      preserveAspectRatio="none"
    >
      {counts.map((v, i) => {
        const height = status ? 22 : Math.max(2, Math.round((29 * v) / peak));
        return (
          <rect
            key={i + ":" + v}
            x={108 - 6 * (counts.length - i)}
            width="4"
            rx="1.45"
            y={30 - height}
            height={height}
            opacity={v === 0 ? 0.18 : 0.9}
            fill={v < 0 ? "var(--brand)" : "currentColor"}
          />
        );
      })}
    </svg>
  );
}
function Stats({ rows }: { rows: Trace[] }) {
  const n = rows.length,
    tokens = rows.map((r) => r.usage?.total_tokens || 0),
    times = rows.map((r) => r.ms);
  const sum = (items: number[]) => items.reduce((v, b) => v + b, 0);
  const rate = (a: Trace[]) =>
    (100 * a.filter((r) => r.status === 200).length) / a.length;
  const stats = [
    {
      label: "Requests",
      value: fmt(n),
      Icon: Activity,
      series: [],
    },
    {
      label: "Success rate",
      value: n ? Number(rate(rows).toFixed(1)) : "—",
      unit: n ? "%" : "",
      Icon: CheckCircle2,
      series: [],
    },
    {
      label: "Avg. latency",
      value: n ? fmt(Math.round(sum(times) / n)) : "—",
      unit: n ? "ms" : "",
      Icon: Clock3,
      series: times,
    },
    {
      label: "Tokens used",
      value: fmt(sum(tokens)),
      Icon: Layers3,
      series: tokens,
    },
  ];
  return (
    <div className="stat-band">
      {stats.map(({ label, value, unit, Icon, series }, i) => (
        <a
          className="stat"
          key={label}
          href={i < 2 ? "#requests" : "#analytics"}
        >
          <span>
            <Icon size={16} />
            {label}
          </span>
          <div>
            <strong>
              {value}
              <small>{unit}</small>
            </strong>
            {i < 2 ? (
              <RequestBars rows={rows} status={i === 1} />
            ) : (
              <Spark values={series.slice(-18)} />
            )}
          </div>
        </a>
      ))}
    </div>
  );
}
function Plot({
  rows,
  inspect,
}: {
  rows: Trace[];
  inspect: (t: Trace) => void;
}) {
  const [tokens, toggle] = useState(false),
    [point, focus] = useState<number>();
  const n = rows.length,
    values = rows.map((r) => (tokens ? (r.usage?.total_tokens ?? 0) : r.ms));
  const id = useId();
  const step = Math.max(
    1,
    Math.ceil(Math.max(1, ...values) / 4 / (tokens ? 10 : 25)) *
      (tokens ? 10 : 25),
  );
  const max = 4 * step;
  const { pts, d } = path(values, 720, 180, max);
  const j = Math.min(point ?? n - 1, n - 1),
    picked = rows[j];
  const unit = tokens ? " tokens" : " ms";
  const position = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  return (
    <section className="module graphbox">
      <div className="module-title">
        <h3>
          Request <em>activity</em>
        </h3>
        <div className="switcher">
          {["Latency", "Tokens"].map((v, i) => (
            <button
              key={v}
              type="button"
              aria-pressed={tokens === !!i}
              onClick={() => toggle(!!i)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {!n ? (
        <div className="zero-graph">
          <LineChart />
          <strong>Waiting for the first request</strong>
          <p>Send a request from the Playground to start tracking traffic.</p>
          <a href="#playground">
            Open Playground <ArrowRight size={14} />
          </a>
        </div>
      ) : (
        <>
          <div className="plot-meta">
            <span>
              <i />
              {tokens ? "Total tokens" : "Response time"}
            </span>
            <span>
              {n} request{n === 1 ? "" : "s"} ·{" "}
              {rows.some((r) => r.id.startsWith("sample-"))
                ? "sample data"
                : "oldest first"}
            </span>
          </div>
          <div className="plot-area" data-tokens={tokens}>
            {[0, 1, 2, 3, 4].map((k) => (
              <div key={k} className="gridline" style={{ top: k * 25 + "%" }}>
                <span>
                  {fmt((4 - k) * step)}
                  {tokens ? "" : " ms"}
                </span>
              </div>
            ))}
            <svg
              viewBox="0 0 720 180"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".26" />
                  <stop
                    offset="1"
                    stopColor="currentColor"
                    stopOpacity=".012"
                  />
                </linearGradient>
              </defs>
              {n > 1 && (
                <>
                  <path d={d + "L720 180H0Z"} fill={"url(#" + id + ")"} />
                  <path
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>
            {pts.map(([, y], i) => (
              <i
                key={rows[i].id}
                className={i === j ? "hot-point" : ""}
                style={{ left: position(i) + "%", top: y / 1.8 + "%" }}
              />
            ))}
            {Array.from({ length: Math.min(5, n) }, (_, k) =>
              Math.round((k * (n - 1)) / Math.max(1, Math.min(4, n - 1))),
            ).map((i) => (
              <span
                className="x-tick"
                style={{ left: position(i) + "%" }}
                key={i}
              >
                {time(rows[i].created)}
              </span>
            ))}
            {point !== undefined && (
              <div className="probe" style={{ left: position(j) + "%" }}>
                <div className={position(j) > 54 ? "flip" : ""}>
                  <b>
                    {picked.selected ?? "Unrouted"} · {fmt(values[j])}
                    {unit}
                  </b>
                  <span>
                    {time(picked.created)} · HTTP {picked.status}
                  </span>
                </div>
              </div>
            )}
            <input
              type="range"
              aria-label="Inspect activity. Press Enter for request details"
              aria-valuetext={
                (picked.selected ?? "Unrouted") + " " + values[j] + unit
              }
              min={0}
              max={n - 1}
              value={j}
              onChange={(e) => focus(+e.target.value)}
              onFocus={() => focus(j)}
              onBlur={() => focus(undefined)}
              onPointerLeave={() => focus(undefined)}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                focus(
                  Math.max(
                    0,
                    Math.min(
                      n - 1,
                      Math.round(
                        ((e.clientX - rect.left) / rect.width) * (n - 1),
                      ),
                    ),
                  ),
                );
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  inspect(picked);
                }
              }}
              onClick={(e) => {
                if (
                  e.nativeEvent instanceof PointerEvent &&
                  e.nativeEvent.pointerType === "touch"
                )
                  return;
                inspect(picked);
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}

function Quotas({ data, show }: { data: State; show: (name: string) => void }) {
  return (
    <section className="module quotas">
      <div className="module-title">
        <h3>
          Quota <em>remaining</em>
        </h3>
        <a href="#analytics" aria-label="Details — Open quota analytics">
          Details <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="quota-set">
        {data.providers.map((p) => (
          <button
            type="button"
            className="quota-item"
            key={p.name}
            onClick={() => show(p.name)}
          >
            <span>
              <ProviderMark name={p.name} />
              <b>{p.name}</b>
              <em>
                {p.eligible
                  ? fmt(p.requests) +
                    " / " +
                    fmt(data.policy.providers[p.name].rpm) +
                    " req"
                  : p.reason}
              </em>
              <strong>{pct(p)}%</strong>
            </span>
            <span className="meter">
              <i style={{ width: pct(p) + "%" }} />
            </span>
          </button>
        ))}
      </div>
      <div className="module-base">
        <span>
          <Clock3 size={14} />
          Local reset in {data.providers[0]?.reset ?? 0}s
        </span>
        <a href="#providers">
          Manage <SlidersHorizontal size={14} />
        </a>
      </div>
    </section>
  );
}
function Recent({
  rows,
  inspect,
}: {
  rows: Trace[];
  inspect: (t: Trace) => void;
}) {
  return (
    <section className="module recent">
      <div className="module-title">
        <h3>
          Recent <em>requests</em>
        </h3>
        <a href="#requests">
          View all <ArrowRight size={14} />
        </a>
      </div>
      {rows.length ? (
        <>
          <div className="req headrow">
            <span>Time</span>
            <span>Provider</span>
            <span>Latency</span>
            <span>Tokens</span>
            <span>Status</span>
            <span />
          </div>
          {rows.slice(0, 5).map((r) => (
            <button
              key={r.id}
              type="button"
              className="req"
              onClick={() => inspect(r)}
            >
              <time>{time(r.created)}</time>
              <span>
                <ProviderMark name={r.selected || ""} />
                {r.selected || "None"}
              </span>
              <span>{fmt(r.ms)} ms</span>
              <span>{r.usage ? fmt(r.usage.total_tokens) : "—"}</span>
              <span className={"http " + (r.status !== 200 ? "bad" : "")}>
                <i />
                {r.status}
              </span>
              <ChevronRight size={14} />
            </button>
          ))}
        </>
      ) : (
        <div className="zero-graph">
          <Send />
          <strong>No requests yet</strong>
          <p>Each request will appear here with its routing decision.</p>
        </div>
      )}
    </section>
  );
}

export function Deck({
  refresh,
  data,
  count,
  action,
  rangeControl,
  small,
  resize,
  night,
  still,
  busy,
}: {
  data: State;
  count: number;
  refresh: () => Promise<void>;
  action: React.ReactNode;
  rangeControl: React.ReactNode;
  small: boolean;
  resize: () => void;
  night: boolean;
  still: boolean;
  busy: boolean;
}) {
  const [selected, select] = useState<string>();
  const [trace, peek] = useState<Trace>();
  const drawer = useRef<HTMLDialogElement>(null);
  const rows = data.history.slice(0, count);
  const p = data.providers.find((p) => p.name === selected);
  function show(name: string) {
    select(name);
    peek(undefined);
    drawer.current?.showModal();
  }
  function inspect(t: Trace) {
    peek(t);
    select(undefined);
    drawer.current?.showModal();
  }
  const latest =
    trace ??
    data.history.find(
      (t) =>
        t.selected === selected ||
        t.attempts.some((a) => a.provider === selected),
    );
  return (
    <div className="deck">
      <Airfield
        refresh={refresh}
        still={still}
        busy={busy}
        inspect={inspect}
        data={data}
        show={show}
        action={action}
        small={small}
        resize={resize}
        night={night}
      />
      <div className="report">
        <h2 className="visually-hidden">Traffic summary and tools</h2>
        <div className="folio-line">
          <div className="kicker">
            <span className="dial-mark" aria-hidden="true" />
            Traffic report
          </div>
          <span className="rule" />
          {rangeControl}
        </div>
        <Stats rows={rows.slice().reverse()} />
        <div className="dashboard-grid">
          <Plot rows={rows.slice().reverse()} inspect={inspect} />
          <Quotas data={data} show={show} />
          <Recent rows={rows} inspect={inspect} />
          <QuickLinks data={data} />
        </div>
      </div>
      <dialog
        aria-labelledby="inspect-title"
        className="inspection deck-inspect"
        ref={drawer}
      >
        <div className="between">
          <h2 id="inspect-title">{p?.name ?? "Request details"}</h2>
          <button
            type="button"
            aria-label="Close details"
            onClick={() => drawer.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        {p && (
          <>
            <div className="provider-spec">
              {p.model} · {p.reason}
            </div>
            <dl className="key-figures">
              <div>
                <dt>Requests left</dt>
                <dd>{fmt(p.requests)}</dd>
              </div>
              <div>
                <dt>Tokens left</dt>
                <dd>{fmt(p.tokens)}</dd>
              </div>
              <div>
                <dt>Reset in</dt>
                <dd>{p.reset}s</dd>
              </div>
            </dl>
            <div className="between">
              <a href="#providers">
                Edit limits <ArrowUpRight size={14} />
              </a>
              <a href="#analytics">
                Quota forecast <ArrowUpRight size={14} />
              </a>
            </div>
            <h3>Latest request</h3>
          </>
        )}
        {latest ? (
          <>
            <p>
              {time(latest.created)} · {fmt(latest.ms)} ms · HTTP{" "}
              {latest.status}
            </p>
            <Inspect trace={latest} />
          </>
        ) : (
          <p>No request has used this provider yet.</p>
        )}
        <a href="#requests">
          Request history <ArrowRight size={14} />
        </a>
      </dialog>
    </div>
  );
}
