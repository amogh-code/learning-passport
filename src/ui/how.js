// The page that explains it: take the stamp apart, bend the odds, see the limits.
import { $, el, spring, calm, effects } from './kit.js';
import { paintPaper } from './ink.js';
import { drawStamp } from './card.js';
import { exactRace } from '../core/race.js';
import { inspect } from '../core/stamp.js';
import { makeSpecimen } from './toys.js';

effects.on = false;
document.documentElement.style.setProperty('--paper', `url(${paintPaper('how')})`);

// A hundred people of the same skill sit the same kind of test.
const crowd = $('#crowd'), slider = $('#skill'), said = $('#said'), rate = $('#rate');
const people = Array.from({ length: 100 }, () => crowd.appendChild(el('i')));
function show() {
  const p = +slider.value, { yes, asked } = exactRace(p / 100);
  let n = 0;
  people.forEach((b, i) => { const on = i < Math.round(yes * 100); if (on) n++; if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); if (!calm()) spring({ from: 0.3, to: 1, stiffness: 300, damping: 15, onUpdate: (v) => { b.style.scale = v; } }); } });
  said.textContent = `${p} in 100`; rate.textContent = `${n} of 100 get the stamp, after about ${asked.toFixed(0)} questions`;
  slider.setAttribute('aria-valuetext', `Solves ${p} in 100, ${n} of 100 get the stamp`);
}
slider.addEventListener('input', show); show();

const s = makeSpecimen(), canvas = $('#sample');
const paint = () => drawStamp(canvas, s, inspect(s), Math.min(300, innerWidth - 120));
document.fonts.load('800 20px "Sofia Cond"').then(() => document.fonts.ready).then(paint, paint);
