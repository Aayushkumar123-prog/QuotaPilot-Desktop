import { useEffect, useRef } from "react";
import { landscape } from "./Runway";
import { ArrowRight } from "lucide-react";
export function Approach({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>(".direct");
    if (!root) return;
    const node = root.querySelector<HTMLElement>(".air-hero");
    if (!node) return;
    const hero = node;
    let last = -1;
    const span = () => Math.max(1, root.offsetHeight - innerHeight);
    let frame = 0,
      start = 0,
      auto = false,
      finished = false,
      timer = 0;
    let ready = false,
      touching = false;
    function prepare(next: boolean) {
      if (next === ready) return;
      ready = next;
      window.dispatchEvent(new CustomEvent("prepare-deck", { detail: next }));
    }
    function enter() {
      if (finished || touching) return;
      finished = true;
      auto = false;
      location.hash = "console";
    }
    function render(now: number) {
      if (!root || finished) return;
      const distance = span();
      if (auto) {
        const f = Math.min(1, Math.max(0, (now - start) / 2260));
        window.scrollTo({
          top: distance * f * f * (3 - 2 * f),
          behavior: "instant",
        });
        if (f < 1) frame = requestAnimationFrame(render);
        else auto = false;
      }
      const p =
        scrollY >= distance - 1
          ? 1
          : Math.min(1, Math.max(0, scrollY / distance));
      if (paused) {
        hero.classList.remove("enroute");
        for (const name of ["--leg", "--exit", "--haze", "--bank"])
          hero.style.removeProperty(name);
        if (p === 1) enter();
        return;
      }
      prepare(p > 0.45);
      if (
        canvas.current &&
        p > 0 &&
        (p !== last ||
          canvas.current.clientWidth !== Number(canvas.current.dataset.w) ||
          canvas.current.clientHeight !== Number(canvas.current.dataset.h))
      ) {
        last = p;
        canvas.current.dataset.w = String(canvas.current.clientWidth);
        canvas.current.dataset.h = String(canvas.current.clientHeight);
        landscape(
          canvas.current,
          Math.min(1, Math.max(0, (p - 0.125) / 0.875)),
        );
      }
      document.documentElement.style.setProperty("--arrival", String(p));
      hero.style.setProperty("--leg", String(p));
      hero.style.setProperty("--exit", String(Math.max(0, 1 - p * 7)));
      hero.style.setProperty(
        "--haze",
        String(Math.min(1, Math.max(0, 7 * p - 0.42))),
      );
      hero.style.setProperty("--bank", String(Math.sin(p * Math.PI)));
      hero.classList.toggle("enroute", p > 0.14);
      if (p === 1 && !timer)
        timer = window.setTimeout(() => {
          timer = 0;
          if (scrollY >= span() - 1) enter();
        }, 45);
    }
    function update() {
      if (!auto) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(render);
      }
    }
    function stop() {
      auto = false;
      update();
    }
    function startTouch() {
      touching = true;
      stop();
    }
    function releaseTouch(e: TouchEvent) {
      touching = e.touches.length > 0;
      if (!touching) update();
    }
    function fly() {
      if (paused) return enter();
      start = performance.now();
      auto = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && auto) enter();
      else if (
        [
          "ArrowDown",
          "ArrowUp",
          "Home",
          "End",
          "PageDown",
          "PageUp",
          " ",
        ].includes(e.key)
      )
        stop();
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("depart", fly);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", startTouch, { passive: true });
    window.addEventListener("touchend", releaseTouch, { passive: true });
    window.addEventListener("touchcancel", releaseTouch, { passive: true });
    window.addEventListener("keydown", key);
    update();
    return () => {
      prepare(false);
      document.documentElement.style.removeProperty("--arrival");
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("depart", fly);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", startTouch);
      window.removeEventListener("touchend", releaseTouch);
      window.removeEventListener("touchcancel", releaseTouch);
      window.removeEventListener("keydown", key);
    };
  }, [paused]);
  return (
    <div className="transfer" ref={marker}>
      {!paused && <canvas ref={canvas} className="strip" />}
      <div className="approach-hint">
        Final approach <span>Scroll to land</span>
      </div>
      <a href="#console" className="fly-now">
        Skip flight <ArrowRight size={16} />
      </a>
    </div>
  );
}
