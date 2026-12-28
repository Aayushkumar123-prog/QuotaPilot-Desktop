import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import film from "./route.webm";
import poster from "./poster.webp";
const stages = [
  [
    "Check the route.",
    "QuotaPilot checks which providers can run your model. It skips disabled routes, providers on cooldown and those without enough tokens.",
  ],
  [
    "Look ahead.",
    "A provider can have room now and still run out before the next reset. QuotaPilot uses recent traffic to estimate how long the remaining quota will last.",
  ],
  [
    "Reserve a seat.",
    "The gateway weighs capacity, response time and reliability, then reserves space on the winning route before sending your request.",
  ],
  [
    "Change course.",
    "If the provider times out, the gateway can try another eligible route within your attempt limit. The request history shows what happened.",
  ],
];
export function Passage({ paused }: { paused: boolean }) {
  const span = useRef<HTMLElement>(null),
    clip = useRef<HTMLVideoElement>(null),
    meter = useRef<HTMLElement>(null);
  const [current, select] = useState(0);
  useEffect(() => {
    const panel = span.current,
      v = clip.current;
    if (!panel || !v || paused) return;
    let frame = 0,
      progress = -1,
      queued = false;
    function update() {
      queued = false;
      if (!panel || !v) return;
      const rect = panel.getBoundingClientRect(),
        extent =
          rect.height - (panel.firstElementChild?.clientHeight || innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / Math.max(1, extent)));
      if (p !== progress) {
        select(Math.min(3, Math.floor(p * 4)));
        if (meter.current) meter.current.style.transform = "scaleX(" + p + ")";
        progress = p;
      }
      if (v.readyState >= 1 && Number.isFinite(v.duration) && !v.seeking) {
        const time = p * (v.duration - 0.05);
        if (Math.abs(v.currentTime - time) > 0.028) v.currentTime = time;
      }
    }
    function queue() {
      if (!queued) {
        queued = true;
        frame = requestAnimationFrame(update);
      }
    }
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    v.addEventListener("loadedmetadata", queue);
    v.addEventListener("seeked", queue);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      v.removeEventListener("loadedmetadata", queue);
      v.removeEventListener("seeked", queue);
    };
  }, [paused]);
  function goto(i: number) {
    const s = span.current;
    if (!s) return;
    if (paused) {
      select(i);
      return;
    }
    window.scrollTo({
      top:
        s.getBoundingClientRect().top +
        window.scrollY +
        ((s.clientHeight - (s.firstElementChild?.clientHeight || innerHeight)) *
          (i + 0.24)) /
          4,
      behavior: "instant",
    });
  }
  return (
    <section
      className="air-film"
      ref={span}
      id="engine"
      aria-label="How routing works"
    >
      <div className="film-stage">
        <video
          ref={clip}
          muted
          playsInline
          poster={poster}
          src={film}
          preload={paused ? "none" : "metadata"}
        />
        <div className="film-shade" />
        <div className="film-caption">
          <span>02 / Inside the gateway</span>
          <a href="#lab">
            Skip to lab <ArrowDown size={16} />
          </a>
        </div>
        <div className="film-copy" key={current}>
          <div className="air-label">
            Step 0{current + 1} &nbsp; / &nbsp; 04
          </div>
          <h2>{stages[current][0]}</h2>
          <p>{stages[current][1]}</p>
        </div>
        <div className="film-nav">
          <div className="film-progress">
            <i ref={meter} />
          </div>
          {["Eligibility", "Forecast", "Selection", "Fallback"].map(
            (name, i) => (
              <button
                key={name}
                type="button"
                aria-current={current === i ? "step" : undefined}
                onClick={() => goto(i)}
              >
                <span>0{i + 1}</span>
                {name}
              </button>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
