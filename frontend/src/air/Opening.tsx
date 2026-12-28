import { type RefObject, useLayoutEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";

// Time, centre x/y as fractions of the landscape, size, heading and wing bank.
// The last pose is the actual interactive plane at rest.
const route = [
  [0, 0.905, 0.09, 0.082, 151, 18],
  [0.14, 0.792, 0.23, 0.125, 166, 30],
  [0.3, 0.613, 0.316, 0.185, 189, 17],
  [0.46, 0.392, 0.327, 0.265, 194, -16],
  [0.59, 0.223, 0.384, 0.383, 165, -48],
  [0.66, 0.168, 0.476, 0.486, 118, -58],
  [0.735, 0.208, 0.571, 0.64, 54, -39],
  [0.838, 0.345, 0.592, 0.83, 12, -14],
  [0.932, 0.469, 0.548, 0.964, -3, 3],
  [1, 0.5, 0.534, 1, 0, 0],
];
const duration = 3510;

// Match the speed on both sides of each waypoint, then ease to zero at rest.
function sample(t: number) {
  const j = Math.max(
    1,
    route.findIndex((p) => p[0] >= t),
  );
  const a = route[j - 1],
    b = route[j];
  const before = route[j - 2] ?? a,
    after = route[j + 1] ?? b;
  const span = b[0] - a[0],
    u = (t - a[0]) / span;
  return a.map((v, i) => {
    const incoming = (span * (b[i] - before[i])) / (b[0] - before[0]);
    const outgoing =
      b === after ? 0 : (span * (after[i] - v)) / (after[0] - a[0]);
    return (
      v +
      (b[i] - v) * u * u * (3 - 2 * u) +
      u * (1 - u) * ((1 - u) * incoming - u * outgoing)
    );
  });
}

export function Opening({
  finish,
  landing,
}: {
  finish: () => void;
  landing?: RefObject<HTMLButtonElement | null>;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const overlay = root.current;
    const art = overlay?.parentElement?.querySelector<HTMLElement>(".air-art");
    const jet = art?.querySelector<HTMLButtonElement>(".air-plane");
    const bar = overlay?.querySelector("i");
    if (!overlay || !art || !jet || !bar || !jet.animate) {
      finish();
      return;
    }
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" });
    const animations: Animation[] = [];
    const marks: HTMLElement[] = [];
    const height = art.clientHeight;
    const width = art.clientWidth;
    const base = jet.offsetTop;
    // The Detour poster has a different resting point on desktop and portrait.
    const target = landing?.current?.getBoundingClientRect();
    const from = art.getBoundingClientRect();
    const endX = target
      ? target.left + target.width / 2 - from.left - width / 2
      : 0;
    const endY = target ? target.top + target.height / 2 - from.top - base : 0;
    const ratio = target ? target.width / jet.offsetWidth : 1;
    // Leave room for the wide near wing on portrait phones.
    const spread = Math.min(1, width / height + 0.39);
    const frames: Keyframe[] = [];
    let lastX = 0,
      lastY = 0;
    const timing: KeyframeAnimationOptions = { duration, fill: "both" };
    for (let i = 0; i <= 144; i++) {
      const t = i / 144;
      const [, x, y, size, heading, bank] = sample(t);
      const u = Math.max(0, (t - 0.69) / 0.31);
      const blend = u * u * (3 - 2 * u);
      const dx = width * (x - 0.5) * spread + endX * blend,
        dy = height * (y - 0.534) + endY * blend;
      const scale = size * (1 + (ratio - 1) * blend);
      frames.push({
        transform: `translate(-50%, -50%) translate3d(${dx}px,${dy}px,0) rotateZ(${heading}deg) rotateX(${bank}deg) scale(${scale})`,
      });
      // Each short dash is placed once. Only its opacity changes in flight.
      if (t < 0.87 && (!i || Math.hypot(dx - lastX, dy - lastY) > 11)) {
        const mark = document.createElement("i");
        const angle = Math.atan2(dy - lastY, dx - lastX);
        mark.className = "flight-dash";
        mark.style.transform = `translate3d(${width * 0.5 + dx}px,${base + dy}px,0) rotate(${angle}rad)`;
        art.append(mark);
        marks.push(mark);
        animations.push(
          mark.animate(
            [{ opacity: 0 }, { opacity: 0.93, offset: 0.1 }, { opacity: 0 }],
            {
              duration: Math.min(1280, (1 - t) * duration),
              delay: t * duration,
              fill: "both",
            },
          ),
        );
        lastX = dx;
        lastY = dy;
      }
    }
    const plane = jet.animate(frames, timing);
    animations.push(
      plane,
      bar.animate(
        [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
        timing,
      ),
    );
    if (target) {
      // Fade the scenery on the same clock as the plane, including tab suspension.
      const dissolve = [
        { opacity: 1, offset: 0.79 },
        { opacity: 0, offset: 1 },
      ];
      for (const layer of art.querySelectorAll("canvas")) {
        animations.push(layer.animate(dissolve, timing));
      }
      animations.push(
        overlay.animate(
          [
            { opacity: 1, offset: 0.76 },
            { opacity: 0, offset: 0.9 },
            { opacity: 0 },
          ],
          timing,
        ),
      );
    }
    jet.style.visibility = "visible";
    function visibility() {
      for (const a of animations) {
        if (a.playState === "finished") continue;
        if (document.hidden) a.pause();
        else if (a.playState === "paused") a.play();
      }
    }
    function onEscape(e: KeyboardEvent) {
      if (e.key === "Escape") finish();
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("keydown", onEscape);
    plane.onfinish = finish;
    // Fail open even if the animation timeline is interrupted.
    const guard = window.setInterval(() => {
      if (
        !document.hidden &&
        (plane.playState === "finished" ||
          plane.playState === "idle" ||
          plane.playState === "paused")
      )
        finish();
    }, duration + 300);
    return () => {
      plane.onfinish = null;
      window.clearInterval(guard);
      for (const a of animations) a.cancel();
      for (const mark of marks) mark.remove();
      jet.style.removeProperty("visibility");
      document.body.style.overflow = old;
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("keydown", onEscape);
    };
  }, [finish, landing]);
  return (
    <div
      ref={root}
      className="film-intro"
      role="dialog"
      aria-label="QuotaPilot intro"
    >
      <span className="opening-sign">QuotaPilot</span>
      <button className="skip-intro" type="button" onClick={finish}>
        Skip intro <ArrowRight size={17} />
      </button>
      <div className="film-progress">
        <i />
      </div>
    </div>
  );
}
