// The passport page: a heavy rubber stamp, six shapes, and whatever you can prove.
import { $, el, slam, thud, wait, calm, clamp, spring, effects, tuck } from './kit.js';
import { paintStamp, paintPaper } from './ink.js';
import { takeTest } from './test.js';
import { openCard, openTrouble, drawStamp } from './card.js';
import { bluff, fake } from './toys.js';
import { TRACKS } from '../tracks/index.js';
import { fromCode, inspect, unpack } from '../core/stamp.js';
import { fromDigits, hex } from '../core/text.js';
import * as store from './store.js';

const page = $('#page'), slots = $('#slots'), sub = $('#sub'), stamper = $('#stamper'), shade = $('#shade'), mrz = $('#mrz');
const small = matchMedia('(max-width: 760px)');

// ---------- six shapes ----------

const cells = TRACKS.map((t) => { const canvas = el('canvas', { 'aria-hidden': 'true' }), b = el('button.slot', { type: 'button', onclick: () => pick(t.id) }, canvas); slots.append(b); return { t, b, canvas }; });
function paint(only) {
  for (const { t, b, canvas } of cells) {
    if (only && only !== t.id) continue;
    const size = Math.floor(Math.min(b.clientWidth, b.clientHeight || 999)), it = store.best(t.id);
    if (!size) continue;
    if (it) drawStamp(canvas, it.s, it.r, size);
    else paintStamp(canvas, { key: t.key, name: t.name, kind: store.claimed(t.id) ? 'claim' : 'empty', seed: t.key }, size);
    b.classList.toggle('sealed', !!it?.r.witnessed);
    b.setAttribute('aria-label', it ? `${t.name}, level ${it.r.level}. Look at it.` : store.claimed(t.id) ? `${t.name}, not earned. Earn it.` : `${t.name}. Stamp it.`);
  }
  const got = TRACKS.map((t) => { const it = store.best(t.id); return it ? `${t.name.toUpperCase()}${it.r.level}` : ''; }).filter(Boolean).join('<');
  const id = (store.name() || 'NOBODY YET').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
  mrz.textContent = `P<${id}<<${got}`.padEnd(44, '<').slice(0, 44) + '\n' + hex(store.me).slice(0, 20).toUpperCase().padEnd(44, '<');
}
function tell(text, label, act) { sub.replaceChildren(el('span', {}, text), ...(label ? [el('button.go', { type: 'button', 'data-touch': '', onclick: act }, label)] : [])); if (!calm()) spring({ from: 14, to: 0, stiffness: 300, damping: 16, onUpdate: (v) => { sub.style.translate = `0 ${v}px`; } }); }

function pick(id) {
  if (acting) return;
  const it = store.best(id);
  if (it) return openCard(it.s, { onagain: (level) => earn(id, level < 6 ? { mode: 'race', start: level + 1 } : { mode: 'race', start: level }) });
  if (store.claimed(id)) return earn(id);
  press(id);
}
function earn(id, how = {}) {
  takeTest({ track: id, ...how, onstamp: (s) => landed(id, s), onclose: () => setTimeout(() => paint(id), 0) });
}
function landed(id, s) {
  const { canvas, t } = cells.find((c) => c.t.id === id);
  setTimeout(() => { paint(); slam(canvas, 2); }, 60);
  const it = inspect(s);
  tell(`${t.name}, level ${it.level}. Striped, because nobody watched.`, 'Show someone', () => openCard(store.best(id).s));
}

// ---------- the stamper ----------

