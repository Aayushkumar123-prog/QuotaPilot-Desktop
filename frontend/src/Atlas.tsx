import { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowUpRight,
  RotateCcw,
  X,
  Compass,
  SlidersHorizontal,
  ArrowRight,
} from "lucide-react";
import type { State, Trace } from "./Console";
import land from "./land.json";
import { RouteFilm } from "./Excursions";
import { Inspect } from "./Console";

function ChartPaper({ night }: { night: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const c = el.getContext("2d");
    if (!c) return;
    el.width = 1680;
    const w = el.width;
    el.height = 840;
    const h = el.height;
    c.fillStyle = night ? "#143644" : "#cde1e1";
    c.fillRect(0, 0, w, h);
    // Natural Earth scanlines projected onto the route chart. The nodes are illustrative.
    function project(lat: number, lon: number) {
      const s = (lon - 4) / 184,
        k = (lat - 5) / 88;
      return [
        w * (0.5 + s * 0.51 * (1 - 0.14 * k * k)),
        h * (0.55 - 0.57 * k + 0.08 * s * s * k),
      ];
    }
    c.fillStyle = night ? "#31525a" : "#f1eddb";
    for (let i = 0; i < land.length; i++) {
      const row = land[i],
        lat = -74 + i * 0.42;
      for (let j = 1; j < row.length; j += 2) {
        const [x, y] = project(lat, row[j - 1] / 100),
          [xx, yy] = project(lat, row[j] / 100);
        c.strokeStyle = c.fillStyle;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(xx, yy);
        c.stroke();
      }
    }
    c.lineWidth = 1.2;
    c.strokeStyle = night ? "#a6e1e12b" : "#34626b37";
    for (let k = -180; k <= 180; k += 15) {
      c.beginPath();
      for (let lat = -90; lat <= 90; lat += 3) {
        const [x, y] = project(lat, k);
        c.lineTo(x, y);
      }
      c.stroke();
    }
    for (let lat = -75; lat <= 90; lat += 15) {
      c.beginPath();
      for (let k = -201; k <= 201; k += 3) {
        const [x, y] = project(lat, k);
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.fillStyle = night ? "#f4efdf80" : "#385a667d";
    for (let i = 0; i < w; i += 14) {
      const len = i % 112 === 0 ? 16 : 6;
      c.fillRect(i, 0, 1.5, len);
      c.fillRect(i, h - len, 1.5, len);
      if (i < h) {
        c.fillRect(0, i, len, 1.5);
        c.fillRect(w - len, i, len, 1.5);
      }
    }
    const pixels = c.getImageData(0, 0, w, h);
    let seed = 123;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const n = (seed / 4294967296 - 0.5) * 16;
      for (let z = i; z < i + 3; z++) pixels.data[z] += n;
    }
    c.putImageData(pixels, 0, 0);
  }, [night]);
  return (
    <canvas
      ref={canvas}
      aria-label="Illustrative map of the provider network"
    />
  );
}
type Stop = [number, number];
const start: Stop = [165, 213];
const ports: Stop[] = [
  [515, 95],
  [633, 209],
  [473, 332],
];
function bend(i: number, n: number) {
  const [x, y] = ports[i],
    end = i === n - 1 && i > 0;
  return [
    (x + start[0]) * 0.5 + 15,
    (y + start[1]) * 0.5 + (end ? 68 : i === 0 ? -124 : -85),
  ];
}
function arc(i: number, n: number) {
  return (
    "M" +
    start.join(" ") +
    " Q" +
    bend(i, n).join(" ") +
    " " +
    ports[i].join(" ")
  );
}
function position(i: number, n: number, t: number) {
  const [cx, cy] = bend(i, n),
    [x, y] = ports[i];
  const q = 1 - t;
  return {
    left: (q * q * start[0] + 2 * q * t * cx + t * t * x) / 8.4 + "%",
    top: (q * q * start[1] + 2 * q * t * cy + t * t * y) / 4.2 + "%",
    transform:
      "translate(-50%,-50%) rotate(" +
      Math.atan2(
        q * (cy - start[1]) + t * (y - cy),
        q * (cx - start[0]) + t * (x - cx),
      ) +
      "rad)",
  };
}
function Aircraft({
  i,
  n,
  trace,
  slot,
  inspect,
  still,
  latest,
}: {
  i: number;
  n: number;
  trace: Trace;
  slot: number;
  inspect: () => void;
  still: boolean;
  latest: boolean;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const progress = useRef(0.03);
  const target = 0.67 - slot * 0.205;
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let raf = 0,
      last = 0;
    function tick(now: number) {
      if (!node) return;
      const delta = last ? Math.min((now - last) / 1000, 0.07) : 0;
      last = now;
      if (!node.matches(":hover,:focus-visible") || still) {
        const gap = target - progress.current;
        progress.current += still
          ? gap
          : Math.sign(gap) *
            Math.min(Math.abs(gap), delta * (gap > 0 ? 0.43 : 0.72));
        Object.assign(node.style, position(i, n, progress.current));
      }
      if (Math.abs(target - progress.current) > 0.001)
        raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, n, target, still]);
  return (
    <button
      ref={el}
      type="button"
      className={
        "aircraft" +
        (latest ? " latest" : "") +
        (trace.status !== 200 ? " failed" : "")
      }
      data-slot={slot}
      aria-label={"Inspect flight " + trace.id}
      onClick={inspect}
      title={trace.id + " · " + trace.ms + " ms"}
    >
      <svg viewBox="0 0 44 32" aria-hidden="true">
        <path
          d="M1 1 43 16 1 31 8 16Z"
          fill="currentColor"
          stroke="var(--sheet)"
          strokeWidth="1.5"
        />
        <path d="M8 16H41L1 31Z" fill="#000" opacity=".26" />
        <path d="M8 16H40L10 19Z" fill="#fff" opacity=".8" />
      </svg>
    </button>
  );
}
function Gauge({ value, available }: { value: number; available: boolean }) {
  return (
    <svg className="c-gauge" viewBox="0 0 68 68" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="28"
        fill="none"
        stroke="var(--track)"
        strokeWidth="5"
        strokeDasharray="132 176"
        transform="rotate(135 34 34)"
      />
      <circle
        className="dial"
        cx="34"
        cy="34"
        r="28"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeDasharray={(available ? value : 0) * 1.32 + " 176"}
        transform="rotate(135 34 34)"
      />
      <circle
        cx="34"
        cy="34"
        r="22"
        fill="none"
        stroke="var(--muted)"
        strokeWidth="2.2"
        strokeDasharray=".7 5.05"
        opacity=".55"
      />
      <text x="34" y="39" textAnchor="middle">
        {available ? value + "%" : "—"}
      </text>
    </svg>
  );
}
export function Atlas({
  data,
  large = false,
  night,
  still,
}: {
  data: State;
  large?: boolean;
  night: boolean;
  still: boolean;
}) {
  const [pinned, pin] = useState(""),
    [hover, over] = useState(""),
    [open, inspect] = useState<Trace>(),
    [run, replay] = useState(0);
  const detail = useRef<HTMLDialogElement>(null);
  const lanes = data.providers.slice(0, 3),
    n = lanes.length;
  const last = data.history[0];
  const flights = useMemo(() => {
    const totals: Record<string, number> = {};
    return data.history.flatMap((trace) => {
      const index = data.providers.findIndex(
        (p) => p.name === (trace.selected || trace.attempts.at(-1)?.provider),
      );
      if (index < 0 || index >= 3) return [];
      const slot = totals[index] || 0;
      totals[index] = slot + 1;
      return slot >= 3 ? [] : [{ trace, index, slot }];
    });
  }, [data.history, data.providers]);
  const best = lanes
    .filter((l) => l.eligible)
    .sort((a, b) => b.score - a.score)[0];
  const focus = hover || pinned || last?.selected || best?.name || "";
  function choose(name: string) {
    pin(name === pinned ? "" : name);
  }
  function view(trace: Trace) {
    inspect(trace);
    detail.current?.showModal();
  }
  const picked = lanes.find((l) => l.name === pinned);
  const recent = data.history.filter(
    (t) =>
      !picked ||
      t.selected === picked.name ||
      (!t.selected && t.attempts.at(-1)?.provider === picked.name),
  );
  const arrivals = recent.filter((t) => t.status === 200).length;
  const avg = recent.length
    ? Math.round(recent.reduce((n, t) => n + t.ms, 0) / recent.length)
    : null;
  return (
    <div className={"atlas" + (large ? " expanded" : "")}>
      <section className="chart">
        <div className="between chart-head">
          <h3>Flight paths</h3>
          <div className="chart-ops">
            {flights.length > 0 && !still && (
              <button
                type="button"
                title="Replay flight paths"
                onClick={() => replay(run + 1)}
              >
                <RotateCcw size={15} /> Replay
              </button>
            )}
            {!large && (
              <a href="#map">
                Route map <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </div>
        <div className="chart-space">
          <ChartPaper night={night} />
          <svg
            className="arc-lines"
            viewBox="0 0 840 420"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {lanes.map((lane, i) => (
              <path
                key={lane.name}
                d={arc(i, n)}
                stroke={
                  !lane.eligible
                    ? "var(--danger)"
                    : focus === lane.name
                      ? "var(--course)"
                      : "var(--atlas-line)"
                }
                strokeWidth={focus === lane.name ? 2.25 : 1.4}
                strokeDasharray={
                  lane.eligible && focus === lane.name ? "none" : "5 5"
                }
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <div className="north">
            <span>N</span>
            <Compass />
          </div>
          <span className="base-point">
            <b />
            <span>Gateway</span>
          </span>
          {lanes.map((lane, i) => (
            <button
              key={lane.name}
              type="button"
              onMouseEnter={() => over(lane.name)}
              onMouseLeave={() => over("")}
              aria-pressed={pinned === lane.name}
              onClick={() => choose(lane.name)}
              className={
                "waypoint" +
                (focus === lane.name ? " focused" : "") +
                (!lane.eligible ? " closed" : "")
              }
              style={{
                left: ports[i][0] / 8.4 + "%",
                top: ports[i][1] / 4.2 + "%",
              }}
            >
              <i />
              <span>{lane.name}</span>
            </button>
          ))}
          {flights.map(({ trace, index, slot }) => (
            <Aircraft
              key={run + trace.id}
              i={index}
              n={n}
              trace={trace}
              slot={slot}
              inspect={() => view(trace)}
              still={still}
              latest={trace.id === last?.id}
            />
          ))}
          {!last && best && (
            <span
              className="standby"
              style={position(lanes.indexOf(best), n, 0.49)}
            >
              <svg viewBox="0 0 44 32" aria-hidden="true">
                <path
                  d="M1 1 43 16 1 31 8 16Z"
                  fill="#ce542e"
                  stroke="#faf3df"
                  strokeWidth="1.3"
                />
                <path d="M8 16H41L1 31Z" fill="#000" opacity=".2" />
              </svg>
            </span>
          )}
          <div className="map-legend">Illustrative routes</div>
          {large && (
            <div className="map-ticket">
              <small>{picked?.name ?? "All routes"}</small>
              <b>
                {arrivals} / {recent.length}
              </b>
              <span>Delivered · recent</span>
              <b>{avg === null ? "—" : avg + " ms"}</b>
              <span>Avg. response</span>
            </div>
          )}
        </div>
        <div className="chart-bottom">
          {picked ? (
            <>
              <span>
                <b>{picked.name}</b> ·{" "}
                {picked.eligible
                  ? picked.requests + " requests left"
                  : picked.reason}
              </span>
              <button
                type="button"
                onClick={() => pin("")}
                aria-label="Clear selected provider"
              >
                <X size={16} />
              </button>
            </>
          ) : last ? (
            <>
              <span>
                Last request · <b>{last.selected || "Blocked"}</b> · {last.ms}{" "}
                ms
              </span>
              <button type="button" onClick={() => view(last)}>
                Inspect <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <span>
              {best
                ? "Ready to route · " + best.name + " leads on score"
                : "No eligible route"}
            </span>
          )}
        </div>
      </section>
      <section className="instruments">
        <div className="between chart-head">
          <h3>Quota remaining</h3>
          <a href="#providers" aria-label="Edit provider budgets">
            <SlidersHorizontal size={17} />
          </a>
        </div>
        <div className="lanes">
          {lanes.map((l) => (
            <button
              key={l.name}
              type="button"
              aria-pressed={pinned === l.name}
              onClick={() => choose(l.name)}
              className={
                "lane" +
                (focus === l.name ? " focused" : "") +
                (!l.eligible ? " closed" : "")
              }
              onMouseEnter={() => over(l.name)}
              onMouseLeave={() => over("")}
            >
              <Gauge
                value={Math.round(l.headroom * 100)}
                available={l.eligible}
              />
              <span>
                <b>{l.name}</b>
                <small>
                  {l.eligible ? l.requests + " requests left" : l.reason}
                </small>
              </span>
              <small>
                {l.eligible
                  ? l.latency
                    ? Math.round(l.latency) + " ms"
                    : "Ready"
                  : "Off"}
              </small>
            </button>
          ))}
        </div>
        <div className="chart-bottom">
          <span>Local limits</span>
          <a href="#analytics">
            Forecast <ArrowRight size={14} />
          </a>
        </div>
      </section>
      <dialog className="inspection" ref={detail}>
        <div className="between">
          <h3>Flight details</h3>
          <button
            type="button"
            onClick={() => detail.current?.close()}
            aria-label="Close flight details"
          >
            <X />
          </button>
        </div>
        {open && (
          <>
            <Inspect trace={open} />
            <RouteFilm trace={open} />
          </>
        )}
      </dialog>
    </div>
  );
}
