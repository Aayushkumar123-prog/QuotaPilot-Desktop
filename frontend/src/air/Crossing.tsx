import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  Sun,
  Moon,
  Pause,
  Play,
  RotateCcw,
  VolumeX,
  Volume2,
  Plane,
} from "lucide-react";
import type { Trace } from "../Console";
import { Field } from "./Field";
import { atmosphere } from "./Atmosphere";
import { glider, soundscape } from "./Glider";
import { gates, distance } from "./Relief";

const clip = (a: number) => Math.min(1, Math.max(-1, a));
const duration = 18;
const stopAt = gates.map((z) => z / distance);
function prepare(node: HTMLCanvasElement) {
  try {
    return atmosphere(node);
  } catch {
    return null;
  }
}
export function Vista({
  night,
  still,
  covered,
}: {
  night: boolean;
  still: boolean;
  covered: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const prefs = useRef({ night, still, covered });
  useLayoutEffect(() => {
    prefs.current = { night, still, covered };
  }, [night, still, covered]);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const renderer = prepare(node);
    if (!renderer) return;
    const { software } = renderer;
    let visible = true,
      frame = 0,
      last = 0,
      t = 0,
      prevNight = +prefs.current.night,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      dirty = true,
      shown = false;
    let arrival = +(!prefs.current.still && !!node.closest(".arriving"));
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    seen.observe(node);
    const size = new ResizeObserver(() => {
      dirty = true;
    });
    size.observe(node);
    function pan(e: PointerEvent) {
      if (
        e.pointerType === "mouse" &&
        !prefs.current.still &&
        !prefs.current.covered &&
        visible
      ) {
        tx = clip((e.clientX / innerWidth) * 2 - 1);
        ty = clip(1 - (e.clientY / innerHeight) * 2);
      }
    }
    function step(now: number) {
      if (!node || !renderer) return;
      frame = requestAnimationFrame(step);
      const { still, night, covered } = prefs.current;
      if (!visible || covered || document.hidden) return;
      const delta = now - last;
      const switching = prevNight !== +night;
      if (
        !dirty &&
        ((still && !switching) || (delta < (software ? 140 : 34) && !switching))
      )
        return;
      last = now;
      const dt = Math.min(0.2, delta / 1000);
      if (!still) t += dt;
      x += (tx - x) * Math.min(1, dt * 3.2);
      y += (ty - y) * Math.min(1, dt * 3.2);
      prevNight = still
        ? +night
        : prevNight + (+night - prevNight) * Math.min(1, dt * 5);
      if (Math.abs(prevNight - +night) < 0.01) prevNight = +night;
      if (!node.closest(".arriving"))
        arrival = still ? 0 : Math.max(0, arrival - dt * 0.55);
      renderer.paint(
        t,
        prevNight,
        null,
        x,
        y,
        arrival ** 3,
        software && !still ? 0.86 : 1,
      );
      if (!shown) {
        node.classList.add("lit");
        shown = true;
      }
      dirty = false;
    }
    const lost = () => {
      node.classList.remove("lit");
      cancelAnimationFrame(frame);
    };
    node.addEventListener("webglcontextlost", lost);
    window.addEventListener("pointermove", pan, { passive: true });
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      renderer.release();
      size.disconnect();
      seen.disconnect();
      window.removeEventListener("pointermove", pan);
      node.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  return (
    <div className="vista" aria-hidden="true">
      <Field night={night} />
      <canvas ref={canvas} className="vista-art" />
    </div>
  );
}
export function FlyButton({ launch }: { launch: () => void }) {
  return (
    <button
      className="scenic-link"
      type="button"
      onClick={launch}
      aria-haspopup="dialog"
    >
      <Plane size={17} aria-hidden="true" />
      <span>Fly route</span>
    </button>
  );
}
function captions(trace?: Trace) {
  if (!trace)
    return [
      [
        "Departure",
        "Alpine crossing",
        "Explore the valley without sending a request.",
      ],
      [
        "01 / The railway",
        "Over the viaduct",
        "Follow the river through the pass.",
      ],
      [
        "02 / High country",
        "Into the peaks",
        "Try steering with your arrow keys.",
      ],
      [
        "03 / Arrival",
        "Across the lake",
        "Run demo traffic to follow a recorded request.",
      ],
    ];
  const chosen = trace.selected ?? trace.attempts.at(-1)?.provider;
  const chain = trace.attempts.map((a) => a.provider);
  const ok = trace.status >= 200 && trace.status < 300;
  const options = trace.attempts[0]?.candidates ?? trace.blocked ?? [];
  const ready = options.filter((c) => c.eligible).length;
  return [
    [
      "Departure",
      "Cleared for flight.",
      trace.model + " · " + trace.estimate + " estimated tokens",
    ],
    [
      "01 / Route selection",
      options.length
        ? ready + " of " + options.length + " routes open."
        : "Route check",
      options.length
        ? options
            .map((v) => v.name + (v.eligible ? "" : " (unavailable)"))
            .join("  ·  ")
        : "No provider scores recorded",
    ],
    [
      "02 / Dispatch",
      chosen ? "Via " + chosen + "." : "No route.",
      chain.length > 1
        ? chain.join(" → ")
        : chain.length
          ? "One attempt · " + trace.attempts[0].ms + " ms"
          : "No upstream attempt",
    ],
    [
      "03 / Arrival",
      ok ? "Delivered." : chosen ? "Request failed" : "Blocked",
      trace.ms +
        " ms · HTTP " +
        trace.status +
        (trace.usage ? " · " + trace.usage.total_tokens + " tokens" : ""),
    ],
  ];
}
type FlightProps = {
  night: boolean;
  still: boolean;
  trace?: Trace;
  exit: () => void;
  details: () => void;
};
export function Crossing({ night, still, trace, exit, details }: FlightProps) {
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    paper = useRef<HTMLCanvasElement>(null);
  const audio = useRef<ReturnType<typeof soundscape> | null>(null);
  const [dusk, setDusk] = useState(night);
  const [playing, play] = useState(!still);
  const [sound, listen] = useState(false),
    [unsupported, disable] = useState(false);
  const [fraction, setFraction] = useState(0);
  const [fallback, setFallback] = useState(false);
  const state = useRef({
    p: 0,
    tx: 0,
    ty: 0,
    playing: !still,
    dusk: night,
    rev: 0,
  });
  const stage = stopAt.filter((t) => fraction >= t).length;
  const cards = captions(trace),
    [number, title, summary] = cards[stage];
  function seek(n: number) {
    const a = state.current;
    a.p = Math.min(1, Math.max(0, n));
    a.rev++;
    setFraction(a.p);
  }
  function start(next: boolean) {
    if (next && state.current.p >= 1) seek(0);
    state.current.playing = next;
    state.current.rev++;
    play(next);
  }
  function steer(x: number, y: number) {
    const a = state.current;
    a.tx = clip(x);
    a.ty = clip(y);
    a.rev++;
  }
  useLayoutEffect(() => {
    const root = dialog.current;
    if (!root) return;
    root.showModal();
    return () => root.close();
  }, []);
  useEffect(() => {
    const node = canvas.current,
      plane = paper.current;
    if (!node || !plane) return;
    let renderer = prepare(node);
    const draw = glider(plane);
    const a = state.current;
    let last = 0,
      frame = 0,
      x = 0,
      y = 0,
      bank = 0,
      rev = -1,
      quality = renderer?.software ? 0.72 : 1;
    let lighting = +a.dusk;
    const lost = () => {
      renderer = null;
      setFallback(true);
      a.rev++;
    };
    if (!renderer) lost();
    node.addEventListener("webglcontextlost", lost);
    const size = new ResizeObserver(() => {
      a.rev++;
    });
    size.observe(plane);
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      const moving = a.playing;
      const dirty = rev !== a.rev;
      if (!moving && !dirty) {
        last = now;
        return;
      }
      rev = a.rev;
      const delta = last ? Math.min((now - last) / 1000, 0.14) : 0;
      last = now;
      if (moving && delta) {
        a.p = Math.min(1, a.p + delta / duration);
        setFraction(a.p);
        if (a.p >= 1) {
          a.playing = false;
          play(false);
        }
      }
      const smooth = moving ? Math.min(1, delta * 5) : 1;
      lighting +=
        (+a.dusk - lighting) * (moving ? Math.min(1, delta * 3.6) : 1);
      bank += (clip((a.tx - x) * 3) - bank) * smooth;
      x += (a.tx - x) * smooth;
      y += (a.ty - y) * smooth;
      if (moving && delta > 0.061 && renderer) {
        quality = Math.max(renderer.software ? 0.57 : 0.72, quality - 0.04);
      }
      renderer?.paint(
        a.p * duration,
        lighting,
        a.p,
        x,
        y,
        0,
        moving && a.p < 1 ? quality : 1,
      );
      draw?.(a.p, x, y, bank, lighting);
      if (moving) audio.current?.tick(a.p, bank);
    }
    function hide() {
      if (document.hidden) {
        a.playing = false;
        play(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      renderer?.release();
      audio.current?.close();
      audio.current = null;
      node.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => {
    if (sound && playing) {
      try {
        audio.current ??= soundscape();
      } catch {
        disable(true);
        listen(false);
      }
    } else {
      audio.current?.close();
      audio.current = null;
    }
  }, [sound, playing]);
  const ended = fraction === 1;
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (
      e.pointerType !== "mouse" &&
      !e.currentTarget.hasPointerCapture(e.pointerId)
    )
      return;
    const rect = e.currentTarget.getBoundingClientRect();
    steer(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    );
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Alpine flight"
      aria-describedby="controls-tip"
      className={"scenic" + (dusk ? " night" : "") + (playing ? "" : " frozen")}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.code === "Space" && e.target === e.currentTarget) {
          e.preventDefault();
          start(!playing);
        }
        const a = state.current;
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          steer(
            a.tx +
              (e.key === "ArrowLeft"
                ? -0.24
                : e.key === "ArrowRight"
                  ? 0.24
                  : 0),
            a.ty +
              (e.key === "ArrowDown" ? -0.22 : e.key === "ArrowUp" ? 0.22 : 0),
          );
        } else if (e.key === "Home") {
          e.preventDefault();
          steer(0, 0);
        }
      }}
    >
      {fallback ? (
        <div
          className="alternate"
          style={{ transform: "scale(" + (1 + 0.19 * fraction) + ")" }}
        >
          <Field night={dusk} />
        </div>
      ) : null}
      <canvas ref={canvas} className="crossing-world" hidden={fallback} />
      <canvas
        ref={paper}
        className="crossing-paper"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onPointerLeave={() => steer(0, 0)}
      />
      <header className="scenic-head">
        <button
          type="button"
          onClick={exit}
          aria-label="Exit flight and return to Flight deck"
        >
          <ArrowLeft size={19} />
          Flight deck
        </button>
        <span>{trace ? "Request replay" : "Scenic flight"}</span>
        <div>
          {window.AudioContext && !unsupported ? (
            <button
              type="button"
              aria-label="Flight sound"
              title="Wind and music"
              aria-pressed={sound}
              onClick={() => listen(!sound)}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={dusk ? "Fly in daylight" : "Fly at night"}
            onClick={() => {
              state.current.dusk = !dusk;
              state.current.rev++;
              setDusk(!dusk);
            }}
          >
            {dusk ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <section className="scenic-copy" key={number} aria-live="polite">
        <small>{number}</small>
        <h2>{title}</h2>
        <p>{summary}</p>
      </section>
      <section className="scenic-strip" aria-label="Flight controls">
        <div className="scenic-help">
          <span id="controls-tip">
            {ended
              ? "Flight complete"
              : fallback
                ? "Illustrated flight · Arrow keys to steer"
                : "Steer with your pointer or arrow keys"}
          </span>
          {trace ? (
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                details();
              }}
            >
              Request details <ArrowUpRight size={17} />
            </button>
          ) : (
            <button type="button" onClick={exit}>
              Return to deck <ArrowUpRight size={17} />
            </button>
          )}
        </div>
        <div className="flight-tape">
          <button
            type="button"
            aria-label={
              ended ? "Replay flight" : playing ? "Pause flight" : "Play flight"
            }
            onClick={() => start(!playing)}
          >
            {ended ? (
              <RotateCcw />
            ) : playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
          </button>
          <div className="flight-rail">
            <i style={{ width: 100 * fraction + "%" }} />
            {stopAt.map((t, i) => (
              <b
                key={t}
                style={{ left: t * 100 + "%" }}
                className={stage > i ? "visited" : ""}
              />
            ))}
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(fraction * 1000)}
              aria-label="Flight position"
              aria-valuetext={number + " · " + Math.round(fraction * 100) + "%"}
              onChange={(e) => {
                start(false);
                seek(+e.currentTarget.value / 1000);
              }}
            />
          </div>
          <span>
            {String(Math.floor(fraction * duration)).padStart(2, "0")} / 18s
          </span>
        </div>
      </section>
    </dialog>
  );
}
