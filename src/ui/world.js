// The world map: outlines on a canvas that can be dragged, zoomed and tapped.
import { LAND, NAMES } from '../tracks/map-data.js';
import { clamp, spring, calm } from './kit.js';

// Equal Earth projection (Savric, Patterson and Jenny, 2018): every country keeps its true size.
const M = Math.sqrt(3) / 2;
function project(lon, lat) {
  const t = Math.asin(M * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 ** 3, l = (lon - 11) * Math.PI / 180;
  const x = l * Math.cos(t) / (M * (1.340264 - 0.243318 * t2 + t6 * (0.006251 + 0.034164 * t2)));
  return [x * 100, -t * (1.340264 - 0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2)) * 100];
}

let shapes = null;
function load() {
  if (shapes) return shapes;
  const { scale, translate } = LAND.transform;
  const arcs = LAND.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => project((x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1])); });
  const line = (ring) => ring.flatMap((i, n) => { const pts = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return n ? pts.slice(1) : pts; });
  shapes = LAND.shapes.filter((s) => s.type && s.arcs).map((s) => {
    const rings = (s.type === 'Polygon' ? [s.arcs] : s.arcs).flatMap((p) => p.map(line)), path = new Path2D();
    let big = null, most = 0, main = null;
    for (const r of rings) {
      // A ring that jumps across the edge of the map is split there.
      r.forEach((p, i) => (i && Math.abs(p[0] - r[i - 1][0]) < 150 ? path.lineTo(...p) : path.moveTo(...p)));
      path.closePath();
      const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], a = (b[2] - b[0]) * (b[3] - b[1]);
      if (a > most) { most = a; big = b; main = r; }
    }
    return { id: s.id, path, box: big, ring: main };
  });
  return shapes;
}

// The point deepest inside a country, so that a label for Chile does not land in Argentina.
function middle(s) {
  if (s.mid) return s.mid;
  const [x0, y0, x1, y1] = s.box, r = s.ring, N = 26;
  let deep = -1;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const x = x0 + (x1 - x0) * i / N, y = y0 + (y1 - y0) * j / N;
    let inside = false, near = Infinity;
    for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
      const [ax, ay] = r[a], [bx, by] = r[b], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (ay > y !== by > y && x < dx * (y - ay) / dy + ax) inside = !inside;
      near = Math.min(near, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
    }
    if (inside && near > deep) { deep = near; s.mid = [x, y]; }
  }
  return s.mid ||= [(x0 + x1) / 2, (y0 + y1) / 2];
}

