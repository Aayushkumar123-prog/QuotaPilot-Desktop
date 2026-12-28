import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  Send,
  RotateCcw,
  Pause,
  Play,
  CircleCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Opening } from "./air/Opening";
import { Flight, Fold } from "./air/Flight";
import { Approach } from "./air/Approach";
import { appendDiversion } from "./preview";
import day from "./air/takeoff.webp";
import night from "./air/afterdark.webp";

const incoming = "M-6 61 C14 66 22 36 10 39 C-2 44 13 60 35 51";
const initial = "M35 51 C53 44 56 23 76 33";
const backup =
  "M76 33 C97 39 92 57 76 54 C62 52 56 40 48 50 C36 67 59 81 79 71";
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (u: number) => u * u * (3 - 2 * u);
const end = 6800;
const steps = [0, 1960, 3650, end];
const phaseAt = (t: number) =>
  t === 0 ? 0 : t < 1960 ? 1 : t < 3650 ? 2 : t < end ? 3 : 4;
const lines = [
  [
    "A change",
    "of course.",
    "Send a test request. See what happens when your first AI provider hits its limit.",
  ],
  ["Off to", "Groq.", "Groq has the most room. It gets the first try."],
  ["A rate", "limit.", "Groq hit its limit (429). Finding another route…"],
  [
    "Bound for",
    "Gemini.",
    "Gemini has room. QuotaPilot retries automatically.",
  ],
  [
    "Request",
    "delivered.",
    "Groq hit its limit. Gemini answered on the second attempt. You sent one request.",
  ],
];
function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
let firstArrival = !location.hash || location.hash === "#detour";
export function Diversion() {
  const [intro, setIntro] = useState(() => firstArrival && !reduced());
  const finishIntro = useCallback(() => setIntro(false), []);
  useEffect(() => {
    firstArrival = false;
  }, []);
  const [quiet, setQuiet] = useState(reduced),
    [phase, setPhase] = useState(0),
    [playing, setPlaying] = useState(false),
    [sound, setSound] = useState(false);
  const paper = useRef<HTMLButtonElement>(null),
    root = useRef<HTMLElement>(null);
  const first = useRef<SVGPathElement>(null),
    second = useRef<SVGPathElement>(null);
  const t = useRef(0),
    active = useRef(false),
    part = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const grab = useRef({ x: 0, y: 0, down: false, dragged: false });
  function note(tone: number, delay = 0) {
    const ctx = audio.current;
    if (ctx?.state !== "running") return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      at = ctx.currentTime + delay;
    osc.frequency.value = tone;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.065, at + 0.024);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.56);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.58);
  }
  function toggleSound() {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
      setSound(false);
      return;
    }
    const ctx = new AudioContext();
    audio.current = ctx;
    setSound(true);
    void ctx.resume().then(() => note(554));
  }
  function run(on: boolean) {
    active.current = on;
    setPlaying(on);
  }
  function render(at: number) {
    const air = paper.current,
      screen = root.current,
      a = first.current,
      b = second.current;
    if (!air || !screen || !a || !b) return;
    const next = phaseAt(at);
    if (next !== part.current) {
      if (next === 4) {
        appendDiversion();
        note(554);
        note(830, 0.15);
      } else if (next === 2) {
        note(330);
        note(246, 0.12);
      } else if (next) note(next === 3 ? 493 : 440);
      part.current = next;
      setPhase(next);
    }
    const legA = ease(clamp(at / 1960)),
      legB = ease(clamp((at - 3650) / 3000));
    const route = legB > 0 ? b : a;
    const travel = legB > 0 ? legB : legA;
    const length = route.getTotalLength();
    const v = route.getPointAtLength(length * travel),
      prev = route.getPointAtLength(Math.max(0, length * travel - 0.16)),
      fwd = route.getPointAtLength(Math.min(length, length * travel + 0.16));
    const raw =
      (Math.atan2(
        (fwd.y - prev.y) * (air.parentElement?.clientHeight ?? 1),
        (fwd.x - prev.x) * (air.parentElement?.clientWidth ?? 1),
      ) *
        180) /
      Math.PI;
    const angle =
      (raw + 14 + (legB > 0.34 && raw < 0 && legB < 0.78 ? 360 : 0)) *
      clamp(at / 400);
    air.style.left = v.x + "%";
    air.style.top = v.y + "%";
    const scale =
      1 - 0.68 * ease(clamp(at / 1650)) + 0.12 * Math.sin(legB * Math.PI);
    air.style.transform =
      "translate(-50%,-50%) rotate(" + angle + "deg) scale(" + scale + ")";
    a.style.strokeDashoffset = String(1 - legA);
    b.style.strokeDashoffset = String(1 - legB);
    screen.style.setProperty("--done", String(at / end));
    t.current = at;
  }
  function seek(at: number) {
    run(false);
    render(at);
  }
  function launch() {
    // Cancel any pending focus scroll on this sticky stage before it can start
    // the runway transition. Wheel, drag and keyboard scrolling still work.
    window.scrollTo({ top: window.scrollY, behavior: "instant" });
    if (t.current === end) {
      seek(0);
      return;
    }
    if (quiet) {
      seek(end);
      return;
    }
    if (t.current === 0) render(1);
    run(!active.current);
  }
  // Motion uses the route's tangent. The timeline also runs backwards when seeking.
  useEffect(() => {
    let frame = 0,
      last = 0;
    function tick(now: number) {
      if (active.current && !document.hidden) {
        render(
          Math.min(end, t.current + (last ? Math.min(85, now - last) : 0)),
        );
        if (t.current >= end) run(false);
      }
      last = now;
      if (active.current) frame = requestAnimationFrame(tick);
    }
    if (playing) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    function finish(e: Event) {
      if (
        (e as CustomEvent<boolean>).detail &&
        t.current > 0 &&
        t.current < end
      )
        seek(end);
    }
    window.addEventListener("prepare-deck", finish);
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      setQuiet(pref.matches);
      if (pref.matches) {
        run(false);
        finishIntro();
      }
    };
    const resize = () => render(t.current);
    pref.addEventListener("change", change);
    window.addEventListener("resize", resize);
    render(0);
    return () => {
      window.removeEventListener("prepare-deck", finish);
      pref.removeEventListener("change", change);
      window.removeEventListener("resize", resize);
      void audio.current?.close();
    };
  }, [finishIntro]);
  function depart() {
    if (t.current > 0 && t.current < end) seek(end);
    if (quiet) location.hash = "console";
    else window.dispatchEvent(new Event("depart"));
  }
  const label =
    phase === 0
      ? "Send test request"
      : phase === 4
        ? "Replay"
        : playing
          ? "Pause flight"
          : "Resume flight";
  const [one, two, body] = lines[phase];
  return (
    <main className={"dt" + (quiet ? " instant" : "")} data-step={phase}>
      <div className="direct" inert={intro}>
        <section
          className="air-hero"
          ref={root}
          aria-label="QuotaPilot routing demonstration"
        >
          <Approach paused={quiet} />
          <div className="print-scene" aria-hidden="true">
            <img src={day} draggable={false} alt="" fetchPriority="high" />
            <img src={night} draggable={false} alt="" />
          </div>
          <header>
            <a
              href="#home"
              className="dt-brand"
              aria-label="QuotaPilot, Alpine Express home"
            >
              QuotaPilot
            </a>
            <div className="dt-tools">
              <button
                type="button"
                className="dt-intro"
                aria-label="Replay intro"
                title="Replay intro"
                onClick={() => {
                  seek(0);
                  window.scrollTo({ top: 0, behavior: "instant" });
                  setIntro(true);
                }}
              >
                <RotateCcw />
                <span>Intro</span>
              </button>
              {typeof AudioContext !== "undefined" && (
                <button
                  type="button"
                  aria-label="Flight chimes"
                  aria-pressed={sound}
                  onClick={toggleSound}
                >
                  {sound ? <Volume2 /> : <VolumeX />}
                </button>
              )}
              <button className="dt-enter" type="button" onClick={depart}>
                Enter cockpit <ArrowUpRight />
              </button>
            </div>
          </header>
          <div className="dt-copy">
            <div className="dt-kicker">
              <i /> Interactive demo
            </div>
            <div aria-live="polite" aria-atomic="true">
              <div className="caption-swap" key={phase}>
                <h1>
                  {one}
                  <br />
                  <em>{two}</em>
                </h1>
                <p>{body}</p>
              </div>
            </div>
            <div className="dt-actions">
              <button
                className="send-flight"
                type="button"
                onClick={() => {
                  if (phase === 4) depart();
                  else launch();
                }}
              >
                {phase === 4 ? "View in cockpit" : label}
                {phase === 0 ? (
                  <Send />
                ) : phase === 4 ? (
                  <ArrowUpRight />
                ) : playing ? (
                  <Pause />
                ) : (
                  <Play />
                )}
              </button>
              {phase !== 0 && (
                <button
                  type="button"
                  aria-label="Restart demonstration"
                  className="dt-again"
                  onClick={() => {
                    seek(0);
                    if (!quiet) {
                      render(1);
                      run(true);
                    }
                  }}
                >
                  <RotateCcw />
                </button>
              )}
            </div>
          </div>
          <div className="dt-sky">
            <svg
              className="dt-route"
              aria-hidden="true"
              viewBox="0 0 100 100"
              fill="none"
              preserveAspectRatio="none"
            >
              <path className="entry-trail" d={incoming} />
              <path
                className="dt-path"
                ref={first}
                pathLength={1}
                d={initial}
              />
              <path
                className="dt-path"
                ref={second}
                pathLength={1}
                d={backup}
              />
            </svg>
            <span className="dt-stop dt-first" aria-hidden="true">
              <b>Groq</b> {phase >= 2 ? "429" : "01"}
            </span>
            <span className="dt-stop dt-last" aria-hidden="true">
              <b>Gemini</b> {phase === 4 ? "200" : "02"}
            </span>
            <button
              ref={paper}
              type="button"
              className="dt-plane"
              aria-label={
                phase === 4
                  ? "Return to start"
                  : phase === 0
                    ? "Launch paper plane"
                    : label
              }
              onPointerDown={(e) => {
                if (e.button !== 0 || phase !== 0) return;
                grab.current = {
                  x: e.clientX,
                  y: e.clientY,
                  down: true,
                  dragged: false,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const g = grab.current;
                if (!g.down) return;
                const dx = e.clientX - g.x,
                  dy = e.clientY - g.y;
                if (Math.hypot(dx, dy) > 5) g.dragged = true;
                e.currentTarget.style.translate = dx + "px " + dy + "px";
              }}
              onLostPointerCapture={(e) => {
                const g = grab.current;
                if (!g.down) return;
                g.down = false;
                e.currentTarget.style.translate = "";
                if (g.dragged && e.type !== "pointercancel") launch();
              }}
              onPointerCancel={(e) => {
                grab.current.down = false;
                e.currentTarget.style.translate = "";
              }}
              onClick={(e) => {
                if (!e.detail || !grab.current.dragged) launch();
                grab.current.dragged = false;
              }}
            >
              <Fold />
            </button>
          </div>
          <footer className="itinerary">
            <div className="dt-id">
              <span>Flight</span>
              <strong>QP 041</strong>
            </div>
            <div className="dt-timeline">
              {["Request", "Groq", "Gemini", "Delivery"].map((name, i) => (
                <button
                  key={name}
                  type="button"
                  title={"Jump to step " + (i + 1)}
                  aria-current={
                    (i === 0 ? phase < 2 : phase === i + 1) ? "step" : undefined
                  }
                  onClick={() => seek(steps[i])}
                >
                  <span>{name}</span>
                  <strong>
                    {i === 0 ? (
                      <>
                        <Send /> {phase ? "Sent" : "Ready"}
                      </>
                    ) : i === 1 ? (
                      phase >= 2 ? (
                        <>
                          <X />
                          429 · Limit
                        </>
                      ) : phase ? (
                        "Sending…"
                      ) : (
                        "First route"
                      )
                    ) : i === 2 ? (
                      phase === 4 ? (
                        <>
                          <CircleCheck />
                          200 · OK
                        </>
                      ) : phase === 3 ? (
                        "Retrying…"
                      ) : (
                        "Backup"
                      )
                    ) : phase === 4 ? (
                      "331 ms"
                    ) : (
                      "Pending"
                    )}
                  </strong>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="dt-scroll"
              onClick={depart}
              aria-label="Fly into cockpit"
            >
              <ArrowDown />
            </button>
            <div className="dt-progress" />
          </footer>
        </section>
      </div>
      {intro && (
        <div className="dt-opening airmail boarding film-played">
          <div className="direct" inert>
            <section className="air-hero">
              <Flight route={0} paused waiting />
            </section>
          </div>
          <Opening finish={finishIntro} landing={paper} />
        </div>
      )}
    </main>
  );
}
