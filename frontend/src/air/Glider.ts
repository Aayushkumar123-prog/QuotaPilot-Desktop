import type { Point } from "./Relief";
import { distance, river, gates } from "./Relief";
// Paper faces projected in camera space. Keep the keel between the wing folds
// when banking, with a pair of fading ribbons attached to the outer tips.
export function glider(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return null;
  const trails: Point[][] = [[], []];
  let previous = -1;
  return (p: number, x: number, y: number, angle: number, night: number) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    if (
      canvas.width !== Math.round(w * ratio) ||
      canvas.height !== Math.round(h * ratio)
    ) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      for (const list of trails) list.length = 0;
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const { sin, cos, min } = Math;
    const u = p * distance;
    const size = min(w * 0.192, h * 0.152) * (1 + 0.06 * cos(p * 29));
    // The rings shed tiny paper flecks. Derive the whole effect from position
    // so it stays in sync when the flight is paused or played backwards.
    for (const gate of gates) {
      const age = (u - gate + 30) / 98;
      if (age < 0 || age > 1) continue;
      c.save();
      c.globalAlpha = Math.sin(Math.PI * age) * 0.96;
      for (let i = 0; i < 62; i++) {
        const a = i * 2.39996 + age * 0.22;
        const radius =
          (0.12 + 0.78 * age) * h * (0.62 + 0.39 * Math.sin(i * 51));
        const dx = w / 2 + radius * cos(a) * 1.36,
          dy = h * 0.53 + radius * sin(a) + age * age * h * 0.1;
        const len = (0.004 + 0.021 * age) * h;
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(dx + len * cos(a), dy + len * sin(a));
        c.lineWidth = 1 + (i % 4) * 0.68;
        c.strokeStyle = i % 4 === 0 ? "#ef7b34" : "#ffefb7";
        c.stroke();
      }
      c.restore();
    }
    const tilt = (river(u + 90) - river(u)) / 90;
    const roll = -0.34 * tilt - angle * 0.43 + x * 0.06 + 0.042 * sin(p * 52);
    const yaw = angle * 0.23 + 0.23 * tilt + 0.07 * sin(12 * p);
    const pitch = 0.375 - y * 0.08 + 0.06 * cos(p * 25);
    const centreX = w * 0.5 + x * w * 0.215,
      centreY = h * (0.587 - y * 0.208 + 0.014 * cos(34 * p));
    const project = (v: Point): Point => {
      const [a, b, l] = v;
      const X = a * cos(roll) - b * sin(roll),
        Y = a * sin(roll) + b * cos(roll);
      const dx = X * cos(yaw) + l * sin(yaw),
        dz = l * cos(yaw) - X * sin(yaw);
      const dy = Y * cos(pitch) + dz * sin(pitch);
      const d = dz * cos(pitch) - Y * sin(pitch);
      const focal = (size * 4.65) / (4.65 + d);
      return [centreX + dx * focal, centreY - dy * focal, d];
    };
    const nose: Point = [0, 0, 1.55],
      keel: Point = [0, -0.285, -0.6];
    const wing = (s: number): Point => [1.04 * s, 0.108, -0.83];
    const hinge = (s: number): Point => [0.067 * s, 0.0, -0.5];
    const tip = project(nose);
    const dt = p - previous;
    previous = p;
    for (const [i, s] of [-1, 1].entries()) {
      const list = trails[i];
      if (dt < 0 || dt > 0.033) list.length = 0;
      const start = project(wing(s));
      if (dt > 0) {
        for (const v of list) {
          v[2] += dt;
          v[1] += dt * h * 8.7;
          v[0] += dt * (v[0] - w * 0.5) * 4.2;
        }
        if (
          list.length > 75 ||
          (list.at(-1) && list[list.length - 1][2] > 0.085)
        )
          list.pop();
        list.unshift([start[0], start[1], 0]);
      }
      const gradient = c.createLinearGradient(0, start[1], 0, h);
      gradient.addColorStop(0, "rgba(255,252,222,.78)");
      gradient.addColorStop(1, "rgba(255,240,209,.02)");
      c.beginPath();
      c.moveTo(start[0], start[1]);
      for (let j = 1; j < list.length; j++) {
        const a = list[j - 1],
          b = list[j];
        c.quadraticCurveTo(
          a[0],
          a[1],
          (a[0] + b[0]) * 0.5,
          (a[1] + b[1]) * 0.5,
        );
      }
      c.strokeStyle = gradient;
      c.lineWidth = 1.4;
      c.stroke();
    }
    function path(
      points: Point[],
      fill: string | CanvasGradient,
      stroke?: string,
    ) {
      if (!c) return;
      c.beginPath();
      c.moveTo(points[0][0], points[0][1]);
      for (const point of points.slice(1)) c.lineTo(point[0], point[1]);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 0.76;
        c.stroke();
      }
    }
    const bottom = project(keel);
    path([tip, project(hinge(-1)), bottom, project(hinge(1))], "#605750");
    for (const side of yaw > 0 ? [1, -1] : [-1, 1]) {
      const fold = project(hinge(side)),
        edge = project(wing(side));
      path([tip, bottom, fold], side === 1 ? "#8f806c" : "#cdc3a9");
      const g = c.createLinearGradient(edge[0], edge[1], tip[0], tip[1]);
      const lit = side === -1 ? roll > -0.1 : roll < -0.25;
      g.addColorStop(
        0,
        night > 0.55
          ? lit
            ? "#eeebed"
            : "#9eaec9"
          : lit
            ? "#fff6de"
            : "#ccbfa9",
      );
      g.addColorStop(1, night > 0.55 ? "#fff5dd" : "#fffefa");
      path([tip, fold, edge], g, "#fff8df");
      const mark = (a: number, b: number): Point => [
        tip[0] * (1 - a - b) + edge[0] * a + fold[0] * b,
        tip[1] * (1 - a - b) + edge[1] * a + fold[1] * b,
        0,
      ];
      for (const k of [0.74, 0.82, 0.9]) {
        path(
          [
            mark(k, 0),
            mark(k + 0.04, 0),
            mark(k + 0.04, 0.96 - k),
            mark(k, 1 - k),
          ],
          "#c04729",
        );
      }
      path([mark(0.0, 0.98), mark(0.028, 0.972), tip], "#f9ecd7");
    }
  };
}

