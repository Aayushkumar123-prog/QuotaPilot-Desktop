import { useId, useRef, useEffect, useLayoutEffect } from "react";
import { Move } from "lucide-react";
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function Stamp({ n }: { n: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 124 124" className="postmark">
      <defs>
        <path id="seal" d="M62 62m-46 0a46 46 0 1 1 92 0a46 46 0 1 1 -92 0" />
      </defs>
      <circle cx="62" cy="62" r="60" />
      <circle cx="62" cy="62" r="40" />
      <text>
        <textPath href="#seal" textLength="287">
          QUOTAPILOT • ROUTE NO. • QUOTAPILOT • ROUTE NO. •{" "}
        </textPath>
      </text>
      <text className="serial" x="60" y="75" textAnchor="middle">
        {n}
      </text>
    </svg>
  );
}
export function Fold() {
  const id = useId();
  return (
    <svg viewBox="0 0 600 315" aria-hidden="true" className="fold">
      <defs>
        <linearGradient id={id + "wing"}>
          <stop stopColor="#e8e5d4" />
          <stop offset="1" stopColor="#fffef8" />
        </linearGradient>
        <linearGradient id={id + "sh"} x2=".85" y2=".23">
          <stop stopColor="#888274" />
          <stop offset="1" stopColor="#e3dccc" />
        </linearGradient>
        <linearGradient id={id + "under"} x2=".2" y2=".9">
          <stop stopColor="#eee6d0" />
          <stop offset="1" stopColor="#b4aa96" />
        </linearGradient>
      </defs>
      <g transform="rotate(-7 280 154)">
        <path d="M3 36 591 57 161 166Z" fill={"url(#" + id + "wing)"} />
        <path d="M161 166 591 57 190 282Z" fill={"url(#" + id + "under)"} />
        <path d="M190 282 591 57 230 191Z" fill="#8f877a" />
        <path d="M161 166 591 57 230 191Z" fill={"url(#" + id + "sh)"} />
        <path d="M103 187 591 57 200 199Z" fill="#998f7c" />
        <path d="M4 36 591 57" stroke="#fff" strokeWidth="1.2" />
        <g className="wing-face">
          <path d="M106 187 591 57 276 299Z" fill={"url(#" + id + "wing)"} />
          <path d="M106 187 591 57 230 191Z" fill="#f4f0e3" opacity=".66" />
          <path
            d="M591 57 106 187"
            stroke="#fff"
            strokeOpacity=".73"
            strokeWidth="1.2"
            fill="none"
          />
          <path
            transform="translate(206 203) rotate(-14) skewX(-28) scale(.85)"
            d="M0 6h55L42 18H11zm14 16h24L26 33zm15 14L60 6h18L43 40H29z"
            fill="#c34c2c"
          />
        </g>
      </g>
    </svg>
  );
}
function paint(canvases: HTMLCanvasElement[], root: HTMLElement) {
  const rnd = random(77),
    pi = Math.PI;
  const dust = document.createElement("canvas");
  dust.width = dust.height = 192;
  const dc = dust.getContext("2d");
  if (!dc) return;
  const data = dc.createImageData(192, 192),
    rn = random(188);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = rn() * 255;
    data.data.set([v, v, v, 255], i);
  }
  dc.putImageData(data, 0, 0);
  root.style.setProperty("--fibre", "url(" + dust.toDataURL() + ")");
  const colors = [
    "#c99376",
    "#ae7b69",
    "#92534b",
    "#783e38",
    "#4d3d42",
    "#292936",
    "#172830",
    "#11202b",
  ];
  canvases.forEach((cvs, i) => {
    const density = Math.min(1.14, 2048 / cvs.clientWidth);
    cvs.width = Math.floor(cvs.clientWidth * density);
    cvs.height = Math.floor(cvs.clientHeight * density);
    const w = cvs.width,
      h = cvs.height,
      c = cvs.getContext("2d");
    if (!c || !w || !h) return;
    if (i === 0) {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#245875");
      g.addColorStop(0.41, "#78a5c3");
      g.addColorStop(0.65, "#ddcfad");
      g.addColorStop(1, "#ffcfa3");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      const radius = Math.min(w, h) * 0.087;
      c.fillStyle = "#ffe2a8";
      c.beginPath();
      c.arc(w * 0.19, h * 0.517, radius, 0, pi * 2);
      c.fill();
    }
    for (let line = [0, 2, 5][i]; line < [2, 5, 8][i]; line++) {
      const heights = new Float32Array(w + 1);
      const f = line % 2 === 0 ? 1 : -1;
      heights[0] = h * (0.56 + line * 0.045 + f * 0.07);
      heights[w] = h * (0.56 + line * 0.045 - f * 0.07);
      function midpoint(a: number, b: number) {
        if (b - a < 2) return;
        const m = (a + b) >> 1;
        heights[m] =
          (heights[a] + heights[b]) / 2 +
          (rnd() - 0.43) * ((b - a) / w) ** 0.78 * h * 0.19;
        midpoint(a, m);
        midpoint(m, b);
      }
      midpoint(0, w);
      c.fillStyle = colors[line];
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x < w; x++) c.lineTo(x, heights[x]);
      c.lineTo(w, h);
      c.fill();
      for (let j = 0; j < w * 2; j++) {
        const x = Math.floor(w * rnd()),
          y = heights[x];
        c.fillStyle =
          heights[Math.min(x + 10, w)] > y ? "#fff4c311" : "#190f1512";
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - w * 0.023 * rnd(), y + 0.09 * h * rnd());
        c.lineTo(x + 2, y + 2);
        c.fill();
      }
    }
    if (i === 2) {
      const shadow = c.createLinearGradient(0, 0.65 * h, 0, h);
      shadow.addColorStop(0, "#0c202800");
      shadow.addColorStop(1, "#071c28dc");
      c.fillStyle = shadow;
      c.fillRect(0, 0, w, h);
    }
  });
}
export function Flight({
  paused,
  route,
  waiting,
}: {
  paused: boolean;
  route: number;
  waiting: boolean;
}) {
  const root = useRef<HTMLDivElement>(null),
    plane = useRef<HTMLButtonElement>(null),
    trail = useRef<SVGPathElement>(null),
    stop = useRef(paused || waiting),
    takeoff = useRef(0),
    previous = useRef(route);
  useEffect(() => {
    if (waiting)
      plane.current?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Home" }),
      );
    stop.current = paused || waiting;
  }, [paused, waiting]);
  useEffect(() => {
    if (previous.current !== route) {
      takeoff.current = paused ? 0 : performance.now();
      previous.current = route;
    }
  }, [route, paused]);
  useLayoutEffect(() => {
    const box = root.current,
      jet = plane.current,
      line = trail.current;
    if (!box || !jet || !line) return;
    const sky = Array.from(box.querySelectorAll("canvas"));
    let base = 0,
      w = 0,
      h = 0,
      pw = 0,
      ph = 0,
      ax = 0,
      ay = 0,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      px = 0,
      py = 0,
      rx = 0,
      ry = 0,
      hold = false,
      moved = false,
      frame = 0,
      last = 0,
      time = 0,
      seen = true;
    const clamp = (v: number, cap: number) => Math.max(-cap, Math.min(cap, v));
    function size() {
      if (!box || !jet) return;
      w = box.clientWidth;
      h = box.clientHeight;
      pw = jet.offsetWidth;
      ph = jet.offsetHeight;
      base = jet.offsetTop;
      x = y = tx = ty = 0;
      last = 0;
      paint(sky, box);
    }
    size();
    const observer = new ResizeObserver(() => {
      if (box.clientWidth !== w || box.clientHeight !== h) size();
    });
    observer.observe(box);
    function motion(e: PointerEvent) {
      if (!box || !jet || !seen) return;
      const bounds = box.getBoundingClientRect();
      if (hold && jet.hasPointerCapture(e.pointerId)) {
        tx = clamp(e.clientX - ax, (w - pw) * 0.49);
        ty = vertical(e.clientY - ay);
        moved = true;
        box.classList.add("steered");
      } else if (e.pointerType === "mouse") {
        px = clamp((e.clientX - bounds.left) / w - 0.5, 0.5);
        py = clamp((e.clientY - bounds.top) / h - 0.5, 0.5);
      }
    }
    function vertical(value: number) {
      return Math.min(
        0.765 * h - base - ph * 0.35,
        Math.max(h * 0.165 - base + ph * 0.5, value),
      );
    }
    function grab(e: PointerEvent) {
      if (!jet || hold || e.button !== 0) return;
      takeoff.current = 0;
      hold = true;
      ax = e.clientX - x;
      ay = e.clientY - y;
      jet.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
    function release() {
      hold = false;
    }
    function keys(e: KeyboardEvent) {
      if (e.key === "Home" || e.key === "Enter" || e.key === " ") {
        tx = ty = 0;
        moved = false;
        box?.classList.remove("steered");
      } else if (e.key.startsWith("Arrow")) {
        moved = true;
        box?.classList.add("steered");
        tx = clamp(
          tx + (e.key === "ArrowLeft" ? -30 : e.key === "ArrowRight" ? 30 : 0),
          (w - pw) * 0.49,
        );
        ty = vertical(
          ty + (e.key === "ArrowUp" ? -25 : e.key === "ArrowDown" ? 25 : 0),
        );
      } else return;
      e.preventDefault();
    }
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (!jet || !line || !seen || !box || document.hidden || now - last < 6)
        return;
      if (
        stop.current &&
        x === tx &&
        y === ty &&
        line.hasAttribute("d") &&
        rx === 0 &&
        ry === 0 &&
        last > 0
      )
        return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const still = stop.current;
      const d = 1 - Math.exp(-dt * (hold ? 28 : 6));
      if (!still) time += dt;
      rx += ((still ? 0 : px) - rx) * d;
      ry += ((still ? 0 : py) - ry) * d;
      if (still) {
        rx = 0;
        ry = 0;
      }
      const progress = still
        ? 0
        : Math.max(0, Math.min(1, -box.getBoundingClientRect().top / h));
      const destX = tx + (hold || moved ? 0 : rx * w * 0.14),
        destY = ty + (hold || moved ? 0 : ry * h * 0.095);
      const roll = clamp((destY - y) * 0.17 - (destX - x) * 0.04, 13);
      x += (destX - x) * (still ? 1 : d);
      y += (destY - y) * (still ? 1 : d);
      const q = takeoff.current && !still ? (now - takeoff.current) / 1100 : 1;
      const flying = q >= 0 && q < 1;
      const offset = flying
        ? q < 0.46
          ? 1.6 * (q / 0.46) ** 2
          : -1.6 * ((1 - q) / 0.54) ** 2
        : 0;
      const dx = x + w * (offset + progress ** 2 * 0.72),
        dy =
          y +
          (still ? 0 : 6 * Math.sin(time * 1.42)) -
          h * (progress * 0.34 + offset * 0.3);
      const angle = still
        ? 0
        : roll + rx * 7 + Math.cos(time) * 1.6 - progress * 18;
      jet.style.transform =
        "translate(-50%,-50%) translate3d(" +
        dx +
        "px," +
        dy +
        "px,0) rotate(" +
        angle +
        "deg) rotateY(" +
        -rx * 19 +
        "deg) rotateX(" +
        (still ? 0 : ry * 15 + roll * 0.55 + Math.sin(time * 1.42) * 2.1) +
        "deg)";
      const ex = w / 2 + dx - pw * 0.22,
        ey = base + dy + ph * 0.12;
      line.setAttribute(
        "d",
        "M -10 " +
          h * 0.765 +
          " C " +
          w * 0.27 +
          " " +
          h * 0.74 +
          " " +
          w * 0.2 +
          " " +
          h * 0.39 +
          " " +
          w * 0.085 +
          " " +
          h * 0.55 +
          " S " +
          w * 0.19 +
          " " +
          (h * 0.78 + dy * 0.34) +
          " " +
          ex +
          " " +
          ey,
      );
      line.style.strokeDashoffset = String(-time * 17);
      sky.forEach((el, i) => {
        el.style.transform =
          "translate3d(" +
          -rx * w * (i + 1) * 0.009 +
          "px," +
          (progress * h * (0.29 - 0.105 * i) - ry * h * 0.009 * (i + 1)) +
          "px,0)";
      });
      if (box.style.getPropertyValue("--journey") !== String(progress))
        box.style.setProperty("--journey", String(progress));
    }
    const io = new IntersectionObserver((entries) => {
      seen = entries[0].isIntersecting;
    });
    io.observe(box);
    jet.addEventListener("pointerdown", grab);
    jet.addEventListener("lostpointercapture", release);
    jet.addEventListener("keydown", keys);
    window.addEventListener("pointermove", motion);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      io.disconnect();
      jet.removeEventListener("pointerdown", grab);
      jet.removeEventListener("lostpointercapture", release);
      jet.removeEventListener("keydown", keys);
      window.removeEventListener("pointermove", motion);
    };
  }, []);
  return (
    <div className="air-art" ref={root}>
      <canvas />
      <canvas />
      <canvas />
      <svg className="air-trail" aria-hidden="true">
        <path
          ref={trail}
          fill="none"
          stroke="#fffbe9"
          strokeWidth="1.45"
          strokeDasharray="6 6"
        />
      </svg>
      <button
        className="air-plane"
        ref={plane}
        type="button"
        aria-label="Move paper plane. Drag or use arrow keys. Enter to centre."
        onDoubleClick={() =>
          plane.current?.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Home" }),
          )
        }
      >
        <Fold />
      </button>
      <span className="air-drag">
        <Move size={13} /> Drag to fly
      </span>
      <Stamp n={route < 0 ? "–" : "0" + (route + 1)} />
    </div>
  );
}

