import { useState, useEffect, useCallback, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Check,
  Pause,
  Play,
  Copy,
  RotateCcw,
  Menu,
  X,
} from "lucide-react";
import { Approach } from "./air/Approach";
import { Lab } from "./Lab";
import { names } from "./simulation";
import { Flight, Dusk } from "./air/Flight";
import { Passage } from "./air/Film";
import { Opening } from "./air/Opening";
export const offline =
  location.protocol === "file:" ||
  document.documentElement.dataset.preview === "true";
const sample = `curl http://127.0.0.1:8000/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "pilot-text",
    "messages": [
      {"role": "user", "content": "Hello, Pilot"}
    ],
    "max_tokens": 128
  }'`;
export function CopyCode({ value = sample }: { value?: string }) {
  const [status, set] = useState("Copy");
  return (
    <div className="code">
      <div className="between">
        <span className="micro">
          {value === sample ? "Shell / Demo mode" : "Shown once"}
        </span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              set("Copied");
            } catch {
              set("Select text below");
            }
            setTimeout(() => set("Copy"), 2200);
          }}
        >
          {status === "Copied" ? <Check size={15} /> : <Copy size={15} />}
          {status}
        </button>
      </div>
      <pre>{value}</pre>
    </div>
  );
}
const sections = [
  ["routes", "Route demo"],
  ["engine", "How it works"],
  ["lab", "Simulation lab"],
  ["connect", "Connect"],
];
const capacities = [
  [84, 62, 41],
  [0, 62, 41],
  [3, 62, 41],
  [8, 14, 31],
];
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let firstVisit = !location.hash || location.hash === "#home";
export function Landing({ guide }: { guide: boolean }) {
  const [paused, pause] = useState(reduce);
  const [intro, showIntro] = useState(() => firstVisit && !guide && !reduce());
  useEffect(() => {
    firstVisit = false;
  }, []);
  const [played, markPlayed] = useState(intro);
  const [menu, showMenu] = useState(false);
  const [scenario, setScenario] = useState(0);
  const [cut, disable] = useState<number[]>([]);
  const [note, notify] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const finish = useCallback(() => showIntro(false), []);
  const winner = (list: number[]) =>
    capacities[scenario].reduce(
      (win, val, i) =>
        list.includes(i) || val <= (capacities[scenario][win] || 0) ? win : i,
      -1,
    );
  const active = winner(cut);
  const action =
    active === -1 ? "Restore routes" : "Take " + names[active] + " offline";
  const status =
    active === -1
      ? "No routes available"
      : "Via " +
        names[active] +
        " · " +
        capacities[scenario][active] +
        "% quota left";
  const text =
    active === -1
      ? "All three providers are offline. Restore a route to send your next request."
      : note ||
        "Send your AI request to one address. QuotaPilot finds a provider with room for it.";
  function reset(s = 0) {
    setScenario(s);
    disable([]);
    notify(
      s === 0
        ? ""
        : s === 1
          ? "Groq is offline. Gemini has the most room for the next request."
          : s === 2
            ? "Groq has just 3% left. The next request goes to Gemini."
            : "Traffic has spiked. Cerebras has the most quota left.",
    );
  }
  function flip(i: number) {
    if (i === -1) {
      reset();
      return;
    }
    const restore = cut.includes(i),
      next = restore ? cut.filter((n) => n !== i) : cut.concat(i),
      id = winner(next);
    disable(next);
    notify(
      id < 0
        ? ""
        : names[i] +
            (restore ? " is back. " : " is offline. ") +
            (id === active
              ? "Your next request still goes to "
              : "Your next request goes to ") +
            names[id] +
            ".",
    );
  }
  useEffect(() => {
    const outside = (event: Event) => {
      if (
        menu &&
        event.target instanceof Element &&
        !event.target.closest(".air-hero header")
      )
        showMenu(false);
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menu) {
        showMenu(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", onEscape);
    };
  }, [menu]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      pause(media.matches);
      if (media.matches) showIntro(false);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  function depart() {
    if (paused || guide) {
      location.hash = "console";
      return;
    }
    showMenu(false);
    window.dispatchEvent(new Event("depart"));
  }
  const fromGuide = useRef(false);
  useEffect(() => {
    if (!guide && fromGuide.current) {
      fromGuide.current = false;
      showIntro(true);
    }
  }, [guide]);
  function replay() {
    if (guide) {
      markPlayed(true);
      fromGuide.current = true;
      location.hash = "home";
      return;
    }
    showMenu(false);
    window.scrollTo({ top: 0, behavior: "instant" });
    markPlayed(true);
    showIntro(true);
  }
  return (
    <main
      className={
        "airmail" +
        (paused ? " still" : "") +
        (intro ? " boarding" : "") +
        (played ? " film-played" : "")
      }
    >
      <div inert={intro} className={guide ? "guide" : "direct"}>
        {guide ? (
          <div className="guide-nav">
            <a href="#home">← QuotaPilot</a>
            <a href="#console">
              Enter cockpit <ArrowUpRight size={17} />
            </a>
          </div>
        ) : (
          <section id="home" className="air-hero">
            <Approach paused={paused} />
            <Flight route={active} paused={paused} waiting={intro} />
            <header>
              <div className="air-tools">
                <button
                  type="button"
                  aria-label="Toggle navigation"
                  aria-expanded={menu}
                  ref={toggle}
                  onClick={() => showMenu(!menu)}
                >
                  {menu ? <X /> : <Menu />}
                  <span>Menu</span>
                </button>
                <button
                  type="button"
                  aria-label={paused ? "Play demo" : "Pause demo"}
                  title={paused ? "Resume motion" : "Pause motion"}
                  onClick={() => pause(!paused)}
                >
                  {paused ? <Play /> : <Pause />}
                </button>
                <button
                  type="button"
                  className="intro-link"
                  title="Play intro"
                  aria-label="Play intro"
                  onClick={replay}
                >
                  <RotateCcw /> Intro
                </button>
              </div>
              <a className="air-brand" href="#home">
                QuotaPilot
              </a>
              <button type="button" onClick={depart}>
                Enter cockpit <ArrowUpRight />
              </button>
              {menu && (
                <nav aria-label="Chapters">
                  {sections.map(([id, label], i) => (
                    <a href={"#" + id} key={id} onClick={() => showMenu(false)}>
                      <span>0{i + 1}</span>
                      {label}
                      <ArrowRight />
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      showMenu(false);
                      replay();
                    }}
                  >
                    Watch intro <RotateCcw />
                  </button>
                </nav>
              )}
            </header>
            <h1>
              A change of <em>course.</em>
            </h1>
            <div className="air-base">
              <div aria-live="polite">
                <div className="air-label">Demo · {status}</div>
                <p>{text}</p>
              </div>
              <button
                type="button"
                className="air-scroll"
                aria-label="Fly into cockpit"
                onClick={depart}
              >
                <ArrowDown size={22} />
                <span>{paused ? "Enter" : "Scroll to fly"}</span>
              </button>
              <button
                type="button"
                className="air-link"
                onClick={() => flip(active)}
              >
                {action}
                <ArrowUpRight />
              </button>
            </div>
          </section>
        )}
        {guide && (
          <>
            <section id="routes" className="air-paper">
              <div className="air-index">
                <span>01 / Route demo</span>
                <span>Simulated quotas</span>
              </div>
              <div className="air-columns">
                <div>
                  <h2>
                    One request.
                    <br />
                    Three <em>routes.</em>
                  </h2>
                  <p>
                    When one provider hits its limit, another may still have
                    room. Try an outage or a burst of traffic to see where the
                    next request goes.
                  </p>
                  <a className="air-link" href="#engine">
                    Follow the request <ArrowDown />
                  </a>
                </div>
                <div className="air-ticket">
                  <div className="between">
                    <label htmlFor="scenario" className="air-label">
                      Scenario
                    </label>
                    <select
                      id="scenario"
                      aria-label="Demo scenario"
                      value={scenario}
                      onChange={(e) => reset(Number(e.target.value))}
                    >
                      {[
                        "Normal traffic",
                        "Groq outage",
                        "Low Groq quota",
                        "Traffic spike",
                      ].map((x, i) => (
                        <option key={x} value={i}>
                          {x}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label="Reset routing demo"
                      title="Reset"
                      onClick={() => reset()}
                    >
                      <RotateCcw size={18} />
                    </button>
                  </div>
                  <div className="air-ports">
                    {names.map((n, i) => {
                      const off = cut.includes(i) || !capacities[scenario][i];
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-label={
                            n + " · " + (off ? "Restore" : "Take offline")
                          }
                          className={
                            off ? "down" : active === i ? "chosen" : ""
                          }
                          onClick={() =>
                            !capacities[scenario][i] ? reset() : flip(i)
                          }
                        >
                          <span>{n}</span>
                          <i>
                            <b
                              style={{
                                width:
                                  (off ? 0 : capacities[scenario][i]) + "%",
                              }}
                            />
                          </i>
                          <small>
                            {off ? "Offline" : capacities[scenario][i] + "%"}
                          </small>
                          {off ? <RotateCcw /> : <X />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="air-result" aria-live="polite">
                    <span className="air-label">Next request</span>
                    <strong>{names[active] || "No route"}</strong>
                  </div>
                  <p>
                    {active < 0
                      ? "Restore a provider to continue."
                      : "This demo picks the most remaining quota. The gateway also considers demand, speed and reliability."}
                  </p>
                </div>
              </div>
            </section>
            <Passage paused={paused} />
            <section id="lab" className="air-paper">
              <div className="air-index">
                <span>03 / Simulation lab</span>
                <span>60 seconds of traffic</span>
              </div>
              <div className="air-lead">
                <h2>
                  A busy <em>minute.</em>
                </h2>
                <p>
                  Give three routing strategies the same traffic. Change the
                  burst, run the simulation and compare deliveries, retries and
                  response times.
                </p>
              </div>
              <Lab />
            </section>
            <section id="connect" className="air-end">
              <div className="air-index">
                <span>04 / Connect</span>
                <a href="#docs">
                  Documentation <ArrowUpRight size={16} />
                </a>
              </div>
              <div className="air-columns">
                <div>
                  <h2>
                    Send your <br />
                    <em>first request.</em>
                  </h2>
                  <p>
                    {offline
                      ? "This preview runs offline. Open the console and choose Run demo traffic to explore without keys. The shell example needs the local gateway running in demo mode."
                      : "Start with Run demo traffic in the console, or run this example against a local gateway in demo mode. Open a request in the history to see why a provider won."}
                  </p>
                  <button type="button" onClick={depart} className="air-link">
                    Launch console <ArrowUpRight />
                  </button>
                </div>
                <CopyCode />
              </div>
              <Dusk />
              <footer>
                <button type="button" onClick={replay}>
                  <RotateCcw size={16} />
                  Watch intro
                </button>
                <a href="#console">
                  Enter cockpit <ArrowUpRight size={16} />
                </a>
                <a href="#home">
                  Home <ArrowUp size={16} />
                </a>
              </footer>
            </section>
          </>
        )}
      </div>
      {intro && <Opening finish={finish} />}
    </main>
  );
}
