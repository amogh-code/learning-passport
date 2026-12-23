// A sheet of paper that folds, gets punched and opens again.
import { foldAll } from '../tracks/fold.js';

const D = Math.SQRT1_2;
const LINES = {
  right: (at) => [[1, 0], at, -1], left: (at) => [[1, 0], at, 1], down: (at) => [[0, 1], at, -1], up: (at) => [[0, 1], at, 1],
  cornerDown: (at) => [[D, D], (at + 1) * D, -1], cornerUp: (at) => [[D, D], (at + 1) * D, 1],
};
const side = (p, [n, d]) => p[0] * n[0] + p[1] * n[1] - d;
const turn = (p, line, k) => { const s = side(p, line), [n] = line; return [p[0] + n[0] * s * (k - 1), p[1] + n[1] * s * (k - 1)]; };

function cut(points, line, keep) {
  const out = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length], u = side(a, line) * keep, v = side(b, line) * keep;
    if (u >= 0) out.push(a);
    if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out.length > 2 && area(out) > 1e-6 ? out : null;
}
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

export function makeSheet({ size, folds, punched }) {
  const lines = folds.map(([kind, at]) => LINES[kind](at));
  const layers = [[{ points: [[0, 0], [size, 0], [size, size], [0, size]], turned: false }]];
  for (const line of lines) {
    const still = [], moved = [];
    for (const l of layers[layers.length - 1]) {
      const a = cut(l.points, line, -line[2]), b = cut(l.points, line, line[2]);
      if (a) still.push({ points: a, turned: l.turned });
      if (b) moved.unshift({ points: b.map((p) => turn(p, line, -1)), turned: !l.turned });
    }
    layers.push([...still, ...moved]);
  }
  const where = foldAll(size, folds), last = where[where.length - 1], hits = new Set(punched.map(String));
  const holes = last.map((c, k) => k).filter((k) => hits.has(String(last[k].at)));

  // stage 1.5 is halfway through the second fold.
  function draw(canvas, stage, { holes: show = 0, ink = '#0A57D6', marks = null } = {}) {
    const dpr = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth || canvas.width / dpr, c = canvas.getContext('2d');
    if (canvas.width !== Math.round(w * dpr)) canvas.width = canvas.height = Math.round(w * dpr);
    const u = w * dpr / (size + 0.6);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.setTransform(u, 0, 0, u, u * 0.3, u * 0.3);
    const i = Math.floor(stage), t = stage - i, line = lines[i], k = t ? Math.cos(Math.PI * t) : 1;
    // Where the sheet used to be.
    c.lineWidth = 0.035; c.strokeStyle = ink; c.globalAlpha = 0.35; c.setLineDash([0.14, 0.12]); c.strokeRect(0, 0, size, size); c.setLineDash([]); c.globalAlpha = 1;
    const still = [], moved = [];
    for (const l of layers[i]) {
      if (!t) { still.push(l); continue; }
      const a = cut(l.points, line, -line[2]), b = cut(l.points, line, line[2]);
      if (a) still.push({ points: a, turned: l.turned });
      if (b) { const m = { points: b.map((p) => turn(p, line, k)), turned: k < 0 ? !l.turned : l.turned }; if (k < 0) moved.unshift(m); else moved.push(m); }
    }
    const paint = (l, lift) => {
      c.beginPath(); l.points.forEach((p, n) => (n ? c.lineTo(...p) : c.moveTo(...p))); c.closePath();
      c.shadowColor = 'rgba(10,40,110,.28)'; c.shadowBlur = u * (0.06 + lift * 0.35); c.shadowOffsetY = u * (0.02 + lift * 0.16);
      c.fillStyle = l.turned ? '#A9CBFA' : '#FFFFFF'; c.fill();
      c.shadowColor = 'transparent'; c.strokeStyle = ink; c.lineWidth = 0.05; c.lineJoin = 'round'; c.stroke();
    };
    still.forEach((l) => paint(l, 0));
    if (moved.length) moved.forEach((l) => paint(l, Math.sin(Math.PI * t)));
    const spots = new Set();
    if (show) for (const h of holes) {
      const at = where[i][h].at, key = String(at);
      if (spots.has(key)) continue;
      spots.add(key);
      const mid = [at[0] + 0.5, at[1] + 0.5], moves = t && side(mid, line) * line[2] > 0;
      c.beginPath();
      for (let a = 0; a < 20; a++) { let p = [mid[0] + 0.24 * show * Math.cos(a * Math.PI / 10), mid[1] + 0.24 * show * Math.sin(a * Math.PI / 10)]; if (moves) p = turn(p, line, k); if (a) c.lineTo(...p); else c.moveTo(...p); }
      c.closePath(); c.fillStyle = ink; c.fill();
    }
    // What the player said: rings where a hole is missing, crosses where there is none.
    if (marks) {
      c.lineWidth = 0.09; c.lineCap = 'round'; c.strokeStyle = '#CF1F3A';
      for (const [x, y] of marks.extra) { c.beginPath(); c.moveTo(x + 0.3, y + 0.3); c.lineTo(x + 0.7, y + 0.7); c.moveTo(x + 0.7, y + 0.3); c.lineTo(x + 0.3, y + 0.7); c.stroke(); }
      for (const [x, y] of marks.missed) { c.beginPath(); c.arc(x + 0.5, y + 0.5, 0.38, 0, 7); c.stroke(); }
    }
  }
  return { draw, steps: folds.length };
}
