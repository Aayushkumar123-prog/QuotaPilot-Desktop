const clamp = (n: number) => Math.max(0, Math.min(n, 1));
function ease(n: number) {
  const a = clamp(n);
  return a * a * (3 - 2 * a);
}
type Point = [number, number];
export function landscape(canvas: HTMLCanvasElement, p: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx,
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = Math.min(1.65, devicePixelRatio);
  if (
    canvas.width !== Math.round(w * ratio) ||
    canvas.height !== Math.round(h * ratio)
  ) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  const horizon = h * (0.594 - 0.105 * ease(p)),
    mid = w * 0.5;
  const grad = c.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, "#0b2430");
  grad.addColorStop(0.43, "#335b70");
  grad.addColorStop(0.72, "#be8270");
  grad.addColorStop(0.94, "#ffbc84");
  grad.addColorStop(1, "#ffce97");
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  let seed = 431;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function dot(x: number, y: number, r: number, col: string) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function polygon(points: Point[], col: string | CanvasGradient) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function beam(a: Point, b: Point, col: string, weight = 1) {
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.strokeStyle = col;
    c.lineWidth = weight;
    c.stroke();
  }
  for (let j = 0; j < 170; j++)
    dot(
      random() * w,
      random() * horizon * 0.69,
      0.35 + random() * 0.8,
      "#fff8d868",
    );
  const sun = Math.min(w, h) * 0.106;
  const glow = c.createRadialGradient(
    mid,
    horizon * 0.89,
    sun * 0.72,
    mid,
    horizon * 0.89,
    sun * 3.1,
  );
  glow.addColorStop(0, "#fff7c681");
  glow.addColorStop(1, "#ffc57200");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, horizon);
  dot(mid, horizon * 0.89, sun, "#fff1bd");
  const layers = ["#bf7560", "#965657", "#634753", "#3a3747", "#172d3b"];
  layers.forEach((col, layer) => {
    const points: Point[] = [[0, h]];
    let rough = 0;
    for (let j = 0; j <= 500; j++) {
      const x = (j / 500 - 0.5) * (1 + p * layer * 0.09);
      rough = rough * 0.91 + (random() - 0.5) * 0.011;
      const mountain =
        Math.abs(x) * (0.27 + layer * 0.024) +
        rough +
        0.029 * Math.sin(x * 23 + layer) +
        0.012 * Math.sin(x * 84 + layer);
      points.push([
        (x + 0.5) * w,
        horizon - h * (0.088 + mountain - 0.031 * layer),
      ]);
    }
    points.push([w, h]);
    polygon(points, col);
  });
  const asphalt = c.createLinearGradient(0, horizon, 0, h);
  asphalt.addColorStop(0, "#1a303b");
  asphalt.addColorStop(1, "#081c29");
  c.fillStyle = asphalt;
  c.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < 480; i++) {
    const ry = random() ** 3;
    const x = random() * w;
    if (Math.abs(x - mid) > w * (0.055 + 0.24 * ry))
      dot(
        x,
        horizon + h * (0.003 + ry * 0.089),
        0.35 + random() ** 3 * 1.3,
        random() > 0.24 ? "#ffd097b8" : "#f4744cba",
      );
  }
  const half = Math.min(w * 0.64, h * 0.77);
  function ground(x: number, z: number): Point {
    return [mid + x * half * z, horizon + (h - horizon) * z];
  }
  polygon(
    [ground(-1, 0.015), ground(1, 0.015), ground(1, 1), ground(-1, 1)],
    "#34434d",
  );
  for (const s of [-1, 1]) {
    beam(ground(s * 0.91, 0.01), ground(s * 0.91, 1), "#ffefd0af", 1.5);
    beam(ground(s * 1.38, 0.01), ground(s * 1.38, 1), "#f9aa652f");
  }
  for (let j = 0; j < 62; j++) {
    const k = j - ((p * 12) % 1),
      z = 0.91 / (1 + k * 0.36),
      z2 = 0.91 / (1 + (k + 0.52) * 0.36);
    polygon(
      [
        ground(-0.016, z),
        ground(0.016, z),
        ground(0.016, z2),
        ground(-0.016, z2),
      ],
      "#eee4cdcb",
    );
    for (const s of [-1, 1]) {
      const [x, y] = ground(s, z);
      const r = 1.08 + 5 * z;
      dot(x, y, r * 3, "#ffa95815");
      dot(x, y, r * 1.75, "#ffb75838");
      dot(x, y, r, "#ffb26b");
      dot(x, y, r * 0.6, "#fff7db");
      const [xx, yy] = ground(s * 1.36, z);
      dot(xx, yy, r * 0.62, "#76dafe");
    }
  }
  // Five folded paper surfaces, rotated from a side view into a rear approach.
  const align = ease((p - 0.03) / 0.72),
    yaw = 1.03 * (1 - align);
  const roll =
    -0.24 * Math.cos(p * 9) * (1 - align) +
    0.34 * Math.sin(p * 7) * (1 - align);
  const scale =
    Math.min(w * 0.335, h * 0.53) *
    (1 - 0.55 * ease(p * 0.98)) *
    (1 + 13 * ease((p - 0.86) / 0.14));
  const cx = mid + w * (-0.17 * Math.cos(p * 7)) * (1 - align),
    cy = h * (0.57 + 0.06 * Math.sin(p * 6) + 0.12 * align);
  const pitch = 0.52 - 0.19 * align;
  function vertex(a: number, b: number, d: number): Point {
    const xx = a * Math.cos(yaw) + b * Math.sin(yaw),
      zz = b * Math.cos(yaw) - a * Math.sin(yaw);
    const yy = -zz * Math.sin(pitch) - d * Math.cos(pitch);
    const t = scale / (1 + 0.16 * zz);
    return [
      cx + t * (xx * Math.cos(roll) - yy * Math.sin(roll)),
      cy + t * (xx * Math.sin(roll) + yy * Math.cos(roll)),
    ];
  }
  const tip = vertex(0, 0.78, 0),
    fin = vertex(0, -0.39, -0.28);
  const l = vertex(-0.065, -0.4, 0.01),
    r = vertex(0.065, -0.4, 0.01);
  const left = vertex(-0.585, -0.57, 0.11),
    right = vertex(0.585, -0.57, 0.11);
  const paper = c.createLinearGradient(...left, ...right);
  paper.addColorStop(0, "#fff9ea");
  paper.addColorStop(1, "#dfd6be");
  c.save();
  c.shadowBlur = 22;
  c.shadowOffsetY = 16;
  c.shadowColor = "#07161f55";
  polygon([tip, left, l, fin, r, right], "#e5d7c2");
  c.restore();
  polygon([tip, l, fin], "#b3a28a");
  polygon([tip, r, fin], "#766e68");
  polygon([tip, left, l], paper);
  polygon([tip, right, r], "#fffdf3");
  beam(tip, right, "#fff", 1);
  beam(tip, l, "#fff", 1);
  for (const j of [0.15, 0.2])
    polygon(
      [
        vertex(j, -0.432, 0.043),
        vertex(j + 0.038, -0.444, 0.048),
        vertex(j - 0.044, -0.175, 0.038),
        vertex(j - 0.077, -0.168, 0.032),
      ],
      "#ba492d",
    );
}
