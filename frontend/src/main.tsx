import { Diversion } from "./Diversion";
import { PointerWake } from "./air/Pointer";
import { Console, pages, pairDesk } from "./Console";
import { offline } from "./Landing";
import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Landing } from "./Landing";
import "./style.css";
import "./console.css";
import "./air/air.css";
import "./deck.css";
import "./tools.css";
import "./ops.css";
import "./alpine.css";
import "./field.css";
import "./air/pointer.css";
function App() {
  const [page, set] = useState(
    location.hash.slice(1) || document.documentElement.dataset.start || "",
  );
  const previous = useRef(page);
  const [approaching, stage] = useState(false);
  const inside = pages.includes(page);
  const demo =
    offline &&
    (page === "detour" ||
      (!page && document.documentElement.dataset.opening === "detour"));
  useEffect(() => {
    function prepare(e: Event) {
      stage((e as CustomEvent<boolean>).detail);
    }
    window.addEventListener("prepare-deck", prepare);
    return () => window.removeEventListener("prepare-deck", prepare);
  }, []);
  useEffect(() => {
    const update = () =>
      set(
        location.hash.slice(1) || document.documentElement.dataset.start || "",
      );
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useLayoutEffect(() => {
    const landing = !pages.includes(previous.current) && page === "console";
    const returning = previous.current !== page;
    previous.current = page;
    if (
      pages.includes(page) ||
      (returning && (!page || page === "home" || page === "detour"))
    ) {
      const reset = () => window.scrollTo({ top: 0, behavior: "instant" });
      // Stop inertia from the runway swipe carrying into the longer workspace.
      const root = document.documentElement;
      const guard = landing && matchMedia("(pointer: coarse)").matches;
      const release = () => {
        root.classList.remove("touch-landing");
        window.removeEventListener("pointerdown", release);
      };
      if (guard) {
        root.classList.add("touch-landing");
        window.addEventListener("pointerdown", release, { once: true });
      }
      const timer = guard ? window.setTimeout(release, 320) : undefined;
      reset();
      // Mobile browsers can restore a stale offset as the page mounts.
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(reset);
      });
      return () => {
        cancelAnimationFrame(frame);
        if (guard) {
          clearTimeout(timer);
          release();
        }
      };
    }
    document.getElementById(page)?.scrollIntoView({ behavior: "instant" });
  }, [page]);
  return (
    <>
      {(inside || approaching) && (
        <div inert={!inside} className={inside ? "on-board" : "arriving"}>
          <Console
            page={
              !inside ? "console" : offline && page === "keys" ? "docs" : page
            }
          />
        </div>
      )}
      {demo && <Diversion />}
      {!inside && !demo && (
        <Landing
          guide={["routes", "engine", "lab", "connect"].includes(page)}
        />
      )}
    </>
  );
}
const root = document.getElementById("root");
if (root)
  void pairDesk().then(() =>
    createRoot(root).render(
      <>
        <App />
        <PointerWake />
      </>,
    ),
  );
import "./air/crossing.css";
import "./excursions.css";

import "./diversion.css";

import "./bridge.css";

import "./developer.css";
import "./planner.css";

import "./desk.css";
