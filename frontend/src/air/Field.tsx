import { useRef, useLayoutEffect, useEffect } from "react";
import { fiber } from "./Valley";
const art = import.meta.glob<string>("./plates/*.webp", {
  eager: true,
  import: "default",
});
let grain = "";
function Tower() {
  return (
    <svg className="field-tower" viewBox="0 0 220 400" aria-hidden="true">
      <defs>
        <linearGradient id="glass-field" x2="0.35" y2="1">
          <stop stopColor="#253e49" />
          <stop offset=".48" stopColor="#53626a" />
          <stop offset="1" stopColor="#fda75b" />
        </linearGradient>
        <linearGradient id="watchlight">
          <stop stopColor="#fff2ad" stopOpacity="0" />
          <stop offset="1" stopColor="#fff1b8" stopOpacity=".47" />
        </linearGradient>
      </defs>
      <g stroke="#1c303a" strokeWidth="2" fill="none">
        <path d="M58 140V74m0 14h8M89 160V18m-6 24h12m-13 6h14M126 142V57m13 88V96M91 75L62 134m28-59 35 60M79 95h18" />
        <path d="M150 145V81h15" strokeWidth="1.6" />
      </g>
      <path d="M150 81l16-9v16z" fill="#142733" />
      <circle cx="89" cy="18" r="3" fill="#ff5226" className="tower-light" />
      <g transform="translate(0 5)">
        <path d="M76 123v-14h27v14" fill="#142836" />
        <path
          className="beamsweep"
          d="M88 103 -323 49v104L88 109Z"
          fill="url(#watchlight)"
        />
        <rect x="80" y="99" width="19" height="11" rx="4" fill="#fff2bb" />
        <path d="M34 128l41-11h44l42 11v6H34z" fill="#233944" />
        <path d="M39 129h114l-12 47H54z" fill="url(#glass-field)" />
        <path d="M43 131h22l8 42H55z" fill="#d6a77c" />
        <path d="M45 132h16l-10 22z" fill="#fff2ce" />
        <path d="M128 130h25l-12 42h-25z" fill="#172c3a" />
        <g stroke="#101f2b" strokeWidth="3" fill="none">
          <path d="M35 132h123m-117 0 11 43m11-43 6 43m16-43 3 43m20-43-2 43m23-43-5 43m29-43-10 43" />
        </g>
        <path d="M57 202h77l8 191H41z" fill="#ce6744" />
        <path d="M53 251h83l2 42H50zm-6 86h94l2 43H44z" fill="#e8c58f" />
        <path d="M80 199h54l8 194H80z" fill="#0e283a88" />
        <path d="M111 199h23l8 195h-32z" fill="#162a38c9" />
        <path
          d="M61 240v-12h8v12zm-5 81v-12h8v12zm35-42v-14h9v14zm0 84v-14h9v14z"
          fill="#142937"
        />
        <path d="M58 311h4v8h-4zm35-44h5v9h-5z" fill="#ffcd78" />
        <path d="M32 173h129l-25 42H56z" fill="#1c313b" />
        <path d="M32 173h45l7 42H56z" fill="#d59469" />
        <path d="M32 173h129l-8 12H40z" fill="#111e2a" />
        <g fill="none" stroke="#142b38" strokeWidth="1.7">
          <path d="M19 173v-18h154v18M19 162h154" />
          {Array.from({ length: 15 }, (_, i) => (
            <path key={i + 1} d={"M" + (19 + i * 11) + " 155v17"} />
          ))}
          <path d="M141 205v142m8-142v142" />
          {Array.from({ length: 23 }, (_, i) => (
            <path key={i + 1} d={"M141 " + (210 + i * 6) + "h8"} />
          ))}
        </g>
        <path d="M15 171h162v6H15zm39 41h86v6H54z" fill="#102531" />
        <path d="M11 334h61v55H11z" fill="#284352" />
        <path d="M11 334l34-20 34 20z" fill="#aa452d" />
        <path d="M16 345h11v8H16zm19 0h11v8H35zm19 0h11v8H54z" fill="#ffcd72" />
      </g>
      <path fill="#122632" d="M0 360l34 2 41-6 22 6 45-19 31 4 46-18v71H0z" />
    </svg>
  );
}
function Tram() {
  return (
    <svg className="cable-way" viewBox="0 0 580 195" aria-hidden="true">
      <path
        d="M-10 6Q230 138 584 127M-10 10Q230 142 584 131"
        fill="none"
        stroke="#122b3b"
        strokeWidth="1.5"
      />
      <path
        d="M530 124v36m-16-35 32 1m-29 0 13 14 13-14"
        fill="none"
        stroke="#142b38"
        strokeWidth="4"
      />
      <path d="M496 152h68v11h-68z" fill="#20343e" />
      <path d="M487 153l25-16h39l24 16z" fill="#a44531" />
      <path d="M502 154h9v6h-9zm13 0h10v6h-10zm16 0h10v6h-10z" fill="#ffce81" />
      <g className="gondola">
        <path
          stroke="#172b35"
          strokeWidth="3"
          d="M-11-4l22 7M0 0v12l-5 10"
          fill="none"
        />
        <path
          d="M-22 22h44l6 21-7 15h-44l-5-15z"
          fill="#b44a30"
          stroke="#202b31"
          strokeWidth="2"
        />
        <path d="M-20 24h40l5 17h-50z" fill="#142939" />
        <path
          d="M-19 26h8v12h-12zm11 0H2v12H-8zm13 0h10v12H5z"
          fill="#ffce81"
        />
        <path d="M-26 21h51m-46 36h42" stroke="#1b2b34" strokeWidth="4" />
      </g>
    </svg>
  );
}
function Flock() {
  return (
    <svg className="field-birds" viewBox="0 0 175 72" aria-hidden="true">
      {[
        [22, 45, 0.85],
        [55, 27, 0.66],
        [78, 53, 0.9],
        [96, 14, 0.5],
        [126, 43, 0.53],
        [146, 32, 0.45],
      ].map(([x, y, a]) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + a + ")"}
        >
          <path
            style={{ animationDelay: "-" + a * 4 + "s" }}
            d="M-14-5Q-5-5 0 2Q5-6 15-7Q4-3 0 6Q-6-3-14-5"
            fill="#133143"
          />
        </g>
      ))}
    </svg>
  );
}