const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 0, tilt: 0, on: false, last: 0 };
let acting = false;
function move(now) {
  const dt = Math.min(0.032, P.last ? (now - P.last) / 1000 : 0.016); P.last = now;
  for (let i = 0; i < 4; i++) {
    const h = dt / 4;
    P.vx += ((P.tx - P.x) * 230 - P.vx * 21) * h; P.x += P.vx * h;
    P.vy += ((P.ty - P.y) * 230 - P.vy * 21) * h; P.y += P.vy * h;
    P.vz += ((P.tz - P.z) * 420 - P.vz * 24) * h; P.z += P.vz * h;
    if (P.z < 0 && P.vz < 0) { P.z = 0; P.vz *= -0.25; }
  }
  P.tilt += (clamp(P.vx * 0.012, -16, 16) - P.tilt) * 0.2;
  place();
  const still = Math.abs(P.tx - P.x) + Math.abs(P.ty - P.y) + Math.abs(P.tz - P.z) * 60 < 0.3 && Math.abs(P.vx) + Math.abs(P.vy) + Math.abs(P.vz) * 20 < 3;
  if (still) { Object.assign(P, { x: P.tx, y: P.ty, z: P.tz, vx: 0, vy: 0, vz: 0, tilt: 0, on: false, last: 0 }); place(); } else requestAnimationFrame(move);
}
function place() {
  stamper.style.transform = `translate3d(${P.x}px, ${P.y - P.z * 44}px, 0) rotate(${P.tilt}deg)`;
  shade.style.transform = `translate3d(${P.x + P.z * 26}px, ${P.y + P.z * 14}px, 0) scale(${1 + P.z * 0.12})`;
  shade.style.opacity = 0.55 - P.z * 0.22;
}
const wake = () => { if (!P.on) { P.on = true; P.last = 0; requestAnimationFrame(move); } };
const foot = () => ({ x: stamper.offsetLeft + stamper.offsetWidth / 2, y: stamper.offsetTop + stamper.offsetHeight * 0.86 });
function spotOf(b) { const r = b.getBoundingClientRect(), p = page.getBoundingClientRect(); return { x: r.left - p.left + r.width / 2, y: r.top - p.top + r.height / 2 }; }

async function press(id) {
  const { b, t, canvas } = cells.find((c) => c.t.id === id);
  const fresh = !store.best(id);
  acting = true; stamper.classList.add('up');
  if (calm()) { store.claim(id); paint(id); } else {
    const f = foot(), s = spotOf(b);
    P.tx = s.x - f.x; P.ty = s.y - f.y; P.tz = 1; wake();
    for (let i = 0; i < 40 && Math.hypot(P.tx - P.x, P.ty - P.y) > 5; i++) await wait(16);
    P.tz = 0; P.vz = -13; wake();
    await wait(75);
    if (fresh) store.claim(id);
    paint(id); thud(); navigator.vibrate?.(18);
    page.classList.remove('jolt'); void page.offsetWidth; page.classList.add('jolt');
    await wait(190);
    P.tz = 1; await wait(170);
    P.tx = P.ty = 0; await wait(240); P.tz = 0; wake();
  }
  stamper.classList.remove('up'); acting = false;
  const it = store.best(id);
  if (it) tell(`${t.name}, level ${it.r.level}. Already yours.`, 'Look', () => pick(id));
  else tell('Anyone can do that.', 'Now earn it', () => earn(id));
  canvas.animate?.([{ filter: 'brightness(.8)' }, { filter: 'none' }], 300);
}

let grab = null;
stamper.addEventListener('pointerdown', (e) => { if (acting) return; grab = { x: e.clientX - P.x, y: e.clientY - P.y, x0: e.clientX, y0: e.clientY, far: 0 }; stamper.setPointerCapture(e.pointerId); stamper.classList.add('up'); P.tz = 1; wake(); });
stamper.addEventListener('pointermove', (e) => { if (!grab) return; grab.far = Math.max(grab.far, Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0)); P.tx = e.clientX - grab.x; P.ty = e.clientY - grab.y + (e.pointerType === 'touch' ? -20 : 0); wake(); aim(); });
function near() {
  const f = foot(), at = { x: f.x + P.tx, y: f.y + P.ty };
  let best = null, least = Infinity;
  for (const c of cells) { const s = spotOf(c.b), d = Math.hypot(s.x - at.x, s.y - at.y); if (d < least) { least = d; best = c; } }
  return least < best.b.offsetWidth * 0.75 ? best : null;
}
function aim() { const n = near(); for (const c of cells) c.b.classList.toggle('aim', c === n); }
const drop = () => {
  if (!grab) return;
  const g = grab, n = near(); grab = null; cells.forEach((c) => c.b.classList.remove('aim'));
  if (n && g.far > 8) return press(n.t.id);
  P.tx = P.ty = 0; P.tz = 0; stamper.classList.remove('up'); wake();
  if (g.far <= 8) nextEmpty();
};
stamper.addEventListener('pointerup', drop); stamper.addEventListener('pointercancel', drop);
stamper.addEventListener('click', (e) => { if (!e.detail && !acting) nextEmpty(); });
const nextEmpty = () => { const c = cells.find((x) => !store.claimed(x.t.id) && !store.best(x.t.id)) || cells.find((x) => !store.best(x.t.id)) || cells[0]; press(c.t.id); };