export function Dusk() {
  return (
    <div className="air-night" aria-hidden="true">
      <svg aria-hidden="true" viewBox="0 0 1200 220" preserveAspectRatio="none">
        <path
          d="M0 115 120 145 164 136 275 174 336 153 420 164 548 140 600 152 790 128 863 153 943 149 1035 104 1145 139 1200 117V220H0Z"
          fill="#305161"
        />
        <path
          d="M0 126 120 178 206 149 348 188 398 174 458 191 538 165 623 181 738 128 901 181 1052 137 1083 152 1200 107V220H0Z"
          fill="#153342"
        />
        <path
          d="M0 171 145 149 297 202 392 194 542 206 697 175 831 188 925 164 990 183 1111 160 1200 172V220H0Z"
          fill="#0b2430"
        />
        <path
          className="line"
          d="M-30 166C155 185 391 42 550 72S430 185 483 96Q529 21 908 92"
          stroke="#fff8daaa"
          fill="none"
          strokeDasharray="5 6"
        />
      </svg>
      <span className="mail-craft">
        <svg aria-hidden="true" viewBox="0 0 600 315">
          <path d="M3 36 591 57 161 166Z" fill="#fffcef" />
          <path d="M161 166 591 57 190 282Z" fill="#b7b1a0" />
          <path d="M106 187 591 57 276 299Z" fill="#f8f2e3" />
        </svg>
      </span>
    </div>
  );
}
