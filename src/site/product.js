import { onView, fontsReady } from './common.js';
import { $, el, svg, spring, calm, slam } from '../ui/kit.js';
import { drawStamp, paintCode, linkOf } from '../ui/card.js';
import { crack, makeSpecimen } from '../ui/toys.js';
import { inspect, replay } from '../core/stamp.js';
import { signedBadge } from '../core/badge.js';

const real = makeSpecimen(), good = inspect(real);

// ---------- cheat on paper, then on a stamp ----------

const guilloche = (cx, cy, r, n, k, turns) => { let d = ''; for (let i = 0; i <= 360 * turns; i += 2) { const a = i * Math.PI / 180, q = r + k * Math.cos(a * n); d += `${i ? 'L' : 'M'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`; } return d; };
const paper = $('#paper'), says = paper.parentNode.lastElementChild;
let level = 4;
const four = el('button.level', { type: 'button', 'data-touch': '', 'aria-label': 'Change the level on the certificate', onclick: () => {
  level = level === 9 ? 4 : level + 1; four.textContent = level;
  if (!calm()) spring({ from: 1.35, to: 1, stiffness: 420, damping: 17, onUpdate: (v) => { four.style.scale = v; } });
  says.textContent = level === 4 ? 'Paper' : ['Nobody can tell.', 'Still perfect.', 'There is no level 7.', 'Paper doesn\'t mind.', 'Frame it.'][level - 5]; says.className = level === 4 ? '' : 'bad';
} }, '4');
paper.append(svg('svg', { viewBox: '0 0 420 300', 'aria-hidden': 'true' },
  svg('rect', { x: 4, y: 4, width: 412, height: 292, class: 'c-page' }), svg('rect', { x: 16, y: 16, width: 388, height: 268, class: 'c-rule' }), svg('rect', { x: 23, y: 23, width: 374, height: 254, class: 'c-thin' }),
  svg('path', { d: guilloche(350, 226, 30, 12, 7, 1) + guilloche(350, 226, 20, 9, 6, 1), class: 'c-seal' }), svg('path', { d: 'M60 238c14-26 22-22 18-4s8 10 16-4 8 14 18 2 12-20 14-4 14 8 24-2', class: 'c-pen' }), svg('path', { d: 'M52 248h124', class: 'c-thin' }),
  svg('text', { x: 210, y: 66, class: 'c-title' }, 'Certificate'), svg('text', { x: 210, y: 98, class: 'c-who' }, 'Asha has passed'), svg('text', { x: 178, y: 172, class: 'c-what' }, 'Maths, level')), four);

const hold = el('button.hold', { type: 'button', 'aria-label': 'Change the level on the stamp' }), canvas = el('canvas', {}), told = $('#stamp').parentNode.lastElementChild;
hold.append(canvas); $('#stamp').append(hold);
const size = () => Math.floor(Math.min($('#stamp').clientWidth, $('#stamp').clientHeight || 999, 380));
let broken = false;
const paint = () => drawStamp(canvas, broken ? cheated : real, broken ? inspect(cheated) : good, size());
// There is no 4 to edit: the level comes from the answers. So the only way up is to change an answer.
const cheated = { ...real, answers: real.answers.map((a, i) => (good.rows[i].right ? a : { ...a, text: good.rows[i].challenge.solution })) };
hold.addEventListener('click', () => {
  hold.querySelector('.half')?.remove(); canvas.style.translate = '';
  broken = !broken; paint();
  if (broken) { crack(hold, canvas); told.textContent = 'It breaks. There is no 4 in here, only answers.'; told.className = 'good'; } else { slam(canvas, 1.3); told.textContent = 'Stamp'; told.className = ''; }
});
fontsReady.then(paint); addEventListener('resize', () => { hold.querySelector('.half')?.remove(); canvas.style.translate = ''; paint(); });

// ---------- stamp, solve, miss, show ----------

const words = [...document.querySelectorAll('.words button')], shots = [...document.querySelectorAll('.moves .rail figure')], rail = $('.moves .rail');
const choose = (k) => { words.forEach((b) => b.setAttribute('aria-pressed', b.dataset.step === k)); shots.forEach((f) => { const on = f.dataset.step === k, was = f.classList.contains('on'); f.classList.toggle('on', on); if (on && !was && !calm() && innerWidth > 899) spring({ from: 1.06, to: 1, stiffness: 260, damping: 18, onUpdate: (v) => { f.style.scale = v; } }); }); };
words.forEach((b) => { const go = () => { choose(b.dataset.step); if (innerWidth < 900) { const f = shots.find((x) => x.dataset.step === b.dataset.step); rail.scrollTo({ left: f.offsetLeft - rail.offsetLeft - 20, behavior: calm() ? 'auto' : 'smooth' }); } }; b.addEventListener('click', go); b.addEventListener('focus', go); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') go(); }); });
rail.addEventListener('scroll', () => { if (innerWidth > 899) return; const mid = rail.scrollLeft + rail.clientWidth / 2, near = shots.reduce((a, f) => (Math.abs(f.offsetLeft - rail.offsetLeft + f.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft - rail.offsetLeft + a.offsetWidth / 2 - mid) ? f : a)); words.forEach((b) => b.setAttribute('aria-pressed', b.dataset.step === near.dataset.step)); }, { passive: true });

// ---------- what you leave with ----------

onView($('.get'), () => fontsReady.then(() => {
  const solid = $('#solid canvas'), code = $('#scan canvas'), fit = () => Math.min(300, $('#solid').parentNode.clientWidth - 20);
  drawStamp(solid, real, good, fit()); paintCode(code, real, Math.min(250, fit())); $('#scan').href = linkOf(real);
  slam(solid, 1.8);
}), '-15%');
$('#file').setAttribute('aria-label', 'Download the badge file of this stamp');
$('#file').addEventListener('click', () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(signedBadge(real, replay(real)), null, 2)], { type: 'application/json' })), download: 'maths-level-4.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
