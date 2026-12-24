// A crowd takes the real test. Right moves you one row up, wrong one row down.
import { Rng } from '../core/rng.js';
import { begin, step, LEAD } from '../core/race.js';
import { calm, clamp } from '../ui/kit.js';

const ROWS = LEAD * 2 + 1, PEOPLE = 100;
export function sit(p, seed) {
  const r = new Rng(seed);
  return Array.from({ length: PEOPLE }, () => { let s = begin('race', 3); const path = [0]; while (!s.done) { s = step(s, r.int(100) < p); path.push(s.leads[3]); } return { path, yes: s.done.result === 'yes' }; });
}
export function walk(canvas, { dark = false, onturn } = {}) {
  const c = canvas.getContext('2d'), ink = dark ? '#D8C9FF' : '#2B1030', good = dark ? '#6BF0A8' : '#06714A', bad = dark ? '#FF7FB0' : '#CF1F3A';
  let people = Array.from({ length: PEOPLE }, () => ({ path: [0], x: 0, y: 0, vx: 0, vy: 0, gx: 0, gy: 0, lead: 0 })), turn = 0, w = 0, h = 0, id = 0, last = 0, timer = 0, fresh = true;
  function measure() {
    const dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); place(); wake();
  }
  // Everyone on the same row stands packed together.
  function place() {
    if (!w) return;
    const row = h / ROWS, side = w < 480 ? 80 : 104, room = w - side - 10, across0 = (g) => Math.max(1, Math.floor(room / g));
    let gap = Math.min(row / 3, 17); while (Math.ceil(PEOPLE / across0(gap)) * gap > row * 0.9) gap *= 0.97;
    const across = across0(gap);
    canvas.gap = gap; canvas.side = side;
    for (let l = -LEAD; l <= LEAD; l++) {
      const here = people.filter((p) => p.lead === l), lines = Math.ceil(here.length / across), top = (LEAD - l + 0.5) * row - (lines - 1) * gap / 2;
      here.forEach((p, i) => { p.gx = side + gap / 2 + (i % across) * gap; p.gy = top + Math.floor(i / across) * gap; });
    }
    if (fresh || calm()) { people.forEach((p) => { p.x = p.gx; p.y = p.gy; }); fresh = false; }
  }
  function draw() {
    const row = h / ROWS, r = canvas.gap * 0.4;
    c.clearRect(0, 0, w, h);
    c.fillStyle = good; c.globalAlpha = dark ? 0.2 : 0.16; c.fillRect(0, 0, w, row); c.fillStyle = bad; c.fillRect(0, h - row, w, row); c.globalAlpha = 1;
    c.strokeStyle = ink; c.lineWidth = 1.5; c.globalAlpha = 0.22; c.beginPath(); for (let i = 1; i < ROWS; i++) { c.moveTo(0, i * row); c.lineTo(w, i * row); } c.stroke(); c.globalAlpha = 1;
    c.textBaseline = 'middle'; c.font = `900 ${clamp(row * 0.56, 17, 34)}px "Sofia Cond", sans-serif`;
    for (let l = -LEAD; l <= LEAD; l++) { c.fillStyle = l === LEAD ? good : l === -LEAD ? bad : ink; c.globalAlpha = Math.abs(l) === LEAD ? 1 : 0.62; c.fillText(l === LEAD ? 'Stamp' : l === -LEAD ? 'Out' : l > 0 ? `+${l}` : l ? `−${-l}` : 'Start', 12, (LEAD - l + 0.5) * row + 1); }
    c.globalAlpha = 1;
    for (const [on, colour] of [[(p) => p.lead === LEAD, good], [(p) => p.lead === -LEAD, bad], [(p) => Math.abs(p.lead) < LEAD, ink]]) { c.fillStyle = colour; c.beginPath(); for (const p of people) if (on(p)) { c.moveTo(p.x + r, p.y); c.arc(p.x, p.y, r, 0, 7); } c.fill(); }
  }
  function tick(now) {
    const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016); last = now; let busy = false;
    for (const p of people) {
      for (let i = 0; i < 3; i++) { const k = dt / 3; p.vx += ((p.gx - p.x) * 190 - p.vx * 19) * k; p.vy += ((p.gy - p.y) * 190 - p.vy * 19) * k; p.x += p.vx * k; p.y += p.vy * k; }
      if (Math.abs(p.gx - p.x) + Math.abs(p.gy - p.y) + Math.abs(p.vx) + Math.abs(p.vy) > 0.4) busy = true;
    }
    draw();
    if (busy) id = requestAnimationFrame(tick); else { id = 0; last = 0; }
  }
  const wake = () => { if (calm()) return draw(); if (!id) id = requestAnimationFrame(tick); };
  const set = (t) => { turn = t; people.forEach((p) => { p.lead = p.path[Math.min(t, p.path.length - 1)]; }); place(); wake(); };
  new ResizeObserver(measure).observe(canvas); document.fonts.ready.then(() => w && draw());
  return {
    // Resolves with how many got the stamp.
    run(p, seed) {
      clearTimeout(timer);
      const who = sit(p, seed), long = Math.max(...who.map((x) => x.path.length)) - 1;
      people.forEach((x, i) => { x.path = who[i].path; });
      const n = who.filter((x) => x.yes).length;
      return new Promise((done) => {
        if (calm()) { set(long); return done(n); }
        set(0);
        const next = () => { set(turn + 1); onturn?.(turn); if (turn >= long) return done(n); timer = setTimeout(next, turn < 5 ? 430 : 190); };
        timer = setTimeout(next, 420);
      });
    },
  };
}
