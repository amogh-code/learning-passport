import { onView, fontsReady } from './common.js';
import { $, el, svg, spring, calm, wait, clamp } from '../ui/kit.js';
import { INK } from '../ui/ink.js';
import { rich, plain } from '../ui/marks.js';
import { makeSheet } from '../ui/paper.js';
import { chessBoard, triangle } from '../ui/views.js';
import { makeSpecimen } from '../ui/toys.js';
import { pack, unpack, inspect, seedOf, challenge } from '../core/stamp.js';
import { utf8 } from '../core/rng.js';
import { hex } from '../core/text.js';
import { exactRace } from '../core/race.js';
import { TRACKS } from '../tracks/index.js';
import { fromFen, play, moves } from '../tracks/chess-rules.js';
import { PUZZLES } from '../tracks/chess-data.js';
import { walk } from './walk.js';

// ---------- every byte of a stamp ----------

const real = makeSpecimen(), bytes = pack(real), cells = $('#cells'), legend = $('#legend'), verdict = $('#verdict');
const small = (n) => (n > 127 ? 2 : 1), name = utf8(real.name).length, by = utf8(real.witness.name).length;
// The same order the engine packs them in.
const FIELDS = [
  ['kind', 5, 'Which test', 'Maths, starting at level 4'], ['holder', 32, 'Who', 'Asha\'s public key'], ['seed', 14 + small(real.tries), 'Seed', 'makes the questions again'], ['holder', 1 + name, '', ''],
  ['times', 1 + real.answers.reduce((n, a) => n + small(a.tenths), 0), 'Times', 'how long each answer took'], ['witness', 33 + by, 'Witness', 'Vikram watched'], ['seal', 64, 'Signature', 'breaks if anything changes'], ['answers', 0, 'Answers', 'marked again every time'],
];
FIELDS[7][1] = bytes.length - FIELDS.reduce((n, f) => n + f[1], 0);
let at = 0, bent = -1;
const kindOf = FIELDS.flatMap(([k, n]) => Array(n).fill(k)), notes = {};
for (const [k, , title, say] of FIELDS) if (title) { notes[k] = title; const n = kindOf.filter((x) => x === k).length, b = el(`button.k-${k}`, { type: 'button', 'aria-pressed': 'false', onclick: () => shine(b.getAttribute('aria-pressed') === 'true' ? '' : k) }, el('b', {}, title), el('span', {}, say), el('small', {}, String(n))); b.dataset.k = k; legend.append(b); }
legend.append(el('p.none', {}, el('b', {}, 'Score'), el('span', {}, 'never stored, so it can\'t be edited'), el('small', {}, '0')));
const shine = (k) => { cells.dataset.only = k; cells.querySelectorAll('button').forEach((b) => b.classList.toggle('dim', !!k && b.dataset.k !== k)); legend.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); };
bytes.forEach((v, i) => { const b = el(`button.k-${kindOf[i]}`, { type: 'button', tabindex: i ? '-1' : '0', 'aria-label': `Byte ${i + 1}, ${notes[kindOf[i]]}` }, hex([v])); b.dataset.k = kindOf[i]; b.dataset.i = i; cells.append(b); });
const buttons = [...cells.children];
function check(first) {
  const t0 = performance.now(); let r, why = '';
  const now = bytes.slice(); if (bent >= 0) now[bent] ^= 1 << (bent % 7);
  try { r = inspect(unpack(now)); } catch (e) { why = e.message; }
  const ms = performance.now() - t0, ok = r?.good;
  if (!ok) why ||= r.problem || (r.result !== 'yes' ? 'The answers no longer reach a level' : 'The signature does not fit');
  verdict.className = ok ? 'yes' : 'no';
  verdict.replaceChildren(el('b', {}, ok ? 'Real.' : 'Broken.'), el('span', {}, ok ? (first ? `${bytes.length} bytes. Press any one.` : `Put back. Maths, level ${r.level}.`) : `${why}.`), el('small', {}, `Tested again just now, on your device, in ${ms < 10 ? ms.toFixed(1) : ms.toFixed(0)} ms`));
}
cells.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.dataset.i, old = buttons[bent];
  if (old) { old.classList.remove('bent'); old.textContent = hex([bytes[bent]]); }
  bent = bent === i ? -1 : i;
  if (bent >= 0) { b.classList.add('bent'); b.textContent = hex([bytes[i] ^ 1 << (i % 7)]); if (!calm()) spring({ from: 1.9, to: 1, stiffness: 420, damping: 16, onUpdate: (v) => { b.style.scale = v; } }); }
  check();
  if (innerWidth < 900) { const r = verdict.getBoundingClientRect(); if (r.bottom > innerHeight - 90 || r.top < 0) verdict.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
});
cells.addEventListener('keydown', (e) => {
  const across = Math.max(1, Math.round(cells.clientWidth / buttons[0].offsetWidth)), by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
  if (!by) return; e.preventDefault(); const n = clamp(buttons.indexOf(document.activeElement) + by, 0, buttons.length - 1); buttons.forEach((b, i) => { b.tabIndex = i === n ? 0 : -1; }); buttons[n].focus();
});
check(true);

