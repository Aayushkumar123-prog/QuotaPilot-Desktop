import { useEffect, useRef } from "react";
import land from "./land.json";

export function Wing() {
  return (
    <svg
      aria-hidden="true"
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="currentColor"
    >
      <path d="M.5 16 35 2 21 35l-5-13 11-12-14.7 10z" />
      <path d="m4 31 5-9 4.6 1.8z" />
    </svg>
  );
}
export function Logo() {
  return (
    <a className="logo" href="#home">
      <Wing />
      QuotaPilot
    </a>
  );
}

function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx,
    r = 335,
    pi = Math.PI,
    rad = pi / 180;
  let seed = 89;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  c.setTransform(2, 0, 0, 2, 800, 800);
  c.clearRect(-400, -400, 800, 800);
  function project(lon: number, lat: number) {
    const x = Math.cos(lat * rad) * Math.sin((lon - 33) * rad),
      y = Math.sin(lat * rad),
      z = Math.cos(lat * rad) * Math.cos((lon - 33) * rad);
    const v = z * Math.sin(0.47) - y * Math.cos(0.47),
      depth = z * Math.cos(0.47) + y * Math.sin(0.47);
    return [(x * 0.974 + v * 0.226) * r, (v * 0.974 - x * 0.226) * r, depth];
  }
  function arc(radius: number) {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * pi);
  }
  const wash = c.createRadialGradient(-158, -227, 0, 0, 0, 355);
  wash.addColorStop(0, "#434f43");
  wash.addColorStop(0.37, "#222b25");
  wash.addColorStop(0.8, "#0b100e");
  wash.addColorStop(1, "#080b0a");
  arc(r);
  c.fillStyle = wash;
  c.fill();
  for (let i = 0; i < 30; i++) {
    c.beginPath();
    let on = false;
    for (let j = -180; j <= 180; j += 1) {
      const [x, y, d] =
        i < 12 ? project(j, i * 15 - 90) : project(i * 20, j / 2);
      if (d < 0) {
        on = false;
        continue;
      }
      if (!on) c.moveTo(x, y);
      else c.lineTo(x, y);
      on = true;
    }
    c.lineWidth = 0.55;
    c.strokeStyle = "rgba(197,222,200,.17)";
    c.stroke();
  }
  for (let i = 0; i < land.length; i++) {
    const row = land[i],
      lat = -74 + i * 0.42,
      step = 0.44 / Math.cos(lat * rad);
    for (let j = 1; j < row.length; j += 2) {
      for (
        let lon = Math.ceil(row[j - 1] / 100 / step) * step;
        lon < row[j] / 100;
        lon += step
      ) {
        const [x, y, z] = project(lon, lat);
        if (z < 0) continue;
        const light = Math.min(
          1,
          Math.max(
            0.03,
            0.36 - (0.54 * y) / r - (0.29 * x) / r + 0.26 * (1 - z),
          ),
        );
        const noise = rand(),
          size = (0.72 + noise * 0.87) * (0.82 + z * 0.18);
        c.fillStyle = noise > 0.976 ? "#e1ffab" : "#d9e4d9";
        c.globalAlpha = Math.min(0.97, (0.38 + noise * 0.85) * light + 0.07);
        c.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
  }
  for (let i = 0; i < 17000; i++) {
    const angle = rand() * 2 * pi,
      dist = r * (1 - rand() ** 3 * 0.52),
      x = dist * Math.cos(angle),
      y = dist * Math.sin(angle);
    c.fillStyle = "#dafda7";
    c.globalAlpha = rand() * 0.48 * Math.max(0.02, 0.38 - y / 510 - x / 670);
    c.fillRect(x, y, 0.8, 0.8);
  }
  c.globalAlpha = 1;
  const edge = c.createRadialGradient(0, 0, r * 0.77, 0, 0, r);
  edge.addColorStop(0, "#c2ffa000");
  edge.addColorStop(0.78, "#cfffb009");
  edge.addColorStop(0.98, "#dfffba30");
  edge.addColorStop(1, "#efffe499");
  arc(r);
  c.fillStyle = edge;
  c.fill();
  const shade = c.createLinearGradient(-200, -205, 120, 300);
  shade.addColorStop(0, "#03060400");
  shade.addColorStop(0.63, "#04080545");
  shade.addColorStop(1, "#080b09ed");
  arc(r);
  c.fillStyle = shade;
  c.fill();
}
export const nodes = [
  {
    name: "Groq",
    x: 159,
    y: 300,
    path: "M357 414 Q226 150 159 300",
    base: 84,
    ms: 142,
  },
  {
    name: "Gemini",
    x: 494,
    y: 193,
    path: "M357 414 Q347 146 494 193",
    base: 63,
    ms: 219,
  },
  {
    name: "Cerebras",
    x: 590,
    y: 475,
    path: "M357 414 Q548 264 590 475",
    base: 42,
    ms: 186,
  },
  {
    name: "OpenRouter",
    x: 267,
    y: 590,
    path: "M357 414 Q174 460 267 590",
    base: 18,
    ms: 274,
  },
];
export function Globe({
  levels,
  selected,
  toggle,
  paused,
}: {
  levels: number[];
  selected: number;
  toggle: (i: number) => void;
  paused: boolean;
}) {
  const earth = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (earth.current) paint(earth.current);
  }, []);
  return (
    <div className={"globe " + (paused ? "paused" : "")}>
      <canvas width="1600" height="1600" ref={earth} />
      <svg
        viewBox="0 0 800 800"
        className="orbits"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="#cadbc2" strokeWidth=".7" opacity=".28">
          <circle cx="400" cy="400" r="363" strokeDasharray="1 6" />
          <circle
            cx="400"
            cy="400"
            r="354"
            strokeDasharray="101 92 3 17 2 5 45 84"
          />
          <ellipse
            cx="400"
            cy="400"
            rx="458"
            ry="175"
            transform="rotate(-28 400 400)"
            strokeDasharray="615 98 9 4 90 300"
          />
          <ellipse
            cx="400"
            cy="400"
            rx="426"
            ry="206"
            transform="rotate(32 400 400)"
            strokeDasharray="80 4 2 6 194 475"
          />
          <path
            d="M-40 484Q385 -46 873 333 M70 645Q427 287 844 445 M42 363Q300 610 710 527 M260 70Q440 260 792 275"
            strokeDasharray="3 4"
          />
        </g>
        {[
          [73, 210],
          [190, 105],
          [600, 112],
          [121, 638],
          [623, 681],
          [65, 463],
          [703, 255],
        ].map(([x, y]) => (
          <path
            key={x}
            d={"M" + x + " " + y + " h9 m-4.5 -4.5v9"}
            stroke="#acb8aa"
            opacity=".6"
          />
        ))}
        {nodes.map((n, i) => {
          const on = i === selected,
            down = !levels[i],
            color = down ? "#ff805a" : on ? "#c2fb70" : "#cdd9cd";
          return (
            <g key={n.name} stroke={color}>
              <path
                d={n.path}
                opacity={on ? 1 : 0.58}
                strokeWidth={on ? 1.9 : 1.1}
                strokeDasharray={down ? "4 7" : undefined}
              />
              {on && (
                <>
                  <path
                    d={n.path}
                    strokeWidth="6"
                    className="soft"
                    opacity=".5"
                  />
                  <path
                    d={n.path}
                    stroke="#fff"
                    pathLength="100"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="6 94"
                    className="packet"
                  />
                </>
              )}
              <circle cx={n.x} cy={n.y} r={on ? 12 : 9} opacity=".6" />
              <circle cx={n.x} cy={n.y} r="4" fill={color} className="pin" />
            </g>
          );
        })}
      </svg>
      <div className="origin">
        <Wing />
      </div>
      <fieldset aria-label="Simulated network. Toggle a provider to take it offline or restore it.">
        {nodes.map((n, i) => (
          <button
            type="button"
            key={n.name}
            className={
              "tag " + (i === selected ? "chosen" : !levels[i] ? "down" : "")
            }
            style={{ left: n.x / 8 + "%", top: n.y / 8 + "%" }}
            aria-label={n.name + (levels[i] ? " · Take offline" : " · Restore")}
            title={levels[i] ? "Simulate outage" : "Restore provider"}
            onClick={() => toggle(i)}
          >
            <span>{n.name}</span>
            <em>{levels[i] ? levels[i] + "%" : "OFF"}</em>
            <i style={{ width: levels[i] + "%" }} />
          </button>
        ))}
      </fieldset>
    </div>
  );
}
