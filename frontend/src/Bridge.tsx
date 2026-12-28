import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronRight, X, Radio, RotateCcw } from "lucide-react";
import type { State, Trace } from "./Console";
import {
  legDuration,
  flightState,
  numberOf,
  recorded,
  type Aircraft,
  type Signal,
} from "./traffic";
import { offline } from "./Landing";
import { Fold } from "./air/Flight";
type Port = State["providers"][number];
function mark(n: number, r: number) {
  const a = (n * Math.PI) / 180;
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)];
}
const ticks = Array.from({ length: 51 }, (_, i) => {
  const a = i * 5.2 - 130;
  const [x, y] = mark(a, i % 5 === 0 ? 30 : 35),
    [u, v] = mark(a, 39);
  return (
    <line
      key={a}
      x1={x}
      y1={y}
      x2={u}
      y2={v}
      strokeWidth={i % 5 === 0 ? 1.7 : 0.72}
      stroke={i < 8 ? "#b53517" : "currentColor"}
    />
  );
});
function Dial({ port, open }: { port: Port; open: () => void }) {
  const n = Math.max(0, Math.min(100, Math.round(port.headroom * 100)));
  const unavailable = !port.eligible;
  const label = unavailable ? "Closed" : n + "%";
  return (
    <button
      type="button"
      className={"br-dial" + (unavailable ? " closed" : "")}
      onClick={open}
      aria-description={
        port.name +
        " · " +
        (unavailable ? port.reason : n + "% quota remaining") +
        ". Open provider details"
      }
      title={
        port.name + " · " + (unavailable ? port.reason : n + "% remaining")
      }
    >
      <i className="br-wall" />
      <i className="br-wall mid" />
      <span className="br-ring">
        <span className="br-glass">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r="42"
              stroke="currentColor"
              strokeWidth=".45"
              fill="none"
            />
            {ticks}
            <path
              d="M17.83 77A42 42 0 0 1 9 41"
              fill="none"
              stroke="#bb4222"
              strokeWidth="2.7"
            />
            <g
              className="br-needle"
              style={{
                transform:
                  "rotate(" + ((unavailable ? 0 : n) * 2.6 - 130) + "deg)",
              }}
            >
              <path
                d="M49.5 10L46.8 55L48 63L52 63L53.2 55L50.5 10Z"
                fill="#1a303a"
              />
              <path d="M49.6 9L48 29H52L50.4 9Z" fill="#ed4c1b" />
            </g>
            <circle
              cx="50"
              cy="50"
              r="5"
              fill="#172630"
              stroke="#ab8d67"
              strokeWidth="1.4"
            />
            <circle cx="50" cy="50" r="1.7" fill="#e9c990" />
          </svg>
          <b>{label}</b>
        </span>
      </span>
      <span className="br-label">{port.name}</span>
    </button>
  );
}
function Radar({
  providers,
  planes,
  link,
  open,
}: {
  planes: Aircraft[];
  link: string;
  providers: Port[];
  open: () => void;
}) {
  const count = planes.filter((p) => p.status === null).length;
  return (
    <button
      className="br-radar"
      type="button"
      onClick={open}
      title="Open flight tracker"
    >
      <span className="br-scope">
        <span className="br-sweep" />
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <g stroke="currentColor" strokeWidth=".65" opacity=".52" fill="none">
            {[11, 22, 33, 44].map((r) => (
              <circle key={r} cx="50" cy="50" r={r} />
            ))}
            <path
              d="M50 0V100M0 50H100M15 15L85 85M15 85L85 15"
              strokeDasharray="2 2"
            />
          </g>
          <circle cx="50" cy="50" r="2" fill="#cdffe2" />
          {planes.map((p, i) => {
            const port = providers.findIndex(
              (a) => a.name === p.steps.at(-1)?.provider,
            );
            const [x, y] =
              port < 0
                ? [50, 50]
                : mark(
                    [243, 180, 117][port] + ((i % 3) - 1) * 8,
                    p.status === null ? 18 : 31 + (i % 3) * 4,
                  );
            return (
              <circle
                key={p.id}
                cx={x}
                cy={y}
                r="2.6"
                fill={
                  p.status === null
                    ? "#fff"
                    : p.status === 200
                      ? "#86ffb4"
                      : "#ffae60"
                }
              />
            );
          })}
        </svg>
      </span>
      <span className="br-radar-copy">
        <strong>
          Flight tracker <ArrowUpRight size={15} />
        </strong>
        <b>{count} in flight</b>
        <small>
          <i />
          {link}
        </small>
      </span>
    </button>
  );
}
function routeText(item: Signal) {
  return item.steps.map((a) => a.provider).join(" → ") || "No route";
}
export function Bridge({
  data,
  trace,
  planes,
  link,
  show,
  inspect,
  watch,
  still,
  playing,
}: {
  data: State;
  trace?: Trace;
  planes: Aircraft[];
  link: string;
  show: (name: string) => void;
  inspect: (t: Trace) => void;
  watch: (t: Trace) => void;
  still: boolean;
  playing: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDialogElement>(null);
  const [selection, select] = useState<Signal>();
  const [expanded, expand] = useState(false);
  const active = planes.filter((p) => p.status === null);
  const recent = planes.at(-1);
  const focus =
    playing && trace
      ? recorded(trace)
      : (active.at(-1) ?? recent ?? (trace && recorded(trace)));
  const stored = data.history.find((t) => t.id === selection?.id);
  const current =
    planes.find((p) => p.id === selection?.id) ??
    (stored ? recorded(stored) : selection);
  function open(t?: Signal) {
    select(t);
    log.current?.showModal();
  }
  useEffect(() => {
    const node = panel.current;
    if (!node) return;
    const mission = node.closest<HTMLElement>(".mission");
    if (!mission) return;
    const move = (e: PointerEvent) => {
      if (still || e.pointerType !== "mouse") return;
      const r = mission.getBoundingClientRect();
      mission.style.setProperty(
        "--lean",
        String((e.clientX - r.left) / r.width - 0.5),
      );
      mission.style.setProperty(
        "--pitch",
        String((e.clientY - r.top) / r.height - 0.5),
      );
    };
    function reset() {
      mission?.style.removeProperty("--lean");
      mission?.style.removeProperty("--pitch");
    }
    mission.addEventListener("pointermove", move);
    mission.addEventListener("pointerleave", reset);
    return () => {
      mission.removeEventListener("pointermove", move);
      mission.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [still]);
  useEffect(() => {
    const mission = panel.current?.closest(".mission");
    function detail(e: Event) {
      open((e as CustomEvent<Signal>).detail);
    }
    mission?.addEventListener("inspect-flight", detail);
    return () => mission?.removeEventListener("inspect-flight", detail);
  }, []);
  return (
    <>
      <div className="br-shell" ref={panel}>
        <div className="br-fascia">
          <i className="br-screws left" />
          <i className="br-screws right" />
          <Radar
            providers={data.providers}
            planes={planes}
            open={() => open()}
            link={link}
          />
          <fieldset className="br-bank" aria-label="Remaining quota">
            {data.providers.slice(0, 3).map((p) => (
              <Dial key={p.name} port={p} open={() => show(p.name)} />
            ))}
          </fieldset>
          <button
            type="button"
            className="br-lcd"
            onClick={() => open(focus)}
            aria-description={
              focus
                ? "Track " +
                  numberOf(focus.id) +
                  " · " +
                  routeText(focus) +
                  " · " +
                  flightState(focus)
                : "View flight log"
            }
          >
            <span className="br-id">
              {focus ? numberOf(focus.id) : "Flight log"}{" "}
              <ArrowUpRight size={14} />
            </span>
            <strong>{focus ? routeText(focus) : "Standing by"}</strong>
            <span className="br-result">
              {focus ? flightState(focus) : "No traffic"}{" "}
              {focus?.ms != null && <b>{focus.ms} ms</b>}
            </span>
          </button>
        </div>
      </div>
      <dialog
        ref={log}
        className="br-modal"
        aria-label="Flight tracker"
        onClose={() => {
          select(undefined);
          expand(false);
        }}
      >
        <header>
          <span>
            <Radio size={16} />{" "}
            {offline
              ? "Local preview"
              : data.mode === "demo"
                ? "Demo gateway"
                : "Live gateway"}{" "}
            · {link}
          </span>
          <button
            type="button"
            aria-label="Close tracker"
            onClick={() => log.current?.close()}
          >
            <X size={19} />
          </button>
        </header>
        {current ? (
          <div className="br-page">
            <button
              className="br-back"
              type="button"
              onClick={() => select(undefined)}
            >
              ← All flights
            </button>
            <h2>{numberOf(current.id)}</h2>
            <p className="br-code">{current.id}</p>
            <p className="br-summary">
              {flightState(current)}{" "}
              {current.ms != null ? " · " + current.ms + " ms" : ""}
            </p>
            <ol>
              {current.steps.map((s, i) => (
                <li key={s.provider + ":" + i}>
                  <span>0{i + 1}</span>
                  <strong>{s.provider}</strong>
                  <span>
                    {s.status
                      ? "HTTP " + s.status
                      : current.status === 499
                        ? "Interrupted"
                        : "Pending"}
                  </span>
                  <b>{s.ms != null ? s.ms + " ms" : "…"}</b>
                </li>
              ))}
            </ol>
            {!current.steps.length && (
              <p>No provider could accept this request.</p>
            )}
            {data.history
              .filter((row) => row.id === current.id)
              .map((row) => (
                <footer key={row.id}>
                  <button
                    type="button"
                    onClick={() => {
                      log.current?.close();
                      inspect(row);
                    }}
                  >
                    Decision details <ArrowUpRight size={16} />
                  </button>
                  {!!row.attempts.length && (
                    <button
                      type="button"
                      onClick={() => {
                        log.current?.close();
                        watch(row);
                      }}
                    >
                      <RotateCcw size={14} />
                      Replay route
                    </button>
                  )}
                </footer>
              ))}
          </div>
        ) : (
          <div className="br-page">
            <h2>Flight tracker</h2>
            <p>
              {active.length} in flight · {data.history.length} recent requests
            </p>
            {link === "Reconnecting" && (
              <p role="status">
                Connection interrupted. Last known status shown.
              </p>
            )}
            <div className="br-list">
              {[
                ...active.reverse(),
                ...data.history
                  .filter((t) => !active.some((a) => a.id === t.id))
                  .slice(0, expanded ? 50 : 8)
                  .map(recorded),
              ].map((t) => (
                <button key={t.id} type="button" onClick={() => select(t)}>
                  <span>{numberOf(t.id)}</span>
                  <strong>{routeText(t)}</strong>
                  <small>{flightState(t)}</small>
                  <ChevronRight size={15} />
                </button>
              ))}
              {data.history.length === 0 && !active.length && (
                <p>Send a request from Playground to see its flight here.</p>
              )}
            </div>
            {!expanded && data.history.length > 8 && (
              <button
                className="br-back"
                type="button"
                onClick={() => expand(true)}
              >
                Show all {data.history.length} flights
              </button>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
export function Waypoints({
  plane,
  hub,
  targets,
  names,
  still,
  offset = 0,
  replay = false,
}: {
  plane: Aircraft;
  hub: number[];
  targets: number[][];
  names: string[];
  still: boolean;
  offset?: number;
  replay?: boolean;
}) {
  const craft = useRef<HTMLButtonElement>(null);
  const drawn = useRef<SVGPathElement>(null);
  const origin = hub.join(" ");
  const path = plane.steps.reduce((acc, s, k) => {
    const dest = targets[names.indexOf(s.provider)];
    if (!dest) return acc;
    const [a, b] = k
      ? (targets[names.indexOf(plane.steps[k - 1].provider)] ?? hub)
      : hub;
    const [x, y] = dest;
    const bend = k ? 32 : 13 + (offset % 4) * 3;
    return (
      acc +
      " Q" +
      ((a + x) / 2 + (k ? 0 : x >= a ? 12 : -12)) +
      " " +
      (Math.min(b, y) - bend) +
      " " +
      x +
      " " +
      y
    );
  }, "M" + origin);
  useEffect(() => {
    const el = craft.current,
      line = drawn.current;
    if (!el || !line) return;
    const length = line.getTotalLength();
    if (length < 0.1) return;
    const stepCount = plane.steps.length;
    // Equal time per attempt, even when the second leg is much longer.
    const sample = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path",
    );
    const legs = path.split(" Q");
    const stops = [0];
    for (let n = 1; n < legs.length; n++) {
      sample.setAttribute("d", legs.slice(0, n + 1).join(" Q"));
      stops.push(sample.getTotalLength());
    }
    const elapsed = performance.now() - plane.since;
    const pending = plane.status === null;
    const span = replay ? 1900 : legDuration;
    const duration = stepCount * span;
    const steps = Array.from({ length: 65 }, (_, i) => {
      const q = i / 64;
      const progress = Math.min(
        q * stepCount,
        stepCount - (pending ? 0.13 : 0),
      );
      const idx = Math.min(Math.floor(progress), stops.length - 2);
      const pos = stops[idx] + (stops[idx + 1] - stops[idx]) * (progress - idx);
      const p = line.getPointAtLength(pos);
      const next = line.getPointAtLength(Math.min(length, pos + 0.25));
      const dx = next.x - p.x,
        dy = next.y - p.y;
      const flip = dx < 0 ? -1 : 1;
      const angle = 14 + (Math.atan2(dy * 0.45, Math.abs(dx)) * 180) / Math.PI;
      return {
        left: p.x + "%",
        top: p.y + "%",
        opacity: Math.min(1, 0.2 + 8 * q, pending ? 1 : 8 * (1 - q)),
        strokeDashoffset: String(1 - pos / length),
        visibility: !pending && i === 64 ? "hidden" : "visible",
        transform:
          "translate(-50%,-50%) scaleX(" +
          flip +
          ") rotate(" +
          angle +
          "deg) rotateX(" +
          Math.sin(q * 6) * 36 +
          "deg) scale(" +
          (1 - 0.4 * q) +
          ")",
      };
    });
    if (still) return;
    const anim = el.animate(steps, {
      duration,
      fill: "both",
      easing: "linear",
    });
    const trail = line.animate(
      steps.map((s) => ({ strokeDashoffset: s.strokeDashoffset })),
      { duration, fill: "both" },
    );
    anim.currentTime = trail.currentTime = Math.min(duration, elapsed);
    return () => {
      anim.cancel();
      trail.cancel();
    };
  }, [path, plane.since, plane.steps.length, plane.status, still, replay]);
  if (!plane.steps.length) return null;
  return (
    <div
      className={
        "br-way" + (plane.status && plane.status !== 200 ? " failed" : "")
      }
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={path} ref={drawn} pathLength={1} />
      </svg>
      {!still && (
        <button
          ref={craft}
          tabIndex={-1}
          type="button"
          aria-label={"Track flight " + numberOf(plane.id)}
          title={numberOf(plane.id) + " · " + routeText(plane)}
          onClick={(e) =>
            e.currentTarget
              .closest(".mission")
              ?.dispatchEvent(
                new CustomEvent("inspect-flight", { detail: plane }),
              )
          }
        >
          <Fold />
        </button>
      )}
    </div>
  );
}
