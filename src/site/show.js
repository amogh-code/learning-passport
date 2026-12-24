// The moving passport on Home. Real challenges from the engine, solved, and the ink that follows.
import { el, svg, wait, calm } from '../ui/kit.js';
import { paintStamp, INK, dateOf } from '../ui/ink.js';
import { rich } from '../ui/marks.js';
import { Rng } from '../core/rng.js';
import { whileSeen, fontsReady } from './common.js';

const TINT = { maths: '#FCE3E5', code: '#E7E1FA', chess: '#E8E2F0', fold: '#DCE9FC', ear: '#FBDFEE', map: '#DDF0E4' };
const make = async (n, level, seed) => (await import('../tracks/index.js')).TRACKS[n].make(level, new Rng(seed));

// Each one puts a challenge on the page and then solves it.
const SOLVE = {
  async maths(host, right) {
    for (const [level, seed] of [[1, 'show 0'], [2, 'show 1'], [2, 'show 0']]) {
      const c = await make(0, level, seed), out = el('b', {}, ' ');
      host.replaceChildren(el('p.m-sum', {}, el('span', {}, rich(c.text)), ' = ', out));
      await pause(700);
      for (let i = 1; i <= c.solution.length; i++) { out.textContent = c.solution.slice(0, i); await pause(170); }
      right(); await pause(620);
    }
  },
  async fold(host, right) {
    const { makeSheet } = await import('../ui/paper.js'), c = await make(3, 3, 'show 3'), sheet = makeSheet(c), canvas = el('canvas.m-sheet', {}), n = c.folds.length;
    host.replaceChildren(canvas);
    const go = (from, to, ms, holes) => run(ms, (t) => sheet.draw(canvas, from + (to - from) * t, { holes: typeof holes === 'function' ? holes(t) : holes }));
    sheet.draw(canvas, 0); await pause(350);
    for (let i = 0; i < n; i++) { await go(i, i + 0.9999, 520, 0); await pause(90); }
    await go(n, n, 260, (t) => t); await pause(420);
    for (let i = n; i > 0; i--) await go(i - 0.0001, i - 1, 560, 1);
    sheet.draw(canvas, 0, { holes: 1 }); right(); await pause(900);
  },
  async ear(host, right) {
    const c = await make(4, 3, 'show 1'), n = c.tune.length, x = (i) => 30 + i * 240 / (n - 1), y = (m) => 118 - (m - 60) * 7.4;
    const line = svg('path', { class: 'm-line', d: 'M' + c.tune.map((m, i) => `${x(i)} ${y(m)}`).join('L') }), rings = c.tune.map((m, i) => svg('circle', { cx: x(i), cy: y(m), r: 13, class: 'm-ring' })), dots = c.tune.map((m, i) => svg('circle', { cx: x(i), cy: y(m), r: 13, class: 'm-dot' }));
    host.replaceChildren(svg('svg', { viewBox: '0 0 300 136', class: 'm-tune' }, line, rings, dots));
    for (const r of rings) { r.classList.add('on'); await pause(210); }
    await pause(380);
    for (const d of dots) { d.classList.add('on'); await pause(210); }
    right(); await pause(800);
  },
  async chess(host, right) {
    const [{ chessBoard }, R] = await Promise.all([import('../ui/views.js'), import('../tracks/chess-rules.js')]), c = await make(2, 1, 'show 0'), p = R.fromFen(c.fen), b = chessBoard(!p.white);
    b.node.inert = true; host.replaceChildren(el('div.m-board', {}, b.node)); b.sync(p); await pause(500);
    let q = p;
    for (const [i, u] of c.line.entries()) { const m = R.fromUci(u); q = R.play(q, m); b.sync(q, m); await pause(i % 2 ? 300 : 900); }
    right(); await pause(1000);
  },
  async map(host, right) {
    const { world } = await import('../ui/world.js'), c = await make(5, 2, 'show 0'), canvas = el('canvas.m-world', {}), name = el('b.m-place', {}, c.names[0]);
    canvas.tabIndex = -1; host.replaceChildren(el('div.m-globe', {}, canvas, name)); const w = world(canvas, {}); canvas.tabIndex = -1; await pause(700);
    w.fly([c.find]); await pause(900); w.show({ marks: { [c.find]: INK.map } }); right(); await pause(900); w.stop();
  },
  async code(host, right) {
    const { run: play } = await import('../tracks/py.js'), c = await make(1, 2, 'show 2'), rows = c.code.split('\n').map((l) => el('div', {}, l)), out = el('output', {}, ' '), { steps, out: printed } = play(c.code);
    host.replaceChildren(el('div.m-code', {}, el('pre', {}, rows), out));
    for (const s of steps) { rows.forEach((r, i) => r.classList.toggle('now', i + 1 === s.line)); await pause(115); }
    rows.forEach((r) => r.classList.remove('now')); out.textContent = printed; out.classList.add('on'); right(); await pause(900);
  },
};

