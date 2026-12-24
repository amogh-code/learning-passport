import { onView, fontsReady } from './common.js';
import { $, el, spring, calm, slam, clamp } from '../ui/kit.js';
import { paintStamp, dateOf } from '../ui/ink.js';
import { rich, plain } from '../ui/marks.js';
import { Rng } from '../core/rng.js';
import maths from '../tracks/maths.js';

// ---------- any day ----------

const days = $('#days'), asked = $('#asked'), YEARS = 10, now = new Date();
let count = 0;
function ask(share) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(share * YEARS * 365)), c = maths.make(4, new Rng(crypto.getRandomValues(new Uint8Array(32))));
  const mark = el('i.again', { style: `left:${share * 100}%` }); days.append(mark); if (days.querySelectorAll('.again').length > 14) days.querySelector('.again').remove();
  if (!calm()) spring({ from: 3, to: 1, stiffness: 420, damping: 18, onUpdate: (v) => { mark.style.scale = v; } });
  asked.replaceChildren(el('small', {}, dateOf(day.getTime() / 60000)), el('span.q', {}, c.text.split('\n').map((l) => el('span', {}, rich(l)))));
  asked.setAttribute('aria-label', plain(c.text)); count++;
}
days.addEventListener('click', (e) => { const b = days.getBoundingClientRect(); ask(e.detail ? clamp((e.clientX - b.left) / b.width, 0.03, 0.99) : clamp(((count * 37) % 97) / 100 + 0.02, 0.03, 0.99)); });

// ---------- 954 people ----------

const board = $('#people'), c = board.getContext('2d'), ALL = 954, FLAGGED = 132;
const order = new Rng('954').shuffle(Array.from({ length: ALL }, (_, i) => i)), when = new Map(order.slice(0, FLAGGED).map((p, i) => [p, i / FLAGGED]));
let at = 0;
function people() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = board.clientWidth, h = board.clientHeight;
  if (!w) return;
  if (board.width !== Math.round(w * dpr)) { board.width = Math.round(w * dpr); board.height = Math.round(h * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  let across = Math.ceil(Math.sqrt(ALL * w / h)); while (Math.ceil(ALL / across) * (w / across) > h) across++;
  const gap = w / across;
  for (const red of [false, true]) {
    c.fillStyle = red ? '#CF1F3A' : '#2B1030'; c.beginPath();
    for (let i = 0; i < ALL; i++) {
      const t = when.has(i) ? clamp((at - when.get(i)) * 9, 0, 1) : 0;
      if (t > 0 !== red) continue;
      const x = (i % across + 0.5) * gap, y = (Math.floor(i / across) + 0.5) * gap, r = gap * (red ? 0.36 + 0.24 * Math.sin(Math.min(1, t) * Math.PI) : 0.34); c.moveTo(x + r, y); c.arc(x, y, r, 0, 7);
    }
    c.fill();
  }
}
new ResizeObserver(people).observe(board);
const watch = $('#watch'), said = $('.why .told');
watch.addEventListener('click', () => {
  watch.disabled = true; at = 0; said.textContent = '';
  const end = () => { at = 1.2; people(); said.textContent = '132 fell far enough to be flagged. Suspected, not proven.'; watch.disabled = false; watch.textContent = 'Again'; };
  if (innerWidth < 900) board.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (calm()) return end();
  const t0 = performance.now(), tick = (n) => { at = (n - t0) / 1900; people(); if (at < 1.2) requestAnimationFrame(tick); else end(); };
  requestAnimationFrame(tick);
});

// ---------- striped or solid ----------

const ink = $('#four canvas'), look = $('#look'), line = $('#seen');
const paint = () => { const on = look.getAttribute('aria-pressed') === 'true'; paintStamp(ink, { key: 'chess', name: 'Chess', level: 4, date: dateOf(Date.now() / 60000), kind: on ? 'seen' : 'alone', by: on ? 'SEEN BY VIKRAM' : '', seed: 'about' }, Math.floor(Math.min(420, $('#four').clientWidth, innerHeight * 0.5))); $('#four').classList.toggle('sealed', on); };
look.addEventListener('click', () => { const on = look.getAttribute('aria-pressed') !== 'true'; look.setAttribute('aria-pressed', on); look.textContent = on ? 'Nobody watches' : 'Have someone watch'; line.textContent = on ? 'Watched on new questions: solid ink.' : 'Alone: striped ink.'; paint(); slam(ink, 1.9); });
fontsReady.then(paint); addEventListener('resize', paint);

// ---------- the refusals land one by one ----------

if (!calm()) document.querySelectorAll('.refused b').forEach((b, i) => { b.style.opacity = 0; onView(b.parentNode, () => setTimeout(() => { b.style.opacity = ''; spring({ from: 1.5, to: 1, stiffness: 520, damping: 25, onUpdate: (v) => { b.style.scale = v; } }); }, (i % 3) * 130), '-8%'); });