// ---------- the cover ----------

const cover = $('#cover');
function openCover(quick) {
  store.open(); page.inert = false; document.documentElement.classList.remove('covered');
  const end = () => { cover.hidden = true; };
  if (quick || calm()) return end();
  thud(); cover.classList.add('opening'); setTimeout(end, 1150);
  setTimeout(() => { if (!acting && !grab) { P.vz = 9; P.vx = -260; wake(); } }, 1000);
}
$('#start').onclick = () => openCover(false);
$('#skip').onclick = () => openCover(true);
$('#skip').hidden = !store.opened();
addEventListener('keydown', (e) => { if (!document.documentElement.classList.contains('covered') || e.target.closest?.('#cover button')) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); openCover(e.key === 'Escape'); } });
function shut() { document.documentElement.classList.add('covered'); page.inert = true; }

// ---------- sound ----------

const voice = $('#sound');
const hush = () => { effects.on = store.sound(); voice.setAttribute('aria-pressed', effects.on); voice.setAttribute('aria-label', effects.on ? 'Sound is on' : 'Sound is off'); };
voice.onclick = () => { store.setSound(!store.sound()); hush(); thud(); };
hush();

// ---------- links with a stamp inside ----------

function route() {
  const code = location.hash.slice(1);
  if (code === 'page') { openCover(true); return true; }
  if (code.length < 40) return false;
  openCover(true);
  let s;
  try { s = /^\d+$/.test(code) ? unpack(fromDigits(code)) : fromCode(code); } catch (e) { openTrouble(e.message.startsWith('This') || e.message.startsWith('That') ? e.message : 'The code is damaged'); return true; }
  const mine = store.isMe(s.holder), r = inspect(s), had = store.best(s.track);
  const novel = mine && r.good && (!had || hex(had.s.signature) !== hex(s.signature));
  openCard(s, { onkeep: novel ? () => { store.keep(s); setTimeout(() => { paint(); slam(cells.find((c) => c.t.id === s.track).canvas, 2); tell(r.witnessed ? `Solid ink. ${s.witness.name} watched.` : 'Kept.'); }, 60); } : undefined });
  return true;
}

// ---------- start ----------

document.documentElement.style.setProperty('--paper', `url(${paintPaper(hex(store.me))})`);
tell(small.matches ? 'Drag the stamp up onto a shape.' : 'Drag the stamp onto a shape.');
if (!route()) { if (cover.hidden) page.inert = false; else shut(); }
addEventListener('hashchange', route);
addEventListener('load', () => tuck(document.documentElement.classList.contains('busy')));
addEventListener('keydown', (e) => { if (/^[1-6]$/.test(e.key) && !page.inert && !e.ctrlKey && !e.metaKey && !e.target.closest('input') && !document.documentElement.classList.contains('busy') && scrollY < innerHeight / 2) pick(cells[e.key - 1].t.id); });
if (window.early) openCover(false);
const ready = () => paint();
document.fonts.load('800 20px "Sofia Cond"').then(() => document.fonts.ready).then(ready, ready);
let size = innerWidth;
addEventListener('resize', () => { if (innerWidth !== size) { size = innerWidth; paint(); } });

// The two toys lower down are built when they come near the screen.
const later = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { later.unobserve(e.target); (e.target.id === 'bluff' ? bluff : fake)(e.target); } }, { rootMargin: '500px' });
later.observe($('#bluff')); later.observe($('#fake'));
