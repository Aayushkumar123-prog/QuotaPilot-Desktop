import {
  useEffect,
  useId,
  useRef,
  useLayoutEffect,
  useState,
  createContext,
  useContext,
  type CSSProperties,
} from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  Plane,
  Wind,
} from "lucide-react";
import type { State, Trace } from "./Console";
import { Inspect } from "./Console";
import { Field } from "./air/Field";
import { Fold } from "./air/Flight";
import { Crossing } from "./air/Crossing";
import type { compare } from "./simulation";

export const Light = createContext({ night: false, still: false });
const fmt = (n: number) => n.toLocaleString("en-US");
const digits = (n: number) => String(n).padStart(2, "0");
const paints = ["#c54323", "#235c88", "#147062"];
export function Scenery() {
  const { night } = useContext(Light);
  return (
    <div className="station-bg" aria-hidden="true">
      <Field night={night} />
    </div>
  );
}
export function RouteFilm({ trace }: { trace: Trace }) {
  const { night, still } = useContext(Light);
  const [show, open] = useState<Trace>();
  const [record, choose] = useState<Trace>();
  const info = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (record) info.current?.showModal();
  }, [record]);
  return (
    <>
      <button
        type="button"
        className="take-route"
        aria-haspopup="dialog"
        onClick={() => open(trace)}
      >
        <Plane size={16} />
        Fly this request
      </button>
      {show && (
        <Crossing
          night={night}
          still={still}
          trace={show}
          exit={() => open(undefined)}
          details={() => {
            open(undefined);
            choose(show);
          }}
        />
      )}
      {record && (
        <dialog
          onClose={() => choose(undefined)}
          ref={info}
          className="inspection deck-inspect"
          aria-label="Flight details"
        >
          <div className="between">
            <h2>Request details</h2>
            <button type="button" onClick={() => info.current?.close()}>
              Close
            </button>
          </div>
          <Inspect trace={record} />
        </dialog>
      )}
    </>
  );
}
function Cabin({
  index,
  name,
  pct,
}: {
  index: number;
  name: string;
  pct: number;
}) {
  const id = useId();
  return (
    <svg viewBox="0 0 260 259" aria-hidden="true">
      <defs>
        <linearGradient id={id + "glass"} x1=".3" y1="0" x2=".6" y2="1">
          <stop stopColor="#607586" />
          <stop offset=".45" stopColor="#203d50" />
          <stop offset="1" stopColor="#102333" />
        </linearGradient>
        <linearGradient id={id + "shell"} x1="0" y1=".1" x2="1" y2=".6">
          <stop stopColor="#ffe8aa" stopOpacity=".52" />
          <stop offset=".26" stopColor="#ffedc2" stopOpacity=".08" />
          <stop offset=".74" stopColor="#0b1a34" stopOpacity=".09" />
          <stop offset="1" stopColor="#041224" stopOpacity=".64" />
        </linearGradient>
      </defs>
      <g fill="#122639" stroke="#172d3b" strokeLinejoin="round">
        <path d="M126 46l-5 18H92l-4 10h84l-5-10h-30l-4-18z" />
        <path d="M130 11v38l-20 17M130 51l23 15" fill="none" strokeWidth="6" />
        <path d="M91 4h78l-11 13h-57z" />
        {[101, 115, 145, 159].map((x) => (
          <circle
            key={x}
            cx={x}
            cy="6"
            r="5.1"
            fill="#aaaf9a"
            strokeWidth="3"
          />
        ))}
        <path
          d="M59 87l10-21h120l12 21M84 68V58h15v10m60 0V58h15v10"
          fill="none"
          strokeWidth="3"
        />
        <path d="M55 220l9 20h127l8-17z" />
        <path
          d="M41 91q4-14 21-14l145 2 17 19 12 80-17 45q-5 10-21 10L61 236q-16-1-22-13l-17-43z"
          fill={paints[index % 3]}
          strokeWidth="3"
        />
        <path
          d="M39 104l-17 77 16 39 20 1-10-42 9-75zM198 98l9 84-12 48 27-9 14-44-13-81"
          fill="#0f1d30"
          opacity=".54"
        />
        <path d="M44 90l16-9h132l12 9z" fill="#ffdca0" />
        <path d="M42 95h180l6 12H36zM23 173h212l-2 13H26z" fill="#ffebc0" />
        <path
          d="M55 101h147l9 74H45z"
          fill={"url(#" + id + "glass)"}
          strokeWidth="5"
        />
        <path
          d="M38 104l-13 68h12l10-68zm176 0l6 68h13l-11-68z"
          fill="#ffdc9e"
        />
        <path
          d="M57 104h105l-98 47-13 1zm105 0h15l-73 42z"
          stroke="none"
          fill="#ffefda"
          opacity=".105"
        />
        <path
          d="M21 177h216M51 186l9 44m144-44l-10 43M75 236h109"
          fill="none"
          strokeWidth="3"
        />
        <path d="M68 196v18m117-18v18" strokeWidth="3" stroke="#ffedc9" />
        <path
          d="M40 92q4-14 20-14l147 1 17 19 12 80-17 45q-5 10-21 10L61 236q-16-1-22-13l-17-43z"
          fill={"url(#" + id + "shell)"}
        />
        <path d="M34 90h193v6H34zM47 226h157v4H47z" />
        <circle cx="205" cy="210" r="4.5" fill="#ffb051" />
        <circle cx="47" cy="210" r="4.5" fill="#ffb051" />
      </g>
      <g fill="#fff9de" textAnchor="middle">
        <text
          x="128"
          y="159"
          fontFamily="Air,Georgia"
          fontSize="60"
          letterSpacing="-3"
        >
          {pct}
          <tspan fontSize="34">%</tspan>
        </text>
        <text
          x="128"
          y="215"
          fontFamily="Inter,sans-serif"
          fontWeight="650"
          fontSize={name.length > 6 ? 23 : 26}
          letterSpacing="-1"
        >
          {name}
        </text>
      </g>
    </svg>
  );
}
export function Cableway({ data }: { data: State }) {
  const [metric, set] = useState(0),
    [focus, select] = useState(0);
  const rows = data.providers;
  const p = rows[focus] ?? rows[0];
  if (!p) return null;
  const cap = data.policy.providers[p.name];
  const names = ["Overall", "Requests", "Tokens"];
  const values = (q: typeof p) => {
    const b = data.policy.providers[q.name];
    return Math.round(
      100 * [q.headroom, q.requests / b.rpm, q.tokens / b.tpm][metric],
    );
  };
  return (
    <section
      className="cable-stage panorama-stage"
      aria-label="Provider capacity"
    >
      <Scenery />
      <div className="cap-switch">
        {names.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={metric === i}
            onClick={() => set(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="incline">
        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="wire"
        >
          <path d="M-2 0 Q500 190 1002 0 M-2 5 Q500 195 1002 5" />
        </svg>
        {rows.map((q, i) => {
          const pct = values(q);
          const x =
            (i + 0.5) / rows.length + (((pct - 50) / 100) * 0.24) / rows.length;
          return (
            <button
              type="button"
              key={q.name}
              className={"ski-car" + (q.eligible ? "" : " unavailable")}
              aria-pressed={p.name === q.name}
              style={
                {
                  left: x * 100 + "%",
                  top: 380 * x * (1 - x) + "%",
                  "--lag": -i * 1.88 + "s",
                } as CSSProperties
              }
              onClick={() => select(i)}
            >
              <Cabin index={i} name={q.name} pct={pct} />
              <b className="sr-only">
                {pct}% {q.name} {names[metric].toLowerCase()} left ·{" "}
              </b>
              <span>{q.eligible ? "Available" : q.reason}</span>
            </button>
          );
        })}
      </div>
      <div className="cap-line">
        <span>Choose a cabin to inspect its budget</span>
        <span>Reset in {p.reset}s</span>
      </div>
      <div className="station-slip" aria-live="polite" key={p.name}>
        <div>
          <small>Route {digits(focus + 1)}</small>
          <strong>{p.name}</strong>
        </div>
        {[
          [p.requests, cap.rpm, "Requests"],
          [p.tokens, cap.tpm, "Tokens"],
        ].map(([n, total, label]) => (
          <div key={label}>
            <small>{label} left</small>
            <strong>
              {fmt(+n)} <i>/ {fmt(+total)}</i>
            </strong>
            <span className="paper-meter">
              <i style={{ width: Math.min(100, (100 * +n) / +total) + "%" }} />
            </span>
          </div>
        ))}
        <div>
          <small>Forecast</small>
          <b>
            {p.eligible
              ? p.eta === null
                ? "Learning usage"
                : p.eta < p.reset
                  ? "Limit in " + p.eta + "s"
                  : "Within budget"
              : p.reason}
          </b>
        </div>
        <a href="#providers">
          Edit budgets <ArrowUpRight size={17} />
        </a>
      </div>
    </section>
  );
}

export function RidgeHistory({ rows }: { rows: Trace[] }) {
  const [selected, set] = useState<string>();
  const [kind, choose] = useState(0);
  const [detail, reveal] = useState(false);
  const items = rows.slice(0, 50).reverse(),
    n = items.length;
  const pick = items.findIndex((t) => t.id === selected);
  const i = pick < 0 ? n - 1 : pick;
  const cur = items[i];
  if (!cur) return null;
  const measure = (t: Trace) => (kind ? (t.usage?.total_tokens ?? 0) : t.ms);
  const unit = kind ? "tokens" : "ms";
  const peak = Math.max(1, ...items.map(measure));
  const coord = (j: number) => [
    n === 1 ? 500 : (j * 1000) / (n - 1),
    93 - (75 * measure(items[j])) / peak,
  ];
  const path = items.map((_, j) => coord(j).join(",")).join(" ");
  const [x, y] = coord(i);
  const at = (j: number) => set(items[Math.min(n - 1, Math.max(0, j))].id);
  return (
    <>
      <section
        className="profile-stage panorama-stage"
        aria-label="History profile"
      >
        <Scenery />
        <div className="cap-switch">
          {["Latency", "Tokens"].map((m, j) => (
            <button
              key={m}
              type="button"
              aria-pressed={j === kind}
              onClick={() => choose(j)}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="ridge-read">
          <strong>{kind && !cur.usage ? "—" : fmt(measure(cur))}</strong>
          <span>{unit}</span>
        </div>
        <div className="mountain spark">
          <svg
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="wall" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#ffdc96" stopOpacity=".8" />
                <stop offset=".47" stopColor="#be5027" stopOpacity=".73" />
                <stop offset="1" stopColor="#1c2f3f" stopOpacity=".92" />
              </linearGradient>
            </defs>
            {n > 1 && (
              <polygon
                points={"0,100 " + path + " 1000,100"}
                fill="url(#wall)"
              />
            )}
            {items.slice(1).map((t, j) => {
              const [u, v] = coord(j),
                [a, b] = coord(j + 1);
              return (
                <path
                  key={t.id}
                  d={
                    "M" +
                    u +
                    " " +
                    v +
                    "L" +
                    a +
                    " " +
                    b +
                    "L" +
                    (a + (a - u) * 0.6) +
                    " 100L" +
                    u +
                    " 100Z"
                  }
                  fill={b < v ? "#4f203956" : "#ffeca121"}
                />
              );
            })}
            <polyline
              points={path}
              fill="none"
              stroke="#fff3cb"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2.2"
            />
            <line
              x1={x}
              y1={y}
              x2={x}
              y2="100"
              stroke="#fff7e7"
              strokeDasharray="4 4"
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {items.map((t, j) => (
            <span
              aria-hidden="true"
              key={t.id}
              className={
                "summit-dot" +
                (j === i ? " marked" : "") +
                (t.status !== 200 ? " failed" : "")
              }
              style={{ left: coord(j)[0] / 10 + "%", top: coord(j)[1] + "%" }}
            />
          ))}
          <span
            className="summit-plane"
            style={{ left: x / 10 + "%", top: y + "%" }}
          >
            <Fold />
          </span>
          <input
            type="range"
            aria-label={"Inspect request " + (kind ? "tokens" : "latency")}
            value={i}
            min={0}
            max={n - 1}
            step={1}
            disabled={n === 1}
            aria-valuetext={
              digits(i + 1) +
              " of " +
              n +
              ", " +
              (cur.selected ?? "Unrouted") +
              ", " +
              measure(cur) +
              " " +
              unit
            }
            onChange={(e) => at(+e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                reveal(!detail);
              }
            }}
          />
        </div>
        <div className="profile-controls">
          <div className="clockwheel">
            <button
              type="button"
              disabled={!i}
              aria-label="Previous trace"
              onClick={() => at(i - 1)}
            >
              <ChevronLeft />
            </button>
            <span>
              {digits(i + 1)} / {digits(n)}
            </span>
            <button
              type="button"
              disabled={i === n - 1}
              aria-label="Next trace"
              onClick={() => at(i + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <span>
            {new Date(cur.created * 1000).toLocaleTimeString("en-GB")} ·{" "}
            {cur.selected ?? "Blocked"} · HTTP {cur.status}
          </span>
          <button
            type="button"
            onClick={() => reveal(!detail)}
            aria-expanded={detail}
          >
            {detail ? "Hide details" : "Show details"} <ArrowDown size={15} />
          </button>
          <RouteFilm trace={cur} />
        </div>
      </section>
      {detail && (
        <section className="panel ridge-detail">
          <h3>Request {digits(i + 1)}</h3>
          <Inspect trace={cur} />
        </section>
      )}
    </>
  );
}

export function Race({
  rows,
  second,
  seek,
  play,
  start,
  active,
  select,
}: {
  rows: ReturnType<typeof compare>;
  second: number;
  seek: (i: number) => void;
  play: boolean;
  start: (v: boolean) => void;
  active: number;
  select: (i: number) => void;
}) {
  const { still } = useContext(Light);

  useEffect(() => {
    if (still) start(false);
  }, [still, start]);
  useEffect(() => {
    if (!play) return;
    if (second === 59) {
      start(false);
      return;
    }
    const id = window.setTimeout(() => seek(second + 1), 162);
    return () => clearTimeout(id);
  }, [play, second, seek, start]);

  const jobs = rows[0].points
    .slice(0, second + 1)
    .reduce((n, v) => n + v.ok + v.lost, 0);
  return (
    <section
      className="race-stage panorama-stage"
      aria-label="Compare delivered requests"
    >
      <Scenery />
      <div className="race-scale">
        <span>Strategy</span>
        <span>Requests delivered</span>
      </div>
      <div className="race-lanes">
        {rows.map((r, i) => {
          const n = r.points.slice(0, second + 1).reduce((s, v) => s + v.ok, 0);
          return (
            <button
              key={r.name}
              type="button"
              onClick={() => select(i)}
              className={"race-lane" + (active === i ? " leading" : "")}
            >
              <b>{r.name}</b>
              <span className="race-track">
                <span style={{ width: (100 * n) / r.total + "%" }}>
                  <Fold />
                </span>
              </span>
              <strong>{fmt(n)}</strong>
              <span className="sr-only"> delivered</span>
            </button>
          );
        })}
      </div>
      <div className="race-foot">
        <button
          type="button"
          onClick={() => {
            if (!play && second === 59) seek(0);
            start(!play);
          }}
          aria-label={play ? "Pause comparison" : "Play comparison"}
        >
          {play ? <Pause /> : second === 59 ? <RotateCcw /> : <Play />}
        </button>
        <span>{digits(second + 1)} / 60s</span>
        <input
          type="range"
          value={second}
          min={0}
          max={59}
          aria-label="Compare at second"
          aria-valuetext={"After " + (second + 1) + " seconds"}
          onChange={(e) => {
            start(false);
            seek(+e.target.value);
          }}
        />
        <span>
          {fmt(jobs)} of {fmt(rows[0].total)} arrivals
        </span>
      </div>
    </section>
  );
}

function Zeppelin({ name, index }: { name: string; index: number }) {
  const id = useId();
  const color = paints[index] ?? "#b54a2b";
  return (
    <svg viewBox="0 0 688 300" className="zeppelin" aria-hidden="true">
      <defs>
        <linearGradient id={id + "linen"} x1="0" y1="0" x2=".1" y2="1">
          <stop stopColor="#fbd9a4" />
          <stop offset=".23" stopColor="#fff5d7" />
          <stop offset=".45" stopColor="#fcf0d3" />
          <stop offset=".69" stopColor="#e5cca6" />
          <stop offset=".83" stopColor="#978674" />
          <stop offset="1" stopColor="#3d4853" />
        </linearGradient>
        <linearGradient id={id + "shade"} x1=".48" y1="0" x2=".53" y2="1">
          <stop stopColor="#fff2ba" stopOpacity=".75" />
          <stop offset=".4" stopColor="#fff6c9" stopOpacity=".03" />
          <stop offset="1" stopColor="#142235" stopOpacity=".84" />
        </linearGradient>
        <clipPath id={id + "air"}>
          <path d="M72 147C196 30 440 9 560 48Q652 82 654 140C659 246 434 255 282 223Q140 196 72 147Z" />
        </clipPath>
      </defs>
      <path
        d="M78 150L29 39Q66 32 89 46L195 110 175 178 113 247 57 249Z"
        fill={color}
        stroke="#122e39"
        strokeWidth="3"
      />
      <path
        d="M57 37L90 116 68 124 33 40M62 246L78 192 101 196 83 246"
        fill="#fff1cd"
      />
      <path d="M93 150L8 173 33 186 142 179Z" fill="#234455" />
      <path
        d="M245 190L348 250M302 202L372 250M401 252L475 195M362 253L332 194M323 202L302 247M448 200L426 254"
        fill="none"
        stroke="#283442"
        strokeWidth="2"
      />
      <path d="M319 236H436L429 265 344 262Z" fill="#152a39" />
      <path d="M294 239L451 238 439 253 415 259H314Z" fill={color} />
      {Array.from({ length: 11 }, (_, j) => (
        <path
          key={j + 1}
          d={"M" + (314 + 11 * j) + " 241h7v6h-7z"}
          fill="#ffe5ae"
        />
      ))}
      <path
        d="M283 226v50m19-25h-21m162 0h26"
        stroke="#271f28"
        strokeWidth="4"
      />
      <path d="M269 246l34-1 3 12-37-2z" fill="#50413e" />
      <ellipse
        cx="267"
        cy="251"
        rx="4"
        ry="27"
        fill="#283d4c"
        className="rotor"
      />
      <g clipPath={"url(#" + id + "air)"}>
        <path d="M0 0H688V257H0Z" fill={"url(#" + id + "linen)"} />
        {Array.from({ length: 17 }, (_, i) => (
          <path
            d={"M" + (i * 33 + 45) + " 10q-60 113 12 248"}
            fill="none"
            stroke="#665a49"
            strokeWidth="1"
            opacity=".24"
            key={i + 1}
          />
        ))}
        <path
          d="M0 22h252q-66 172 19 230H0ZM273 0h19q-73 160 15 260h-20Q205 128 273 0M528 0h17q48 110-2 249h-18Q583 126 528 0M562 0H688V280H545Q612 150 562 0"
          fill={color}
        />
        <path
          d="M45 150Q320 9 647 108L674 134Q314 50 50 152M45 149Q344 241 678 168L664 187Q386 291 45 149"
          fill="#fff"
          opacity=".17"
        />
        <path
          d="M48 147Q342 33 667 124M60 147Q340 236 663 165M54 149Q366 6 653 107M45 148Q314 284 644 182"
          fill="none"
          stroke="#594329"
          opacity=".35"
        />
        <path d="M0 0H688V263H0Z" fill={"url(#" + id + "shade)"} />
        <text
          x="414"
          y="156"
          textAnchor="middle"
          fill="#1a3041"
          fontFamily="Air,Georgia"
          fontSize={name.length > 6 ? 49 : 60}
          letterSpacing="-3.3"
        >
          {name}
        </text>
        <path d="M143 131l50-7-33 19 32-15-27 27-9-9z" fill="#fff1cc" />
        <g fill="#152b39">
          {Array.from({ length: 10 }, (_, j) => (
            <circle key={j + 1} r="2.4" cx={345 + j * 15} cy="181" />
          ))}
        </g>
      </g>
      <path d="M121 148L19 137l6 10 83 16 60-4Z" fill={color} />
      <path d="M18 137l105 12 40 11-118-12Z" fill="#fff2cd" />
      <path d="M648 138h19" stroke="#18313b" strokeWidth="3" />
    </svg>
  );
}

export function Airship({
  data,
  model,
  pick,
  max,
  bytes,
  busy,
  important,
}: {
  data: State;
  model: string;
  pick: (v: string) => void;
  max: number;
  bytes: number;
  busy: boolean;
  important: boolean;
}) {
  const reserve = max + 5 + Math.ceil(bytes / 3);
  const pinned = model !== "pilot-text";
  const selected = data.providers.findIndex(
    (p) => p.name.toLowerCase() === model,
  );
  const fits = data.providers.filter(
    (p) =>
      (p.eligible ||
        (important &&
          p.reason === "Reserved for important work" &&
          !p.cooldown)) &&
      p.requests > 0 &&
      p.tokens >= reserve &&
      (!pinned || p.name.toLowerCase() === model),
  );
  return (
    <div className={"airpost" + (busy ? " posting" : "")}>
      <Zeppelin
        name={data.providers[selected]?.name ?? "QuotaPilot"}
        index={selected}
      />
      <div className="alias-nav">
        {["Auto", ...data.providers.map((q) => q.name)].map((q, j) => (
          <button
            type="button"
            key={q}
            disabled={busy}
            aria-pressed={j === selected + 1}
            onClick={() => pick(j === 0 ? "pilot-text" : q.toLowerCase())}
          >
            {q}
          </button>
        ))}
      </div>
      <div className="dispatch-estimate">
        <span>Estimated reservation</span>
        <strong>
          {fmt(reserve)} <em>tokens</em>
        </strong>
        <span>
          {fits.length === 0
            ? "No matching local budget"
            : fits.length === 1
              ? fits[0].name + " fits the local budget"
              : fits.length + " local budgets fit"}
        </span>
      </div>
    </div>
  );
}

export function Beacon({ index, on }: { index: number; on: boolean }) {
  return (
    <div className={"beacon-art" + (on ? " online" : "")} aria-hidden="true">
      <Scenery />
      <svg viewBox="0 0 184 182" aria-hidden="true">
        <path d="M52 183l9-80h62l10 80" fill="#203949" />
        <path d="M50 183l10-79h36l1 79" fill={paints[index % 3]} />
        <path d="M58 127h67l2 18H56Z" fill="#ffedc7" />
        <path d="M97 127h28l2 18h-30z" fill="#9b9993" />
        <path
          d="M92 8v53M58 59V26m72 33V33M40 58V46M79 22h26m-34 0h6m10-6h10M46 96h96m-92-8h86"
          fill="none"
          strokeWidth="2"
          stroke="#142939"
        />
        <path d="M74 45V31h36v14l34 13H40Z" fill="#1a3343" />
        <path
          d="M38 58H147L133 92H51Z"
          stroke="#10263a"
          strokeWidth="4"
          fill={on ? "#fbce80" : "#567286"}
        />
        <path d="M74 59H144L134 91H95Z" fill="#132d42" opacity=".5" />
        <path
          d="M39 59h106M61 60l8 31m44 0 7-31m-29 0v31M33 90h118l-28 21H61Z"
          fill="#1a3441"
          strokeWidth="4"
          stroke="#142939"
        />
        <path
          d="M36 76h112v15H36Zm5 0v13m9-13v13m90-13v13"
          fill="none"
          stroke="#162e3b"
          strokeWidth="2"
        />
        <circle
          className="antenna"
          cx="92"
          cy="8"
          r="4.6"
          fill={on ? "#ff542e" : "#253547"}
        />
        <text
          x="74"
          y="171"
          fontFamily="monospace"
          textAnchor="middle"
          fontSize="19"
          fill="#ffedc9"
        >
          {digits(index + 1)}
        </text>
      </svg>
    </div>
  );
}

export function CompassDial({ values }: { values: number[] }) {
  const path = values.map((v, i) => [
    160 + Math.sin((i * Math.PI) / 2) * (25 + v * 1.35),
    160 - Math.cos((i * Math.PI) / 2) * (25 + v * 1.35),
  ]);
  return (
    <div className="compass-dial" aria-hidden="true">
      <svg viewBox="0 0 320 320" aria-hidden="true">
        <circle
          cx="160"
          cy="160"
          r="157"
          stroke="#bd996d"
          strokeWidth="4"
          fill="#102636"
        />
        <circle cx="160" cy="160" r="149" stroke="#ffe0ab" fill="#16374a" />
        {[37, 64, 91, 118].map((r) => (
          <circle
            key={r}
            cx="160"
            cy="160"
            r={r}
            fill="none"
            stroke="#fff8dd"
            opacity=".3"
            strokeDasharray="2 4"
          />
        ))}
        {Array.from({ length: 120 }, (_, j) => (
          <path
            key={j + 1}
            transform={"rotate(" + j * 3 + " 160 160)"}
            d={"M160 16v" + (j % 10 === 0 ? 13 : j % 5 === 0 ? 8 : 4)}
            stroke="#f4e4bf"
            strokeWidth={j % 10 === 0 ? 2 : 1}
          />
        ))}
        <path
          d="M160 44v232M44 160h232"
          stroke="#ffeaca78"
          strokeDasharray="3 4"
        />
        <polygon
          points={path.map((pair) => pair.join(",")).join(" ")}
          fill="#fdac4e78"
          stroke="#ffce88"
          strokeWidth="2.6"
        />
        {path.map(([x, y], i) => (
          <circle
            key={["h", "f", "s", "r"][i]}
            cx={x}
            cy={y}
            r="4.5"
            fill="#ffefce"
          />
        ))}
        <g
          transform={
            "rotate(" + values.indexOf(Math.max(...values)) * 90 + " 160 160)"
          }
          className="policy-needle"
        >
          <path d="M160 53l-9 107 9 38 9-38Z" fill="#ff6c3b" />
          <path d="M160 53v107h9Z" fill="#ffb270" />
          <circle cx="160" cy="160" r="6" fill="#fff2c8" />
        </g>
        {["H", "F", "S", "R"].map((s, i) => (
          <text
            key={s}
            x={160 + Math.sin((i * Math.PI) / 2) * 122}
            y={166 - Math.cos((i * Math.PI) / 2) * 122}
            textAnchor="middle"
            fontSize="16"
            fill="#ffedc5"
            fontFamily="Air,Georgia"
          >
            {s}
          </text>
        ))}
      </svg>
      <span>
        <Wind size={16} />
        Points to the largest weight
      </span>
    </div>
  );
}

export function Destination({
  slug,
  label,
  slot,
  night,
}: {
  slug: string;
  label: string;
  slot: number;
  night: boolean;
}) {
  const captions: Record<string, string> = {
    console: "Watch requests take off and replay a flight.",
    map: "See which providers took your latest requests.",
    analytics: "Read the remaining budget on each cabin.",
    requests: "Trace the peaks in latency or token usage.",
    playground: "Pick a route, write a message and follow its journey.",
    simulator: "Race three strategies over one minute of traffic.",
    providers: "Set request and token budgets for each route.",
    keys: "Manage access to the local gateway.",
    settings: "Change the weights used to choose a provider.",
    planner: "Set daily budgets and preview a batch.",
    developer: "Get a working client for the local gateway.",
    docs: "Get the gateway running and learn the controls.",
  };
  return (
    <div className="destination" aria-hidden="true">
      <Field night={night} />
      <div className="destination-print" key={slug}>
        <span>QP • {digits(slot)}</span>
        <strong>{label}</strong>
        <div className={"miniature mini-" + slug}>
          {slug === "playground" ? (
            <Zeppelin name="QuotaPilot" index={-1} />
          ) : slug === "analytics" ? (
            <Cabin name="QP" index={0} pct={100} />
          ) : (
            <Fold />
          )}
        </div>
        <p>{captions[slug]}</p>
      </div>
    </div>
  );
}