// ---------- one seed ----------

const grown = $('#grown'), took = $('#took'), seedBox = $('#reseed');
let nonce = real.nonce.slice();
const DRAW = {
  maths: (c) => c.triangle ? triangle(c.triangle) : el('p.g-sum', {}, c.text.split('\n').map((l) => el('span', {}, rich(l)))),
  code: (c) => el('pre.g-code', {}, c.code),
  chess: (c) => { const p = fromFen(c.fen), b = chessBoard(!p.white); b.node.inert = true; b.sync(p); return b.node; },
  fold: (c) => { const canvas = el('canvas.g-fold', {}); requestAnimationFrame(() => makeSheet(c).draw(canvas, c.folds.length, { holes: 1, ink: '#0A57D6' })); return canvas; },
  ear: (c) => svg('svg', { viewBox: '0 0 200 120', class: 'g-ear' }, c.tune.map((m, i) => svg('circle', { cx: 20 + i * 160 / (c.tune.length - 1), cy: 106 - (m - 60) * 5.4, r: 9 }))),
  map: (c) => el('p.g-map', {}, c.kind === 'find' ? ['Find ', el('b', {}, c.names[0])] : [c.kind === 'walk' ? 'Walk from ' : 'Between ', el('b', {}, c.names[0]), c.kind === 'walk' ? ' to ' : ' and ', el('b', {}, c.names[1])]),
};
function sprout(pop) {
  const s = { ...real, nonce }, t0 = performance.now(), made = TRACKS.map((t) => [t, challenge({ ...s, track: t.id }, 0, { fold: 3, code: 1, ear: 4, map: 5, chess: 3, maths: 4 }[t.key])]), ms = performance.now() - t0;
  seedBox.querySelector('b').textContent = hex(seedOf(s)).slice(0, 16);
  grown.replaceChildren(...made.map(([t, c]) => el('div.g', { style: `--ink:${INK[t.key]}` }, DRAW[t.key](c))));
  if (pop && !calm()) [...grown.children].forEach((n, i) => { n.style.scale = 0; setTimeout(() => spring({ from: 0, to: 1, stiffness: 300, damping: 18, onUpdate: (v) => { n.style.scale = v; } }), i * 60); });
  took.textContent = `Six questions made in ${ms < 10 ? ms.toFixed(1) : ms.toFixed(0)} ms. Same seed, same questions, on any device.`;
}
onView($('.seed'), () => fontsReady.then(() => sprout()), '400px');
seedBox.addEventListener('click', () => { nonce = crypto.getRandomValues(new Uint8Array(10)); sprout(true); });

// ---------- the odds ----------

