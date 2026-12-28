// Build-time art generator. Each layer is rendered with a transparent background except the sky.
type Brush = CanvasRenderingContext2D;
type Pair = [number, number];
function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const tau = Math.PI * 2;
function disc(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function polygon(c: Brush, points: Pair[], color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.closePath();
  c.fill();
}
function fade(c: Brush, y: number, end: number, colors: string[]) {
  const grad = c.createLinearGradient(0, y, 0, end);
  colors.forEach((col, i) => {
    grad.addColorStop(i / (colors.length - 1), col);
  });
  return grad;
}
function pine(
  c: Brush,
  x: number,
  y: number,
  h: number,
  color: string,
  rand: () => number,
) {
  const w = h * (0.064 + rand() * 0.095);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - h);
  const limbs = h > 34 ? 21 : 7;
  for (let i = 1; i <= limbs; i++) {
    const p = i / limbs;
    c.lineTo(x + w * p * (0.7 + rand() * 0.55), y - h * (1 - p * 0.92));
    c.lineTo(x + w * p * (0.25 + rand() * 0.35), y - h * (1 - p * 0.87));
  }
  c.lineTo(x, y);
  for (let i = limbs; i > 0; i--) {
    const p = i / limbs;
    c.lineTo(x - w * p * (0.7 + rand() * 0.55), y - h * (1 - p * 0.92));
    c.lineTo(x - w * p * (0.25 + rand() * 0.35), y - h * (1 - p * 0.83));
  }
  c.closePath();
  c.fill();
}
function ridgeLine(
  knots: Pair[],
  width: number,
  height: number,
  rand: () => number,
  roughness: number,
) {
  const a = new Float32Array(width + 1);
  function split(left: number, right: number) {
    if (right - left < 2) return;
    const mid = (left + right) >> 1;
    a[mid] =
      (a[left] + a[right]) / 2 +
      (rand() - 0.49) * ((right - left) / width) ** 0.76 * height * roughness;
    split(left, mid);
    split(mid, right);
  }
  let left = 0;
  for (const [k, y] of knots) {
    const x = Math.round(k * width);
    a[x] = height * y;
    split(left, x);
    left = x;
  }
  return a;
}
const spines: Pair[][] = [
  [
    [0, 0.38],
    [0.085, 0.425],
    [0.16, 0.34],
    [0.24, 0.45],
    [0.32, 0.412],
    [0.48, 0.505],
    [0.58, 0.42],
    [0.62, 0.46],
    [0.71, 0.38],
    [0.8, 0.425],
    [0.92, 0.315],
    [1, 0.397],
  ],
  [
    [0, 0.47],
    [0.06, 0.384],
    [0.11, 0.422],
    [0.14, 0.415],
    [0.28, 0.5],
    [0.32, 0.44],
    [0.39, 0.515],
    [0.53, 0.551],
    [0.65, 0.438],
    [0.7, 0.453],
    [0.8, 0.365],
    [0.9, 0.43],
    [1, 0.38],
  ],
  [
    [0, 0.443],
    [0.06, 0.48],
    [0.13, 0.47],
    [0.245, 0.55],
    [0.357, 0.477],
    [0.45, 0.56],
    [0.52, 0.58],
    [0.66, 0.5],
    [0.72, 0.483],
    [0.76, 0.422],
    [0.82, 0.48],
    [1, 0.385],
  ],
  [
    [0, 0.51],
    [0.14, 0.55],
    [0.27, 0.51],
    [0.36, 0.59],
    [0.47, 0.599],
    [0.57, 0.567],
    [0.62, 0.52],
    [0.69, 0.54],
    [0.83, 0.452],
    [1, 0.52],
  ],
  [
    [0, 0.514],
    [0.12, 0.577],
    [0.21, 0.55],
    [0.31, 0.618],
    [0.47, 0.632],
    [0.54, 0.624],
    [0.65, 0.581],
    [0.78, 0.54],
    [0.9, 0.495],
    [1, 0.49],
  ],
  [
    [0, 0.563],
    [0.09, 0.54],
    [0.28, 0.65],
    [0.44, 0.668],
    [0.48, 0.664],
    [0.53, 0.63],
    [0.63, 0.608],
    [0.69, 0.63],
    [0.9, 0.505],
    [1, 0.538],
  ],
];
const warm = ["#ecad81", "#da8b69", "#bb6651", "#904951", "#594052", "#253748"];
const cold = ["#806175", "#6b5371", "#534966", "#393b5a", "#28354e", "#172d40"];
const shadow = [
  "#c67d64",
  "#b56452",
  "#8c4240",
  "#523544",
  "#37354b",
  "#192f42",
];
function ridge(c: Brush, layer: number, w: number, h: number, night: boolean) {
  const rand = rng(432 + layer * 937);
  const a = ridgeLine(
    spines[layer],
    w,
    h,
    rand,
    [0.37, 0.35, 0.34, 0.27, 0.26, 0.21][layer],
  );
  const base = (night ? cold : warm)[layer],
    shade = night ? cold[Math.min(5, layer + 1)] : shadow[layer];
  c.beginPath();
  c.moveTo(0, h);
  for (let j = 0; j <= w; j++) c.lineTo(j, a[j]);
  c.lineTo(w, h);
  c.closePath();
  c.fillStyle = fade(c, h * (0.35 + layer * 0.04), h * (0.6 + layer * 0.042), [
    base,
    shade,
    night ? "#132739" : layer < 4 ? "#e79171" : "#224352",
  ]);
  c.fill();
  c.save();
  c.clip();
  // Sloping strata and crags, with cross-light from the same sun as the opening.
  for (let i = 0; i < w * 1.55; i++) {
    const x = Math.floor(rand() * w),
      y = a[x],
      size = h * (0.012 + 0.136 * rand());
    const dx = (x < w * 0.22 ? -1 : 1) * size * (0.14 + 0.47 * rand());
    const wide = Math.floor(rand() * w * 0.006 + 1);
    const lit = a[Math.min(w, x + wide)] < y === dx > 0;
    const light = night ? "#96bed807" : "#ffdda811";
    polygon(
      c,
      [
        [x, y - 1],
        [x + wide, a[Math.min(w, x + wide)] - 1],
        [x + dx, y + size],
        [x + dx * 0.48, y + size * 0.56],
      ],
      lit ? light : "#31182e0c",
    );
    if (layer < 3 && y / h < 0.42 && lit) {
      const snow = rand() * 0.25;
      polygon(
        c,
        [
          [x, y],
          [x + wide * 0.4, y - 3],
          [x + dx * snow, y + size * snow],
        ],
        night ? "#d6f6ff29" : "#ffedc82d",
      );
    }
  }
  c.restore();
  if (layer > 3) {
    for (let j = 0; j < w; j += 1 + rand() * 2)
      pine(c, j, a[j | 0] + 2, h * (0.002 + rand() * 0.012), shade, rand);
  }
}
function sky(c: Brush, w: number, h: number, night: boolean, banner: boolean) {
  const rand = rng(557);
  c.fillStyle = fade(
    c,
    0,
    0.57 * h,
    night
      ? ["#0c2435", "#173d56", "#354d68", "#986672", "#e6a482"]
      : ["#245875", "#437998", "#7ca9be", "#f1c095", "#ffb97a"],
  );
  c.fillRect(0, 0, w, h);
  const x = w * (banner ? 0.69 : 0.229),
    y = h * (banner ? 0.376 : 0.389),
    r = Math.min(h * 0.097, w * 0.078);
  const glare = c.createRadialGradient(x, y, r * 0.8, x, y, r * 3.6);
  glare.addColorStop(0, night ? "#ffeac84f" : "#ffda9480");
  glare.addColorStop(1, "#ffd59c00");
  c.fillStyle = glare;
  c.fillRect(0, 0, w, h);
  disc(c, x, y, r, night ? "#fff5d9" : "#ffe2a8");
  if (night)
    for (let i = 0; i < 460; i++)
      disc(
        c,
        rand() * w,
        h * 0.42 * rand(),
        rand() ** 3 * 1.25 + 0.12,
        "#fff9e2af",
      );
  // Narrow streaks of cirrus.
  for (const [cx, cy, span] of [
    [0.06, 0.24, 0.16],
    [0.85, 0.284, 0.29],
    [0.262, 0.347, 0.22],
    [0.63, 0.37, 0.082],
    [0.18, 0.38, 0.12],
    [0.98, 0.18, 0.19],
  ]) {
    for (let i = 0; i < 80; i++) {
      const t = rand() - 0.5,
        u = cx + t * span,
        v = cy + (rand() - 0.6) * 0.018 * Math.cos(t * Math.PI) + t * 0.006;
      const dx = w * rand() * 0.069;
      polygon(
        c,
        [
          [w * u, h * v],
          [w * u + dx, h * v - h * 0.002],
          [w * u + 0.73 * dx, h * v + h * rand() * 0.003],
        ],
        night ? "#f3e4ea13" : "#fff5d526",
      );
    }
  }
}
function lake(c: Brush, w: number, h: number, night: boolean) {
  const rand = rng(871);
  const start = h * 0.661;
  c.fillStyle = fade(
    c,
    start,
    h,
    night
      ? ["#bba5a0", "#335368", "#102939", "#0b2130"]
      : ["#ffdfa3", "#a0a7a2", "#466677", "#102e42"],
  );
  c.fillRect(0, start, w, h - start);
  for (let j = 0; j < 3000; j++) {
    const y = start + rand() * 0.29 * h,
      x = rand() * w;
    c.fillStyle = rand() > 0.65 ? "#ffe0b537" : "#15233732";
    c.fillRect(x, y, w * 0.016 * rand(), 0.3 + rand() * 0.9);
  }
  for (let i = 0; i < 680; i++) {
    const x = w * (0.417 + (rand() - 0.5) * rand() * 0.118),
      y = start + rand() * 0.19 * h;
    c.fillStyle = night ? "#fff4be6a" : "#ffe3ac90";
    c.fillRect(x, y, w * rand() * 0.012, 0.5 + rand() * 1.4);
  }
  for (let i = 0; i < 8; i++) {
    const left = i % 2 === 0,
      ratio = [0.48, 0.6, 0.32, 0.51, 0.55, 0.3, 0.26, 0.48][i],
      y = 0.67 + i * 0.032;
    const color = (
      night
        ? [
            "#193649",
            "#193347",
            "#132f42",
            "#142e3e",
            "#112736",
            "#0d2434",
            "#0a1d2c",
            "#081e29",
          ]
        : [
            "#31485a",
            "#2f4151",
            "#243a49",
            "#1c3442",
            "#182f3b",
            "#142c37",
            "#102737",
            "#0d2230",
          ]
    )[i];
    c.save();
    if (!left) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const edgeX = ratio * w;
    const a = ridgeLine(
      [
        [0, y - 0.18],
        [0.23, y - 0.136],
        [0.48, y - 0.09],
        [0.84, y - 0.013],
        [1, y],
      ],
      Math.round(edgeX),
      h,
      rand,
      0.065,
    );
    c.beginPath();
    c.moveTo(0, y * h);
    for (let k = 0; k < a.length; k++) c.lineTo(k, a[k]);
    c.lineTo(edgeX, h * y);
    c.closePath();
    c.fillStyle = fade(c, h * (y - 0.15), h * y, [
      color,
      night ? "#0c2430" : color,
      color,
    ]);
    c.fill();
    for (let k = 0; k < a.length - 4; k += 1 + rand() * 2.2) {
      const ht =
        h * (0.005 + rand() * 0.007) * (1 + i * 0.55) * (1 - k / a.length);
      pine(c, k, a[k | 0] + 1, ht, color, rand);
    }
    c.fillStyle = night ? "#0d2437aa" : "#2d394473";
    c.fillRect(0, y * h, edgeX, 1);
    for (let j = 0; j < 90; j++) {
      const x = edgeX * (0.42 + rand() * 0.51);
      const u = x / edgeX,
        py = h * y - (1 - u) * rand() * h * 0.038;
      const sz = rand() * (night ? 3.2 : 2.4);
      c.fillStyle = rand() < 0.7 ? "#ffd589" : "#ff985c";
      c.fillRect(x, py, sz, sz * 0.72);
      if (j % 4 === 0) {
        c.fillStyle = "#f3a45070";
        c.fillRect(x, y * h + 2, sz * 0.65, rand() * 6);
      }
    }
    c.restore();
  }
}
function grove(c: Brush, w: number, h: number, night: boolean) {
  const rand = rng(767);
  for (let layer = 0; layer < 3; layer++) {
    const d = 0.044 * layer;
    const a = ridgeLine(
      [
        [0, 0.676 + d],
        [0.105, 0.739 + d],
        [0.18, 0.743 + d],
        [0.3, 0.864 + d],
        [0.48, 0.916 + d],
        [0.665, 0.855 + d],
        [0.8, 0.76 + d],
        [0.9, 0.7 + d],
        [1, 0.66 + d],
      ],
      w,
      h,
      rand,
      0.112,
    );
    const col = (
      night
        ? ["#0d1f2c", "#081923", "#071520"]
        : ["#112b37", "#0d222d", "#091b25"]
    )[layer];
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, h);
    for (let j = 0; j <= w; j++) c.lineTo(j, a[j]);
    c.lineTo(w, h);
    c.fill();
    for (let j = 0; j < w; j += 1 + rand() * 4) {
      const edge = Math.abs(j / w - 0.5) * 2;
      const size =
        (0.012 + rand() ** 3 * 0.12) * (0.7 + layer * 0.74) * (edge ** 3 + 0.2);
      pine(c, j, a[j | 0] + 6, h * size, col, rand);
    }
  }
}
export function paintValley(
  root: HTMLElement,
  night: boolean,
  banner: boolean,
) {
  const plates = root.querySelectorAll("canvas");
  const ratio = 1;
  const w = Math.min(2560, Math.round(root.clientWidth * ratio)),
    h = Math.min(1520, Math.round(root.clientHeight * ratio));
  if (!w || !h) return;
  plates.forEach((el, i) => {
    el.width = w;
    el.height = h;
    const c = el.getContext("2d");
    if (!c) return;
    if (!i) {
      sky(c, w, h, night, banner);
      for (let j = 0; j < 3; j++) ridge(c, j, w, h, night);
    }
    if (i === 1) {
      for (let j = 3; j < 6; j++) ridge(c, j, w, h, night);
      lake(c, w, h, night);
    }
    if (i === 2) grove(c, w, h, night);
  });
}
export function fiber() {
  const can = document.createElement("canvas");
  can.width = can.height = 180;
  const c = can.getContext("2d");
  if (!c) return "";
  const pixels = c.createImageData(180, 180),
    rand = rng(328);
  for (let p = 0; p < pixels.data.length; p += 4) {
    const v = rand() * 255;
    pixels.data.set([v, v, v, 255], p);
  }
  c.putImageData(pixels, 0, 0);
  return "url(" + can.toDataURL() + ")";
}
