import { useRoutes } from "./Routes";
import { useRef, useState, useEffect, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Map as MapIcon,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Vista, Crossing, FlyButton } from "./air/Crossing";
import { Bridge, Waypoints } from "./Bridge";
import { useTraffic, recorded, type Aircraft } from "./traffic";
import { Fold } from "./air/Flight";
import type { State, Trace } from "./Console";
import { offline } from "./Landing";

const stamp = (t: number) =>
  new Date(t * 1000).toLocaleTimeString("en-GB", { hour12: false });
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
type Props = {
  refresh: () => Promise<void>;
  data: State;
  show: (name: string) => void;
  inspect: (trace: Trace) => void;
  action: ReactNode;
  small: boolean;
  resize: () => void;
  night: boolean;
  still: boolean;
  busy: boolean;
};

const position = (p: number[]) => ({ left: p[0] + "%", top: p[1] + "%" });
// Sample a cubic path once per flight. The plane banks according to the tangent.
function route(a: number[], b: number[], i: number) {
  const [x, y] = a,
    [u, v] = b;
  const [cx, cy, dx, dy] = [
    [x - 14, y + 11, u + 1, v - 18],
    [x + 22, y + 11, u + 7, v - 5],
    [x + 10, y - 8, u - 6, v - 6],
  ][i];
  return (
    "M" +
    x +
    " " +
    y +
    "C" +
    cx +
    " " +
    cy +
    " " +
    dx +
    " " +
    dy +
    " " +
    u +
    " " +
    v
  );
}
// Optional, local sound cues. Never create an AudioContext before a user opts in.
function RouteBell({ request, port }: { request: string; port: number }) {
  const sound = useRef<AudioContext | null>(null);
  const [on, enable] = useState(false);
  const [failed, fail] = useState(false);
  useEffect(
    () => () => {
      void sound.current?.close();
      sound.current = null;
    },
    [],
  );
  useEffect(() => {
    const context = sound.current;
    if (!context || !on || document.hidden) return;
    const start = context.currentTime;
    const pitch = [392, 493.88, 587.33][port] ?? 246.94;
    for (const [multiple, level] of [
      [1, 0.045],
      [2.01, 0.007],
      [3.04, 0.002],
    ]) {
      const note = context.createOscillator(),
        env = context.createGain();
      note.frequency.value = pitch * multiple;
      env.gain.setValueAtTime(0.00001, start);
      env.gain.exponentialRampToValueAtTime(level, start + 0.014);
      env.gain.exponentialRampToValueAtTime(0.00001, start + 0.72);
      note.connect(env);
      env.connect(context.destination);
      note.start(start);
      note.stop(start + 0.75);
      note.onended = () => {
        note.disconnect();
        env.disconnect();
      };
    }
  }, [request, port, on]);
  if (!window.AudioContext) return null;
  async function toggle() {
    const context = sound.current;
    if (context) {
      sound.current = null;
      enable(false);
      await context.close();
      return;
    }
    try {
      const audio = new AudioContext();
      sound.current = audio;
      await audio.resume();
      if (sound.current === audio) enable(true);
    } catch {
      fail(true);
      void sound.current?.close();
      sound.current = null;
    }
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={failed}
      className="bell"
      aria-label={failed ? "Route chimes unavailable" : "Route chimes"}
      title={
        on ? "Mute route chimes" : "Hear a different chime for each provider"
      }
      onClick={toggle}
    >
      {on ? <Volume2 size={17} /> : <VolumeX size={17} />}
    </button>
  );
}
function Ground({
  data,
  current,
  show,
  aircraft,
  still,
}: {
  data: State;
  current?: Trace;
  show: Props["show"];
  aircraft: Aircraft[];
  still: boolean;
}) {
  const field = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(
    () => matchMedia("(max-width:720px)").matches,
  );
  useEffect(() => {
    const q = matchMedia("(max-width:720px)");
    const resize = () => setNarrow(q.matches);
    q.addEventListener("change", resize);
    return () => q.removeEventListener("change", resize);
  }, []);
  const [aim, choose] = useState(-1);
  const [drag, move] = useState<number[]>();
  const start = useRef<number[]>([]);

  const providers = data.providers.slice(0, 3);
  const targets = narrow
    ? [
        [16, 63],
        [50, 82],
        [84, 63],
      ]
    : [
        [20, 68],
        [50, 87],
        [80, 68],
      ];
  const hub = narrow ? [50, 41] : [50, 45];
  const useRoute = current
    ? (current.selected ?? current.attempts.at(-1)?.provider)
    : providers.find((p) => p.eligible)?.name;
  const active = providers.findIndex((p) => p.name === useRoute);
  const idx = aim >= 0 && aim < providers.length ? aim : active;
  function coordinates(e: React.PointerEvent) {
    const box = field.current?.getBoundingClientRect();
    if (!box) return { point: hub, pick: 0 };
    const point = [
      clamp((100 * (e.clientX - box.left)) / box.width, -3, 103),
      clamp((100 * (e.clientY - box.top)) / box.height, -3, 103),
    ];
    const distances = targets
      .slice(0, providers.length)
      .map(([x, y]) =>
        Math.hypot((point[0] - x) * box.width, (point[1] - y) * box.height),
      );
    return { point, pick: distances.indexOf(Math.min(...distances)) };
  }
  function open(i: number) {
    const p = providers[Math.max(0, i)];
    if (p) show(p.name);
  }
  return (
    <section
      className="airspace"
      aria-label="Provider routes. Positions are illustrative."
    >
      <div className="over-valley" ref={field}>
        <svg
          className="route-arcs"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <path
            className="slipstream"
            d={
              narrow
                ? "M-3 32 C17 33 5 48 22 48 C42 48 24 29 20 39 C17 49 38 41 49 39"
                : "M-1 22 C12 24 8 49 30 49 C48 49 34 24 29 37 C24 51 43 42 50 40"
            }
          />
          {idx >= 0 && !aircraft.length && (
            <path
              key={current?.id}
              className="dispatch-path"
              d={route(hub, targets[idx], idx)}
            />
          )}
          {drag && idx >= 0 && (
            <path
              className="drop-line"
              d={"M" + drag.join(" ") + " L" + targets[idx].join(" ")}
            />
          )}
        </svg>
        {!drag &&
          aircraft
            .slice(-12)
            .map((plane, i) => (
              <Waypoints
                key={plane.id}
                plane={plane}
                hub={hub}
                targets={targets}
                names={providers.map((p) => p.name)}
                offset={Number.parseInt(plane.id.slice(-2), 16) || i}
                still={still}
                replay={plane.replay}
              />
            ))}
        <div className="hub-name" aria-hidden="true" style={position(hub)}>
          Drag to inspect
        </div>
        <button
          type="button"
          className={"paper-hud" + (drag ? " held" : "")}
          style={position(drag ?? hub)}
          aria-label={
            "Inspect " +
            (providers[idx]?.name ?? "route") +
            ". Drag to a provider or use arrow keys and Enter."
          }
          title="Drag to a provider or use arrow keys and Enter"
          onPointerDown={(e) => {
            if (e.button === 0) {
              start.current = [e.clientX, e.clientY];
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => {
            if (
              !e.currentTarget.hasPointerCapture(e.pointerId) ||
              !start.current.length
            )
              return;
            if (
              !drag &&
              Math.hypot(
                e.clientX - start.current[0],
                e.clientY - start.current[1],
              ) < 4
            )
              return;
            const { point, pick } = coordinates(e);
            choose(pick);
            move(point);
          }}
          onLostPointerCapture={() => {
            move(undefined);
            start.current = [];
          }}
          onPointerUp={(e) => {
            if (
              start.current.length &&
              e.currentTarget.hasPointerCapture(e.pointerId)
            ) {
              open(drag ? coordinates(e).pick : idx);
              move(undefined);
              choose(-1);
            }
          }}
          onClick={(e) => {
            if (e.detail === 0) open(idx);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              start.current = [];
              move(undefined);
              choose(-1);
              return;
            }
            if (
              ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(
                e.key,
              ) &&
              providers.length
            ) {
              e.preventDefault();
              choose(
                (idx +
                  providers.length +
                  (["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1)) %
                  providers.length,
              );
            }
          }}
          onBlur={() => {
            if (!drag) choose(-1);
          }}
        >
          <Fold />
        </button>
        {providers.map((p, i) => (
          <button
            type="button"
            key={p.name}
            className={
              "station port-" +
              i +
              (i === idx ? " hot" : "") +
              (!p.eligible ? " out" : "")
            }
            style={position(targets[i])}
            onClick={() => open(i)}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse" && !drag) choose(i);
            }}
            onPointerLeave={() => {
              if (!drag) choose(-1);
            }}
            onFocus={() => choose(i)}
            onBlur={() => choose(-1)}
          >
            <i className="beacon" />
            <span className="radio-mast" />
            <span className="route-tag">
              <b>{p.name}</b>
              <span>
                {p.eligible
                  ? Math.round(p.headroom * 100) + "% left"
                  : "Offline"}
              </span>
              <ArrowUpRight size={14} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function describe(t: Trace) {
  return (
    (t.selected ?? t.attempts.at(-1)?.provider ?? "No route") +
    " · " +
    t.ms +
    " ms · HTTP " +
    t.status
  );
}
export function Airfield({
  refresh,
  data,
  show,
  inspect,
  action,
  resize,
  night,
  small,
  still,
  busy,
}: Props) {
  const { planes, link } = useTraffic(refresh);
  const [replay, replayFlight] = useState<Aircraft>();
  useEffect(() => {
    if (!replay) return;
    const id = window.setTimeout(
      () => replayFlight(undefined),
      replay.steps.length * 1900 + 700,
    );
    return () => window.clearTimeout(id);
  }, [replay]);
  const [flight, fly] = useState<{ trace?: Trace }>();
  const logs = data.history.slice(0, 50).reverse();
  const end = logs.length - 1;
  const [id, point] = useState<string>();
  const [playing, play] = useState(false);
  const cursor = logs.findIndex((t) => t.id === id);
  const index = cursor < 0 ? end : cursor;
  const [recordFlight, setFlight] = useState<Aircraft>();
  const trace = logs[index];
  const recent =
    replay ?? recordFlight ?? (playing || id ? undefined : planes.at(-1));
  const { visible, switcher } = useRoutes(
    data,
    recent?.steps.map((s) => s.provider) ??
      trace?.attempts.map((a) => a.provider),
  );
  const minimum = Math.min(...logs.map((t) => t.ms));
  const spread = Math.max(...logs.map((t) => t.ms)) - minimum;
  const next = logs[index + 1]?.id;
  useEffect(() => {
    if (playing && trace)
      setFlight((prev) =>
        prev?.id === trace.id
          ? prev
          : { ...recorded(trace), since: performance.now() },
      );
    else setFlight(undefined);
  }, [trace, playing]);
  const active = data.providers.filter((p) => p.eligible).length;
  useEffect(() => {
    if (busy) {
      play(false);
      replayFlight(undefined);
      point(undefined);
    }
  }, [busy]);
  useEffect(() => {
    if (still) play(false);
  }, [still]);
  useEffect(() => {
    if (!playing) return;
    if (!next) {
      play(false);
      return;
    }
    const timer = setTimeout(() => point(next), 1350);
    return () => clearTimeout(timer);
  }, [playing, next]);
  function watch(row: Trace) {
    play(false);
    point(row.id);
    const now = performance.now();
    replayFlight({ ...recorded(row), since: now, replay: true });
  }
  function seek(n: number) {
    replayFlight(undefined);
    play(false);
    point(n === end ? undefined : logs[n]?.id);
  }
  function details() {
    play(false);
    inspect(trace);
  }
  return (
    <>
      {flight && (
        <Crossing
          trace={flight.trace}
          night={night}
          still={still}
          exit={() => fly(undefined)}
          details={() => {
            const record = flight.trace;
            fly(undefined);
            if (record) inspect(record);
          }}
        />
      )}
      {!small && switcher}
      <section className="airfield" aria-label="Gateway overview">
        <div className={small ? "mission" : "mission cockpit"}>
          {!small && <Vista night={night} still={still} covered={!!flight} />}
          {!small && (
            <div className="br-canopy" aria-hidden="true">
              <i />
              <i />
            </div>
          )}
          <div className="dispatch">
            <div className="telemetry">
              <Radio size={16} />
              <span className="overline-wide">
                {replay
                  ? "Route replay"
                  : offline
                    ? "Offline simulation"
                    : data.mode === "demo"
                      ? "Demo gateway"
                      : "Live gateway"}
              </span>
              <span className="overline-small">
                {replay
                  ? "Route replay"
                  : offline
                    ? "Offline demo"
                    : data.mode === "demo"
                      ? "Demo mode"
                      : "Live · billable"}
              </span>
            </div>
            <h1>
              Flight <em>deck.</em>
            </h1>
          </div>
          {!small && (
            <Bridge
              data={visible}
              trace={trace}
              planes={planes}
              link={link}
              inspect={inspect}
              show={show}
              watch={watch}
              still={still}
              playing={playing || !!replay}
            />
          )}
          {!small && (
            <Ground
              data={visible}
              current={trace}
              aircraft={
                replay ? [replay] : recordFlight ? [recordFlight] : planes
              }
              still={still}
              show={(name) => {
                play(false);
                show(name);
              }}
            />
          )}
          <div className="ground-bar">
            <div className="brief">
              <i className={active ? "" : "off"} />
              {active} of {data.providers.length} routes available{" "}
              <span>/</span>
              <a href="#settings">
                {data.policy.priority}
                <ArrowUpRight size={14} />
              </a>
            </div>
            <div className="launch">
              {!small && (
                <FlyButton
                  launch={() => {
                    play(false);
                    fly({ trace });
                  }}
                />
              )}
              {action}
            </div>
            <div className="airfield-links">
              <a href="#map" aria-label="Open route map">
                <MapIcon size={16} />
                Route map
              </a>
              <button
                type="button"
                className="to-report"
                aria-expanded={!small}
                aria-label={small ? "Show landscape" : "Traffic report"}
                onClick={() => {
                  play(false);
                  resize();
                }}
              >
                {small ? "Show landscape" : "Traffic report"}{" "}
                <ArrowDown size={17} />
              </button>
            </div>
          </div>
        </div>
        {!small && (
          <section className="recorder" aria-label="Flight recorder">
            <div className="rec-caption">
              <h2>Flight recorder</h2>
              <span>
                {trace
                  ? String(index + 1).padStart(2, "0") +
                    " / " +
                    logs.length +
                    " requests"
                  : "No requests yet"}
              </span>
            </div>
            {trace ? (
              <>
                <div className="rec-controls">
                  <button
                    type="button"
                    disabled={!index || busy}
                    onClick={() => seek(index - 1)}
                    aria-label="Previous request"
                  >
                    <SkipBack size={17} />
                  </button>
                  <button
                    className="rec-play"
                    type="button"
                    disabled={busy || end < 1}
                    aria-label={
                      playing ? "Pause replay" : "Play request history"
                    }
                    title="Replay recorded routes without sending traffic"
                    onClick={() => {
                      if (!playing && index === end) point(logs[0].id);
                      play(!playing);
                    }}
                  >
                    {playing ? (
                      <Pause size={17} fill="currentColor" />
                    ) : (
                      <Play size={17} fill="currentColor" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!next || busy}
                    onClick={() => seek(index + 1)}
                    aria-label="Next request"
                  >
                    <SkipForward size={17} />
                  </button>
                  <RouteBell
                    request={trace.id}
                    port={data.providers.findIndex(
                      (p) =>
                        p.name ===
                        (trace.selected ?? trace.attempts.at(-1)?.provider),
                    )}
                  />
                </div>
                <div
                  className="wave-track"
                  title="Relative latency · drag to select a request and press Enter for details"
                >
                  <div className="wave" aria-hidden="true">
                    {logs.map((t, i) => (
                      <i
                        key={t.id}
                        className={
                          i === index ? "at" : i < index ? "heard" : ""
                        }
                        style={{
                          height:
                            (spread
                              ? 18 + (79 * (t.ms - minimum)) / spread
                              : 60) + "%",
                        }}
                      />
                    ))}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={end}
                    value={index}
                    step={1}
                    disabled={busy || !end}
                    aria-label="Recorded request"
                    aria-valuetext={
                      index +
                      1 +
                      " of " +
                      logs.length +
                      ", " +
                      stamp(trace.created) +
                      ", " +
                      describe(trace)
                    }
                    onChange={(e) => seek(+e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        details();
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="rec-detail"
                  title="Inspect routing decision"
                  onClick={details}
                >
                  <span>
                    <b>
                      {trace.selected ??
                        trace.attempts.at(-1)?.provider ??
                        "Blocked"}
                    </b>{" "}
                    · {trace.ms} ms
                  </span>
                  <span>
                    {stamp(trace.created)} · HTTP {trace.status}
                  </span>
                  <ArrowUpRight size={18} />
                </button>
              </>
            ) : (
              <p>
                {data.mode === "demo"
                  ? "Run demo traffic to replay your first routes."
                  : "Send a request to see its route here."}
              </p>
            )}
          </section>
        )}
      </section>
    </>
  );
}
