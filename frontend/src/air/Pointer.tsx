import { useEffect, useRef } from "react";

// The plane is a native CSS cursor. These marks are only its fading wake.
export function PointerWake() {
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layer = holder.current;
    if (!layer) return;
    const media = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
    );
    let lastX = 0,
      lastY = 0,
      stamp = 0,
      index = 0;
    const marks = Array.from(layer.children) as HTMLElement[];
    function move(e: PointerEvent) {
      if (
        !media.matches ||
        e.pointerType !== "mouse" ||
        e.buttons ||
        !(e.target instanceof Element)
      )
        return;
      const { clientX: x, clientY: y, timeStamp: now } = e;
      if (now - stamp < 12 || Math.hypot(x - lastX, y - lastY) < 11) return;
      if (
        !e.target.closest(".direct .air-hero, .deck") ||
        e.target.closest("button, a, dialog, .still, .parked, [inert]")
      )
        return;
      lastX = x;
      lastY = y;
      stamp = now;
      const mark = marks[index];
      index = (index + 1) % marks.length;
      mark.style.translate = `${x + 9}px ${y + 11}px`;
      mark.animate(
        [
          { opacity: 0.82, transform: "scale(1)" },
          { opacity: 0, transform: "scale(.2)" },
        ],
        { duration: 230, easing: "ease-out" },
      );
    }
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <div ref={holder} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i className="pointer-wake" key={i} />
      ))}
    </div>
  );
}
