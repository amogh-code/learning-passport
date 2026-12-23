// Draws the stamps: one outline per territory, wet ink with gaps in it, and lettering.
import { Rng } from '../core/rng.js';

export const INK = { maths: '#CF1F3A', code: '#4A2AC2', chess: '#23143B', fold: '#0A57D6', ear: '#C0127F', map: '#06714A' };
const FACE = '"Sofia Cond", "Arial Narrow", sans-serif';
const MONTH = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const dateOf = (minute) => { const d = new Date(minute * 60000); return `${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}`; };

function noise(size, seed) {
  const r = new Rng(seed), grid = (n) => Float32Array.from({ length: n * n }, () => r.u32() / 2 ** 32), layers = [[grid(48), 48, 0.42], [grid(128), 128, 0.38], [grid(16), 16, 0.2]];
  const c = document.createElement('canvas'), x = c.getContext('2d'), img = x.createImageData(size, size);
  c.width = c.height = size;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let v = 0;
    for (const [g, n, w] of layers) {
      const fx = i / size * n, fy = j / size * n, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, u = fx - x0, t = fy - y0;
      v += w * ((g[y0 * n + x0] * (1 - u) + g[y0 * n + x1] * u) * (1 - t) + (g[y1 * n + x0] * (1 - u) + g[y1 * n + x1] * u) * t);
    }
    img.data[(j * size + i) * 4 + 3] = Math.max(0, Math.min(255, (v - 0.57) * 2600));
  }
  x.putImageData(img, 0, 0);
  return c;
}
let grain = null;

const poly = (c, points) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const scaled = (points, k, cy = 0) => points.map(([x, y]) => [x * k, (y - cy) * k + cy]);
const TRI = [[0, -92], [104, 82], [-104, 82]], OCT = Array.from({ length: 8 }, (_, i) => [97 * Math.cos((i + 0.5) * Math.PI / 4), 97 * Math.sin((i + 0.5) * Math.PI / 4)]), DIA = [[0, -100], [100, 0], [0, 100], [-100, 0]];

const SHAPES = {
  maths: (c, k) => poly(c, scaled(TRI, k, 26)),
  code: (c, k) => { c.beginPath(); c.roundRect(-104 + (1 - k) * 100, -68 + (1 - k) * 100, 208 - (1 - k) * 200, 136 - (1 - k) * 200, 12 * k); },
  chess: (c, k) => poly(c, scaled(OCT, k)),
  fold: (c, k) => poly(c, scaled(DIA, k)),
  ear: (c, k) => { c.beginPath(); c.arc(0, 0, 96 * k, 0, 7); },
  map: (c, k) => { c.beginPath(); c.ellipse(0, 0, 106 - (1 - k) * 100, 78 - (1 - k) * 100, 0, 0, 7); },
};

// Small signs, drawn in a box from -1 to 1.
export const SIGNS = {
  maths: (c) => { c.moveTo(-1, 0); c.lineTo(-0.6, 0); c.lineTo(-0.3, 0.8); c.lineTo(0.15, -0.9); c.lineTo(1, -0.9); c.moveTo(0.35, -0.2); c.lineTo(0.9, 0.6); c.moveTo(0.9, -0.2); c.lineTo(0.35, 0.6); },
  code: (c) => { for (const s of [-1, 1]) { c.moveTo(s * 0.45, -0.8); c.lineTo(s * 1.05, 0); c.lineTo(s * 0.45, 0.8); } },
  chess: (c) => { c.moveTo(-0.7, 0.9); c.lineTo(0.7, 0.9); c.lineTo(0.55, 0.55); c.lineTo(0.3, 0.4); c.lineTo(0.3, -0.05); c.lineTo(-0.3, -0.05); c.lineTo(-0.3, 0.4); c.lineTo(-0.55, 0.55); c.closePath(); c.moveTo(0.42, -0.5); c.arc(0, -0.5, 0.42, 0, 7); },
  fold: (c) => { c.moveTo(-0.9, -0.9); c.lineTo(0.2, -0.9); c.lineTo(0.9, -0.2); c.lineTo(0.9, 0.9); c.lineTo(-0.9, 0.9); c.closePath(); c.moveTo(0.2, -0.9); c.lineTo(0.2, -0.2); c.lineTo(0.9, -0.2); c.moveTo(-0.05, 0.35); c.arc(-0.25, 0.35, 0.2, 0, 7); },
  ear: (c) => { [-0.9, -0.45, 0, 0.45, 0.9].forEach((x, i) => { const h = [0.25, 0.7, 1, 0.55, 0.3][i]; c.moveTo(x, -h); c.lineTo(x, h); }); },
  map: (c) => { c.moveTo(1, 0); c.arc(0, 0, 1, 0, 7); c.moveTo(0.42, 0); c.ellipse(0, 0, 0.42, 1, 0, 0, 7); c.moveTo(-1, 0); c.lineTo(1, 0); },
};
export function sign(c, key, x, y, size, weight = 2.4) {
  c.save(); c.translate(x, y); c.scale(size, size); c.lineWidth = weight / size; c.lineJoin = c.lineCap = 'round';
  c.beginPath(); SIGNS[key](c); c.stroke(); c.restore();
}