// A locally synthesised wind bed and a small, repeating chord sequence.
export function soundscape() {
  const ctx = new AudioContext();
  void ctx.resume();
  const mix = ctx.createGain();
  mix.gain.value = 0.0001;
  mix.connect(ctx.destination);
  mix.gain.exponentialRampToValueAtTime(0.36, ctx.currentTime + 1.25);
  const bed = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = bed.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() - 0.5;
  const wind = ctx.createBufferSource(),
    cut = ctx.createBiquadFilter(),
    vol = ctx.createGain();
  cut.type = "lowpass";
  cut.frequency.value = 600;
  vol.gain.value = 0.39;
  wind.loop = true;
  wind.buffer = bed;
  wind.connect(cut);
  cut.connect(vol);
  vol.connect(mix);
  wind.start();
  let last = -1;
  let milestone = 0;
  function pluck(f: number, gain: number, delay: number) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(),
      v = ctx.createGain();
    o.frequency.value = f;
    v.gain.value = 0.0001;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(gain, t + 0.075);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 3.1);
    o.connect(v);
    v.connect(mix);
    o.start(t);
    o.stop(t + 3.2);
    o.onended = () => {
      v.disconnect();
      o.disconnect();
    };
  }
  return {
    tick(p: number, steer: number) {
      cut.frequency.setTargetAtTime(
        480 + Math.abs(steer) * 540,
        ctx.currentTime,
        0.14,
      );
      const passed = gates.filter((g) => g < p * distance).length;
      if (passed > milestone) {
        pluck(523.25, 0.082, 0);
        pluck(783.99, 0.076, 0.095);
        pluck(1046.5, 0.045, 0.175);
      }
      milestone = passed;
      const chord = Math.floor(8 * p);
      if (chord === last) return;
      last = chord;
      const tones = [
        [196, 293.66, 392, 587.33],
        [146.83, 220, 369.99, 440],
        [164.81, 246.94, 392, 493.88],
        [130.81, 196, 293.66, 392],
      ][chord % 4];
      for (const [i, note] of tones.entries())
        pluck(note, 0.105 - i * 0.016, i * 0.26);
    },
    close() {
      mix.gain.cancelScheduledValues(ctx.currentTime);
      mix.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.035);
      window.setTimeout(() => void ctx.close(), 230);
    },
  };
}