export function world(canvas, { onTap, ink = '#06714A' }) {
  const all = load(), c = canvas.getContext('2d');
  const view = { x: 0, y: -8, k: 1 };
  let marks = new Map(), route = [], labels = [], waiting = 0, w = 0, h = 0, dpr = 1, moving = null, cross = null;
  const base = () => Math.min(w / 540, h / 262);
  const scale = () => Math.max(base(), h / 420) * view.k;
  const toMap = (px, py) => [(px - w / 2) / scale() + view.x, (py - h / 2) / scale() + view.y];

  // The whole world is drawn once into a bigger picture. While a finger moves, that picture
  // is slid and stretched; the sharp version is drawn again when things settle.
  const sheet = document.createElement('canvas'), SPARE = 1.5;
  let kept = null, settle = 0;
  function render() {
    const k = scale() * dpr;
    sheet.width = Math.round(w * dpr * SPARE); sheet.height = Math.round(h * dpr * SPARE);
    const s = sheet.getContext('2d');
    s.fillStyle = '#C9E9EA'; s.fillRect(0, 0, sheet.width, sheet.height);
    s.setTransform(k, 0, 0, k, sheet.width / 2 - view.x * k, sheet.height / 2 - view.y * k);
    s.lineJoin = 'round'; s.lineWidth = 0.7 * dpr / k; s.strokeStyle = '#7FB9A2'; s.fillStyle = '#F7FBEF';
    for (const it of all) { s.fill(it.path); s.stroke(it.path); }
    kept = { ...view, scale: k, w, h };
  }
  function covers(k) {
    if (!kept || kept.w !== w || kept.h !== h) return false;
    const r = k / kept.scale, left = Math.abs(view.x - kept.x) * k, top = Math.abs(view.y - kept.y) * k;
    return r < 2.2 && left + w * dpr / 2 <= sheet.width * r / 2 + 1 && top + h * dpr / 2 <= sheet.height * r / 2 + 1;
  }
  const paint = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; draw(); }); };
  const slide = () => { paint(); clearTimeout(settle); settle = setTimeout(() => { if (kept?.scale !== scale() * dpr) kept = null; paint(); }, 160); };

  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    w = box.width; h = box.height; dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const k = scale() * dpr;
    if (!covers(k)) render();
    const r = k / kept.scale;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(sheet, canvas.width / 2 - (view.x - kept.x) * k - sheet.width * r / 2, canvas.height / 2 - (view.y - kept.y) * k - sheet.height * r / 2, sheet.width * r, sheet.height * r);
    c.setTransform(k, 0, 0, k, canvas.width / 2 - view.x * k, canvas.height / 2 - view.y * k);
    c.lineJoin = 'round';
    for (const s of all) if (marks.has(s.id)) { c.fillStyle = marks.get(s.id); c.fill(s.path); c.strokeStyle = '#fff'; c.lineWidth = 1.4 * dpr / k; c.stroke(s.path); }
    if (route.length > 1) {
      c.lineCap = 'round'; c.lineWidth = 3.4 * dpr / k; c.strokeStyle = '#2B1030'; c.beginPath();
      route.map(at).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke();
    }
    for (const id of new Set([...route, ...labels.map((l) => l.id)])) { const p = at(id); if (p) { c.fillStyle = '#2B1030'; c.beginPath(); c.arc(...p, 4.4 * dpr / k, 0, 7); c.fill(); } }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.font = '800 19px "Sofia Cond", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const { id, text } of labels) {
      const p = at(id); if (!p) continue;
      const wide = c.measureText(text).width + 14, x = clamp((p[0] - view.x) * scale() + w / 2, wide / 2 + 4, w - wide / 2 - 4), y = clamp((p[1] - view.y) * scale() + h / 2 - 20, 16, h - 16);
      c.fillStyle = '#2B1030'; c.beginPath(); c.roundRect(x - wide / 2, y - 12, wide, 24, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(text, x, y + 1);
    }
    if (cross) { c.strokeStyle = '#2B1030'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2 - 12, h / 2); c.lineTo(w / 2 + 12, h / 2); c.moveTo(w / 2, h / 2 - 12); c.lineTo(w / 2, h / 2 + 12); c.stroke(); }
  }
  const at = (id) => { const s = all.find((s) => s.id === id); return s && middle(s); };

  // Small countries are hard to hit with a finger, so a near miss counts.
  function hit(px, py) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const far of [0, 5, 10, 16]) for (let a = 0; a < (far ? 10 : 1); a++) {
      const [x, y] = toMap(px + far * Math.cos(a * 0.628), py + far * Math.sin(a * 0.628)), s = all.find((s) => c.isPointInPath(s.path, x, y));
      if (s) return s.id;
    }
    return null;
  }

  const fix = () => { view.k = clamp(view.k, 1, 14); view.x = clamp(view.x, -270, 270); view.y = clamp(view.y, -135, 135); slide(); };
  function zoom(px, py, by) { const [x, y] = toMap(px, py); view.k = clamp(view.k * by, 1, 14); const [u, v] = toMap(px, py); view.x += x - u; view.y += y - v; fix(); }
  const fingers = new Map();
  let start = null, travelled = 0, gap = 0;
  const spot = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); start = spot(e); if (fingers.size === 1) travelled = 0; moving?.stop(); cross = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const was = fingers.get(e.pointerId), now = spot(e);
    fingers.set(e.pointerId, now);
    if (fingers.size === 1) {
      travelled += Math.hypot(now[0] - was[0], now[1] - was[1]);
      if (travelled > 7) { view.x -= (now[0] - was[0]) / scale(); view.y -= (now[1] - was[1]) / scale(); fix(); }
    } else {
      travelled = 99;
      const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) zoom((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, g / gap);
      gap = g;
    }
  });
  const lift = (e) => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && !fingers.size && travelled <= 7 && start) { const id = hit(...start); if (id) onTap?.(id); } };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(...spot(e), Math.exp(-e.deltaY * 0.0022)); }, { passive: false });
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = 26 / scale(), go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (go) { cross = true; view.x += go[0]; view.y += go[1]; fix(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoom(w / 2, h / 2, 1.4);
    else if (e.key === '-') zoom(w / 2, h / 2, 1 / 1.4);
    else if (e.key === 'Enter' && cross) { const id = hit(w / 2, h / 2); if (id) onTap?.(id); e.preventDefault(); e.stopPropagation(); }
  });
  canvas.whereIs = (id) => { const p = at(id); return p && [(p[0] - view.x) * scale() + w / 2, (p[1] - view.y) * scale() + h / 2]; };   // for the browser tests
  const watch = new ResizeObserver(paint); watch.observe(canvas);

  return {
    show(o) { marks = new Map(Object.entries(o.marks || {})); route = o.route || []; labels = o.labels || []; paint(); },
    zoom: (by) => zoom(w / 2, h / 2, by),
    fly(ids) {
      const boxes = ids.map((id) => all.find((s) => s.id === id)?.box).filter(Boolean);
      if (!boxes.length) return;
      if (!w) draw();
      const b = [Math.min(...boxes.map((x) => x[0])), Math.min(...boxes.map((x) => x[1])), Math.max(...boxes.map((x) => x[2])), Math.max(...boxes.map((x) => x[3]))];
      const from = { ...view }, unit = scale() / view.k, k = clamp(Math.min(w / (b[2] - b[0] + 46), h / (b[3] - b[1] + 40)) / unit, 1, 7), goal = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, k };
      if (calm()) { Object.assign(view, goal); return fix(); }
      moving = spring({ from: 0, to: 1, stiffness: 60, damping: 14, onUpdate: (t) => { view.x = from.x + (goal.x - from.x) * t; view.y = from.y + (goal.y - from.y) * t; view.k = from.k * (goal.k / from.k) ** t; slide(); } });
    },
    stop() { watch.disconnect(); moving?.stop(); clearTimeout(settle); },
    ink, nameOf: (id) => NAMES[id] || id,
  };
}