function arc(c, text, radius, middle, size, squash = 1) {
  c.save(); c.font = `800 ${size}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const gap = size * 0.09, widths = [...text].map((t) => c.measureText(t).width + gap), total = widths.reduce((a, b) => a + b, 0), up = middle < 0;
  let at = -total / 2;
  [...text].forEach((t, i) => {
    const a = (at + widths[i] / 2) / radius, turn = up ? a : -a;
    c.save(); c.scale(1, squash); c.rotate(turn); c.translate(0, up ? -radius : radius); c.scale(1, 1 / squash); c.fillText(t, 0, 0); c.restore();
    at += widths[i];
  });
  c.restore();
}

function words(c, text, x, y, size, weight = 800, room = 999) {
  c.font = `${weight} ${size}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, x, y, room);
}

// kind: 'empty' (nothing yet), 'claim' (pressed but not earned), 'alone' (earned, nobody watched), 'seen' (earned in front of someone).
export function paintStamp(canvas, { key, name, level, date = '', by = '', kind, colour, seed = 'x' }, size) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), c = canvas.getContext('2d');
  canvas.width = canvas.height = Math.round(size * dpr);
  canvas.style.width = canvas.style.height = size + 'px';
  const k = size * dpr / 236, ink = colour || INK[key], solid = kind === 'seen';
  c.setTransform(k, 0, 0, k, size * dpr / 2, size * dpr / 2);
  c.strokeStyle = c.fillStyle = ink;
  c.lineJoin = 'round';
  const shape = SHAPES[key], title = name.toUpperCase();

  if (kind === 'empty') {
    c.globalAlpha = 0.62; c.lineWidth = 2; c.setLineDash([7, 7]); shape(c, 1); c.stroke(); c.setLineDash([]);
    const low = key === 'maths' ? 26 : 0;
    sign(c, key, 0, low - 14, 22, 3); words(c, title, 0, low + 30, 28);
    return;
  }

  c.lineWidth = 6; shape(c, 1); c.stroke();
  c.lineWidth = 2; shape(c, 0.9); c.stroke();
  // Lettering that would only be a smudge at this size is left out.
  const big = kind === 'claim' ? '?' : String(level), tiny = size < 140, foot = kind === 'claim' ? (tiny ? '' : 'SAYS WHO') : date, low = tiny ? '' : by || (kind === 'claim' ? 'NOT EARNED' : 'NOBODY WATCHED');
  const digit = (x, y, h) => {
    c.font = `900 ${h}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (solid) c.fillText(big, x, y);
    else { c.save(); c.lineWidth = 3; c.strokeText(big, x, y); c.clip(); c.restore(); hatch(c, big, x, y, h); }
  };
  if (key === 'maths') { sign(c, key, 0, -42, 12); digit(0, 8, 84); words(c, title, -50, 58, 23); words(c, foot, 30, 58, 16, 700, 88); words(c, low, 0, 72, 10, 700); }
  if (key === 'code') { digit(56, 0, 122); sign(c, key, -40, -30, 15, 3.5); words(c, title, -40, 4, 32); words(c, foot, -40, 28, 17, 700, 110); words(c, low, -40, 45, 11, 700, 110); c.lineWidth = 2; c.beginPath(); c.moveTo(20, -58); c.lineTo(20, 58); c.stroke(); }
  if (key === 'chess') { digit(26, -6, 96); sign(c, key, -36, -16, 24, 3); words(c, title, 0, -66, 26); words(c, foot, 0, 52, 20, 700); words(c, low, 0, 69, 11, 700, 90); }
  if (key === 'fold') { sign(c, key, 0, -64, 11); words(c, title, 0, -40, 24); digit(0, 4, 78); words(c, foot, 0, 44, 16, 700, 88); words(c, low, 0, 59, 9.5, 700, 62); }
  if (key === 'ear') { arc(c, title + ' · ' + title + ' · ' + title, 74, -1, 20); arc(c, low, 74, 1, 13); digit(24, -2, 86); sign(c, key, -26, -8, 17, 4); words(c, foot, 0, 44, 16, 700); }
  if (key === 'map') { arc(c, title + ' · ' + title, 84, -1, 19, 0.68); arc(c, low, 84, 1, 12, 0.68); digit(26, -2, 74); sign(c, key, -28, -4, 21, 2.5); words(c, foot, 0, 37, 15, 700); }

  // Wet ink misses spots, and nobody presses evenly.
  grain ||= noise(384, 'grain');
  const r = new Rng('press ' + seed);
  c.globalCompositeOperation = 'destination-out';
  c.save(); c.rotate(r.range(0, 628) / 100); c.globalAlpha = kind === 'claim' ? 0.9 : 0.72; c.drawImage(grain, -210 + r.range(-40, 40), -210 + r.range(-40, 40), 420, 420); c.restore();
  const a = r.range(0, 628) / 100, g = c.createLinearGradient(-110 * Math.cos(a), -110 * Math.sin(a), 110 * Math.cos(a), 110 * Math.sin(a));
  g.addColorStop(0, `rgba(0,0,0,${kind === 'claim' ? 0.62 : 0.38})`); g.addColorStop(0.55, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(-120, -120, 240, 240);
  c.globalCompositeOperation = 'source-over';
}

// A stamp nobody saw being earned has a numeral of thin lines, not solid ink.
function hatch(c, text, x, y, h) {
  const t = document.createElement('canvas'), s = 3, w = h * 1.2;
  t.width = t.height = w * s;
  const d = t.getContext('2d');
  d.scale(s, s); d.font = `900 ${h}px ${FACE}`; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillStyle = c.fillStyle;
  d.fillText(text, w / 2, w / 2);
  d.globalCompositeOperation = 'destination-in'; d.beginPath(); d.lineWidth = 1.7; d.strokeStyle = '#000';
  for (let i = -w; i < w * 2; i += 5) { d.moveTo(i, 0); d.lineTo(i + w, w); }
  d.stroke();
  c.drawImage(t, x - w / 2, y - w / 2, w, w);
}

// The page itself: waves printed in three colours that melt into each other.
export function paintPaper(seed) {
  const W = 1600, H = 1000, c = document.createElement('canvas'), x = c.getContext('2d'), r = new Rng('paper ' + seed);
  c.width = W; c.height = H;
  const wash = x.createLinearGradient(0, 0, W, H * 0.4);
  wash.addColorStop(0, '#FBE0E1'); wash.addColorStop(0.5, '#E6F1E1'); wash.addColorStop(1, '#D3E6F6');
  x.fillStyle = wash; x.fillRect(0, 0, W, H);
  const line = x.createLinearGradient(0, 0, W, 0);
  line.addColorStop(0, '#E0798C'); line.addColorStop(0.5, '#6DB38E'); line.addColorStop(1, '#5D9ED6');
  x.strokeStyle = line; x.lineWidth = 0.8;
  const p = Array.from({ length: 6 }, () => r.range(0, 628) / 100), q = [r.range(2, 4), r.range(5, 7), r.range(2, 3)];
  for (const [set, alpha] of [[0, 0.5], [1, 0.34]]) {
    x.globalAlpha = alpha;
    for (let i = -8; i < 92; i++) {
      x.beginPath();
      for (let a = 0; a <= W; a += 10) {
        const t = a / W * 6.283, swell = Math.sin(t * q[2] + p[2 + set] + i * 0.035);
        const y = i * 11.5 + 26 * Math.sin(t * q[0] + p[set] + i * 0.05) * swell + (set ? 15 : 9) * Math.sin(t * q[1] - p[4 + set] + i * 0.09);
        if (a) x.lineTo(a, y); else x.moveTo(a, y);
      }
      x.stroke();
    }
  }
  return c.toDataURL('image/jpeg', 0.86);
}