onView($('.odds-of'), () => {
  const w = walk($('.odds-of .walk'), { dark: true }), slider = $('#skill'), rate = $('#rate'); let timer = 0;
  const show = () => { const p = +slider.value, { yes, asked } = exactRace(p / 100); $('#said').textContent = `${p} in 100`; const n = yes * 100; rate.textContent = `${n < 1 ? 'Under 1' : n > 99 && n < 100 ? 'Over 99' : n.toFixed(0)} in 100 get the stamp, after about ${asked.toFixed(0)} questions.`; slider.setAttribute('aria-valuetext', rate.textContent); };
  const go = () => w.run(+slider.value, crypto.getRandomValues(new Uint8Array(32)));
  slider.addEventListener('input', () => { show(); clearTimeout(timer); timer = setTimeout(go, 260); }); show(); onView($('.odds-of .walk'), go, '-20%');
}, '300px');

// ---------- count every game ----------

const count = $('#count'), counted = $('#counted');
const games = (p, deep) => { const all = moves(p); return deep === 1 ? all.length : all.reduce((n, m) => n + games(play(p, m), deep - 1), 0); };
count.addEventListener('click', async () => {
  count.disabled = true; let n = 0, ms = 0; const start = fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  // In slices, so the page never freezes.
  for (const m of moves(start)) { const p = play(start, m); for (const k of moves(p)) { const t0 = performance.now(); n += games(play(p, k), 2); ms += performance.now() - t0; counted.textContent = n.toLocaleString('en'); await new Promise(requestAnimationFrame); } }
  count.textContent = `Counted in ${(ms / 1000).toFixed(1)} s`; await wait(2500); count.disabled = false; count.textContent = 'Count again';
});

// ---------- 900 ratings ----------

const chart = $('#ratings'), x = chart.getContext('2d'), groups = PUZZLES.map((l) => l.map((p) => +p.split(',')[3]));
const flat = groups.flat(), low = Math.floor(Math.min(...flat) / 50) * 50, high = Math.ceil(Math.max(...flat) / 50) * 50, SHADES = ['#A5F3FF', '#8DFFB0', '#FFF2A8', '#FFC79A', '#FF9FC4', '#D5B4FF'];
function plot() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = chart.clientWidth, h = chart.clientHeight; if (!w) return;
  chart.width = Math.round(w * dpr); chart.height = Math.round(h * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  const floor = h - 54, bin = Math.max(8, Math.round((high - low) / (w / (w < 520 ? 5.4 : 9)))), wide = (w - 20) / ((high - low) / bin), piles = new Map(), at = (v) => 10 + (v - low) / (high - low) * (w - 20);
  let most = 0; const dots = [];
  groups.forEach((g, i) => g.forEach((v) => { const k = Math.floor((v - low) / bin), n = piles.get(k) || 0; piles.set(k, n + 1); most = Math.max(most, n + 1); dots.push([k, n, i]); }));
  const tall = Math.min(wide * 0.98, (floor - 6) / most), r = Math.min(wide, tall) * 0.42;
  for (const [k, n, i] of dots) { x.fillStyle = SHADES[i]; x.beginPath(); x.arc(10 + (k + 0.5) * wide, floor - (n + 0.5) * tall, Math.max(1.4, r), 0, 7); x.fill(); }
  x.fillStyle = '#E9E0FF'; x.textAlign = 'center'; x.textBaseline = 'middle';
  groups.forEach((g, i) => { const mid = at((Math.min(...g) + Math.max(...g)) / 2), phone = w < 520; x.font = `900 ${phone ? 22 : 30}px "Sofia Cond", sans-serif`; x.fillStyle = SHADES[i]; x.fillText(String(i + 1), mid, floor + 18); x.font = `600 ${phone ? 15 : 17}px "Sofia", sans-serif`; x.fillStyle = '#C9B8F2'; x.fillText(String(Math.round(g.reduce((a, b) => a + b) / g.length)), mid, floor + 42); });
}
fontsReady.then(() => new ResizeObserver(plot).observe(chart));

// The lamp follows the hand.
const root = document.documentElement;
if (matchMedia('(pointer: fine)').matches && !calm()) { const beam = el('i.beam-of', {}); document.body.prepend(beam); let to = null; addEventListener('pointermove', (e) => { if (!to) requestAnimationFrame(() => { beam.style.transform = `translate(${to.x}px, ${to.y}px)`; to = null; }); to = { x: e.clientX, y: e.clientY }; }, { passive: true }); root.classList.add('lit'); }
