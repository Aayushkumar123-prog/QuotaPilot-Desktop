// Alpine topography. z follows the stream, y measures elevation from the water.
export type Point = [number, number, number];
type RGB = [number, number, number];
const { sin, cos, abs, pow, PI, max, min } = Math;
export const river = (z: number) =>
  56 * sin(0.008 * z) + 31 * sin(0.014 * z - 2) + 28;
export function altitude(z: number) {
  return 56 + 10 * cos(z * 0.012) + 14 * cos(z * 0.0065) + 14 * sin(z * 0.018);
}
const limit = (f: number) => max(0, min(1, f));
function colour(hex: number): RGB {
  return [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const shade = (a: RGB, f: number): RGB => [a[0] * f, a[1] * f, a[2] * f];
export const gates = [268, 620, 970];
export const distance = 1120;
export function sculpt() {
  let seed = 7329;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const buffer = new Float32Array(320000 * 7);
  let pos = 0,
    kind = 0;
  function put(p: Point, c: RGB) {
    buffer[pos++] = p[0];
    buffer[pos++] = p[1];
    buffer[pos++] = p[2];
    buffer[pos++] = c[0];
    buffer[pos++] = c[1];
    buffer[pos++] = c[2];
    buffer[pos++] = kind;
  }
  function tri(a: Point, b: Point, c: Point, co: RGB) {
    put(a, co);
    put(b, co);
    put(c, co);
  }
  function quad(a: Point, b: Point, c: Point, d: Point, co: RGB) {
    tri(a, b, c, co);
    tri(c, d, a, co);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: RGB,
  ) {
    const a: Point = [x - w, y, z - d],
      b: Point = [x + w, y, z - d],
      l: Point = [x - w, y, z + d],
      r: Point = [x + w, y, z + d];
    const up = (v: Point): Point => [v[0], v[1] + h, v[2]];
    quad(a, b, up(b), up(a), shade(c, 0.84));
    quad(a, l, up(l), up(a), shade(c, 1.16));
    quad(b, r, up(r), up(b), shade(c, 0.54));
    quad(up(a), up(b), up(r), up(l), shade(c, 1.12));
  }
  // Snow breaks into discontinuous bands on sunlit faces.
  const ice = colour(0xfff1cc),
    blue = colour(0x496078),
    rose = colour(0xdb8158);
  function facet(a: Point, b: Point, c: Point, high: boolean) {
    const ax = b[0] - a[0],
      ay = b[1] - a[1],
      az = b[2] - a[2];
    const bx = c[0] - a[0],
      by = c[1] - a[1],
      bz = c[2] - a[2];
    const x = az * by - ay * bz,
      y = ax * bz - az * bx,
      z = ay * bx - ax * by;
    const n = (-x * 0.91 + y * 0.48 + z * 0.32) / (Math.hypot(x, y, z) || 1);
    const h = (a[1] + b[1] + c[1]) / 3;
    if (high) {
      const snowy = h > 177 + rnd() * 61 - 40 * n;
      const tint = mix(blue, rose, limit(0.35 + n * 0.76));
      tri(
        a,
        b,
        c,
        shade(
          snowy ? mix(colour(0x92a4b8), ice, limit(0.53 + n)) : tint,
          0.89 + rnd() * 0.17,
        ),
      );
    } else {
      const tint = mix(
        colour(0x153547),
        colour(0x768778),
        limit(n * 0.78 + 0.08),
      );
      const rock = mix(
        colour(0x2d414f),
        colour(0xcc7051),
        limit(0.34 + n * 0.86),
      );
      tri(
        a,
        b,
        c,
        shade(mix(tint, rock, limit((h - 38) / 86)), 0.87 + 0.2 * rnd()),
      );
    }
  }
  // Fixed distant massif translates at a fraction of camera speed.
  kind = 1;
  for (let band = 0; band < 3; band++) {
    let last: Point[] = [];
    for (let j = 0; j <= 12; j++) {
      const row: Point[] = [];
      for (let k = 0; k <= 184; k++) {
        const x = (k - 92) * 27 + rnd() * 14,
          z = 830 + band * 265 + j * 24 + rnd() * 9;
        const u = x + band * 147 + j * 11;
        const peak =
          82 +
          abs(89 * cos(u * 0.0053)) +
          abs(46 * sin(u * 0.016)) +
          abs(24 * cos(u * 0.028)) +
          rnd() * 29 +
          band * 35;
        const h =
          peak * pow(j / 12, 0.72) -
          45 +
          14 * rnd() -
          52 * Math.exp((-x * x) / 54000);
        row.push([x, h, z]);
        if (j && k) {
          facet(last[k - 1], last[k], row[k], true);
          facet(last[k - 1], row[k], row[k - 1], true);
        }
      }
      last = row;
    }
  }
  kind = 0;
  function width(z: number) {
    return 45 + 19 * cos(z * 0.012) + 10 * sin(z * 0.026);
  }
  function land(x: number, z: number) {
    const d = max(0, abs(x - river(z)) - width(z));
    const h =
      0.32 +
      0.13 * sin(x * 0.024 + z * 0.019) +
      0.12 * cos(z * 0.038 - x * 0.01) +
      0.06 * cos(x * 0.09 + z * 0.021) +
      0.047 * sin(z * 0.104 + x * 0.15);
    return (
      d * h +
      max(0, d - 95) * (0.16 + 0.21 * sin(z * 0.026)) +
      max(0, d - 240) * 0.16
    );
  }
  const pine = colour(0x092831),
    fir = colour(0x31545b);
  function tree(x: number, y: number, z: number, h: number) {
    const w = h * (0.11 + rnd() * 0.085);
    const c = mix(pine, fir, rnd() * 0.9);
    const peak: Point = [x, y + h, z],
      base: Point = [x, y, z - w * 0.78];
    tri([x - w, y, z], base, peak, shade(c, 1.21));
    tri(peak, base, [x + w, y, z], shade(c, 0.76));
    if (h > 9) {
      const low: Point = [x, y + h * 0.31, z - w * 0.87];
      tri([x - w * 0.88, y + h * 0.31, z], low, peak, shade(c, 1.48));
      tri(peak, low, [x + w * 0.88, y + h * 0.31, z], c);
    }
  }
  for (const side of [-1, 1]) {
    let last: Point[] = [];
    for (let j = 0; j <= 169; j++) {
      const row: Point[] = [];
      for (let i = 0; i <= 23; i++) {
        const z = j * 13 - 95 + rnd() * 6;
        const x =
          river(z) + side * (width(z) + pow(i, 1.6) * 3.5 - 8 + rnd() * 4);
        const y = i === 0 ? -8 : land(x, z);
        row.push([x, y, z]);
        if (j && i) {
          const a = last[i - 1],
            b = last[i],
            c = row[i],
            d = row[i - 1];
          if (side > 0) {
            facet(a, b, c, false);
            facet(c, d, a, false);
          } else {
            facet(c, b, a, false);
            facet(a, d, c, false);
          }
          if (i > 1 && i <= 15 && z < 1720) {
            const count = rnd() < 0.28 ? 0 : 1 + Math.floor(rnd() * 3.6);
            for (let t = 0; t < count; t++) {
              const l = rnd(),
                m = rnd();
              const point = (k: number) =>
                a[k] + l * (b[k] - a[k]) + m * (d[k] - a[k]);
              tree(point(0), point(1) - 2, point(2), 5 + rnd() * 10);
            }
          }
        }
      }
      last = row;
    }
  }
  // Chalet windows, pitched roofs and a row of waterside villages.
  const red = colour(0xc64328),
    bone = colour(0xf9da9d),
    steel = colour(0x213142),
    light = colour(0xffcf75);
  for (const [offset, sign] of [
    [135, -1],
    [270, 1],
    [534, -1],
    [735, 1],
    [845, -1],
    [1185, 1],
  ]) {
    for (let i = 0; i < 16; i++) {
      const z = offset + rnd() * 72,
        x = river(z) + sign * (width(z) + 6 + rnd() * 38);
      const y = land(x, z),
        w = 2 + rnd() * 2;
      box(x, y - 3, z, w, 7, 3, bone);
      for (const s of [-1, 1]) {
        quad(
          [x + s * (w + 0.6), y + 4, z - 3.6],
          [x, y + 6.8, z - 3.6],
          [x, y + 6.8, z + 3.6],
          [x + s * (w + 0.6), y + 4, z + 3.6],
          shade(red, s < 0 ? 1 : 0.53),
        );
        box(x + s * w * 0.43, y + 1, z - 3.1, 0.46, 1.25, 0.08, light);
      }
      tri(
        [x - w, y + 4, z - 3],
        [x + w, y + 4, z - 3],
        [x, y + 6.8, z - 3],
        bone,
      );
    }
  }
  // Railway viaducts cross the lake. Build arch segments around the opening.
  for (const z of [197, 760, 1248]) {
    const x = river(z),
      h = z === 197 ? 24 : 19;
    for (let i = -5; i < 5; i++) {
      const start = x + i * 24;
      box(start, -3, z, 1.6, h + 3, 2, steel);
      for (let k = 0; k < 10; k++) {
        const arch = (t: number): Point => [
          start + 12 - 10.7 * cos((PI * t) / 10),
          h - 11 + 9.9 * sin((PI * t) / 10),
          z - 2,
        ];
        const a = arch(k),
          b = arch(k + 1);
        quad(a, b, [b[0], h, z - 2], [a[0], h, z - 2], steel);
        quad(a, b, [b[0], b[1], z + 2], [a[0], a[1], z + 2], shade(steel, 1.7));
      }
    }
    box(x, h, z, 121, 1.55, 2.35, steel);
    kind = -z; // Give every vertex of this train the same displacement.
    for (let i = 0; i < 6; i++) {
      const xx = x + (i - 3) * 11;
      box(xx, h + 1.5, z, 5.3, 3.7, 1.73, red);
      box(xx, h + 5.1, z, 5.3, 0.4, 1.72, bone);
      for (let w = -4; w <= 4; w += 2)
        box(xx + w, h + 3, z - 1.76, 0.61, 1.4, 0.05, light);
    }
    kind = 0;
  }
  // Taper each gore of the balloon separately and light it along the seam.
  for (const [z, offset, y, r] of [
    [176, 129, 98, 15],
    [313, -95, 82, 8],
    [550, -58, 65, 16],
    [621, 105, 105, 12],
    [874, 48, 86, 19],
    [1098, -42, 100, 13],
    [1363, 113, 110, 21],
    [1512, -68, 94, 10],
  ]) {
    const x = (z === 176 ? 0 : river(z)) + offset;
    kind = z; // Per-envelope anchor for rigid drift and distance culling.
    function balloon(i: number, j: number): Point {
      const t = (PI * j) / 16;
      const a = (i / 36) * PI * 2;
      const w = r * sin(t) * (0.95 + 0.23 * cos(t)) * (i % 3 === 0 ? 0.967 : 1);
      return [
        x + w * cos(a),
        y + r * (1.17 * cos(t) - 0.3 * pow(t / PI, 4)),
        z + w * sin(a),
      ];
    }
    for (let i = 0; i < 36; i++) {
      for (let j = 0; j < 15; j++) {
        const stripe = Math.floor(i / 3) % 2;
        const col = j < 2 || j === 13 || j === 11 ? red : stripe ? bone : red;
        const l =
          0.8 -
          0.34 * cos(((i + 0.5) / 36) * 2 * PI) +
          0.22 * cos(j * 0.2) +
          (i % 3 === 2 ? 0.065 : 0);
        quad(
          balloon(i, j),
          balloon(i + 1, j),
          balloon(i + 1, j + 1),
          balloon(i, j + 1),
          shade(col, l),
        );
      }
    }
    const low = y - r * 1.77;
    box(x, low, z, r * 0.105, r * 0.18, r * 0.11, steel);
    for (const i of [-1, 1])
      quad(
        [x + i * r * 0.08, low, z],
        [x + i * r * 0.094, low, z],
        [x + i * r * 0.15, y - r * 1.27, z],
        [x + i * r * 0.135, y - r * 1.27, z],
        steel,
      );
  }
  kind = 4;
  quad([-900, 0, -20], [900, 0, -20], [900, 0, 2250], [-900, 0, 2250], ice);
  kind = 5;
  for (const z of gates) {
    const x = river(z),
      y = altitude(z);
    const ring = (i: number, r: number): Point => [
      x + cos((i * PI) / 64) * r,
      y + sin((i * PI) / 64) * r,
      z,
    ];
    for (let i = 0; i < 128; i++) {
      const c = i % 8 < 4 ? colour(0xff6624) : colour(0xfff3bd);
      quad(ring(i, 28), ring(i + 1, 28), ring(i + 1, 29.1), ring(i, 29.1), c);
      if (i % 4 === 0)
        quad(
          ring(i, 30),
          ring(i + 1, 30),
          ring(i + 1, 30.5),
          ring(i, 30.5),
          bone,
        );
    }
  }
  if (pos > buffer.length) throw new Error("Relief mesh is too large");
  // Pack triangles into contiguous depth ranges once. Keep the sky-facing
  // massif and lake independent of the moving window.
  const buckets = Array.from({ length: 26 }, () => [] as number[]);
  for (let i = 0; i < pos; i += 21) {
    const k = buffer[i + 6],
      near = Math.min(buffer[i + 2], buffer[i + 9], buffer[i + 16]);
    const b =
      k === 1
        ? 25
        : k === 4
          ? 24
          : Math.min(23, Math.max(0, Math.floor(near / 100) + 1));
    buckets[b].push(i);
  }
  const vertices = new Float32Array(pos);
  let offset = 0;
  const chunks = buckets.map((list, b) => {
    const first = offset / 7;
    let far = -Infinity;
    for (const i of list) {
      far = Math.max(far, buffer[i + 2], buffer[i + 9], buffer[i + 16]);
      for (let j = 0; j < 21; j++) vertices[offset++] = buffer[i + j];
    }
    return {
      first,
      count: list.length * 3,
      near: (b - 1) * 100,
      far,
      always: b >= 24,
    };
  });
  return { vertices, chunks };
}