export function Field({
  night,
  banner = false,
  index = 0,
}: {
  night: boolean;
  banner?: boolean;
  index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (!grain) grain = fiber();
    root.style.setProperty("--fibre", grain);
  }, []);
  function plate(layer: number, className: string) {
    const source = (type: string) =>
      art["./plates/" + type + (night ? "-night" : "") + "-" + layer + ".webp"];
    return (
      <picture>
        {!banner && (
          <source media="(max-aspect-ratio:1/1)" srcSet={source("phone")} />
        )}
        <img
          className={className}
          src={source(banner ? "letter" : "valley")}
          draggable="false"
          alt=""
        />
      </picture>
    );
  }
  useEffect(() => {
    const root = ref.current;
    if (!root || banner) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      x = 0,
      y = 0;
    function step() {
      frame = 0;
      if (!root) return;
      root.style.setProperty("--pan-x", x + "px");
      root.style.setProperty("--pan-y", y + "px");
    }
    const follow = (event: PointerEvent) => {
      if (
        !root ||
        event.pointerType !== "mouse" ||
        motion.matches ||
        root.closest(".parked") ||
        root.getBoundingClientRect().bottom < 0
      )
        return;
      x = (event.clientX / innerWidth - 0.5) * 22;
      y = (event.clientY / innerHeight - 0.5) * 13;
      if (!frame) frame = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow);
    };
  }, [banner]);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={"aviation-field" + (banner ? " chapter-field" : "")}
    >
      {plate(0, "high-ridge")}
      <Flock />
      {plate(1, "fir-ridge")}
      {(!banner || index % 3 === 2) && <Tram />}
      {(!banner || index % 3 !== 2) && <Tower />}
      {plate(2, "low-ridge")}
    </div>
  );
}