// Time stops while nobody can see it.
let seen = true, wakers = [];
async function pause(ms) { await wait(calm() ? 0 : ms); if (!seen) await new Promise((r) => wakers.push(r)); }
const run = (ms, step) => new Promise((done) => {
  if (calm()) { step(1); return done(); }
  const t0 = performance.now(), tick = (now) => { const t = Math.min(1, (now - t0) / ms); step(t * t * (3 - 2 * t)); if (t < 1) requestAnimationFrame(tick); else done(); };
  requestAnimationFrame(tick);
});

const ORDER = [['maths', 'Maths', 4], ['fold', 'Fold', 3], ['ear', 'Ear', 5], ['chess', 'Chess', 2], ['map', 'Map', 4], ['code', 'Code', 3]];

export async function show(book) {
  const top = book.querySelector('.ask-page'), stage = top.querySelector('.stage'), pips = [...top.querySelectorAll('.lead i')], low = book.querySelector('.ink-page'), cells = [...low.querySelectorAll('a')], stamper = book.querySelector('.press');
  whileSeen(book, (on) => { seen = on; if (on) { wakers.forEach((r) => r()); wakers = []; } });
  await fontsReady;
  const cell = (key) => cells.find((a) => a.dataset.key === key), today = dateOf(Math.floor(Date.now() / 60000));
  const outline = (a) => a.querySelector('.slot-line');
  const print = (key, name, level, kind = 'alone') => { const a = cell(key), c = a.querySelector('canvas'); paintStamp(c, { key, name, level, date: today, kind, seed: key + level }, Math.floor(Math.min(a.clientWidth, a.clientHeight))); outline(a).style.opacity = 0; };
  const empty = () => cells.forEach((a) => { const c = a.querySelector('canvas'); c.width = c.height = 0; outline(a).style.opacity = ''; });
  const lead = (n, pop) => pips.forEach((p, i) => { const on = i < n; if (on && !p.classList.contains('on') && pop && !calm()) p.animate([{ scale: 2.4 }, { scale: 0.8 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); p.classList.toggle('on', on); });

  async function press(key, name, level) {
    const a = cell(key).getBoundingClientRect(), s = stamper.getBoundingClientRect(), b = book.getBoundingClientRect(), k = b.width / book.offsetWidth || 1;
    const dx = (a.left + a.width / 2 - (s.left + s.width / 2)) / k, dy = (a.top + a.height / 2 - (s.top + s.height * 0.86)) / k;
    const at = (x, y, up, turn = 0) => `translate(${x}px, ${y - up}px) rotate(${turn}deg)`;
    const go = (frames, duration, easing) => stamper.animate(frames.map((transform) => ({ transform })), { duration, easing, fill: 'forwards' }).finished;
    await go([at(0, 0, 0), at(dx, dy, 46, dx < 0 ? -7 : 7), at(dx, dy, 46)], 430, 'cubic-bezier(.4,0,.2,1)');
    await go([at(dx, dy, 46), at(dx, dy, 0)], 90, 'cubic-bezier(.6,0,1,1)');
    print(key, name, level);
    low.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 260 });
    await go([at(dx, dy, 0), at(dx, dy, 0), at(dx, dy, 40)], 300, 'ease-out');
    await go([at(dx, dy, 40), at(0, 0, 0)], 460, 'cubic-bezier(.3,1.3,.5,1)');
  }

  if (calm()) {
    ORDER.forEach(([key, name, level]) => print(key, name, level));
    top.style.setProperty('--ink', INK.fold); top.style.background = TINT.fold; lead(3);
    return SOLVE.fold(stage, () => {});
  }
  for (;;) {
    for (const [key, name, level] of ORDER) {
      let n = key === 'maths' ? 0 : 2;
      top.style.setProperty('--ink', INK[key]); top.style.background = TINT[key]; lead(n);
      stage.className = `stage on-${key}`;
      stage.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      try { await SOLVE[key](stage, () => lead(++n, true)); } catch { /* a part did not load: go on to the next one */ await pause(400); continue; }
      await press(key, name, level); await pause(260);
    }
    await pause(2600);
    await low.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished; empty();
    await low.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }).finished;
  }
}
