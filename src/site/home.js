import './common.js';
import { $ } from '../ui/kit.js';
import { onView } from './common.js';
import { show } from './show.js';
import { walk, sit } from './walk.js';

show($('.book'));

// One guess, then a crowd of a hundred really takes the test.
onView($('.guess'), () => {
  const w = walk($('.guess .walk')), told = $('.guess .told'), picks = [...document.querySelectorAll('.picks button')];
  // The first crowd is one that comes out at the true average; every crowd after it is new.
  let first = 1; while (sit(25, 'crowd ' + first).filter((x) => x.yes).length !== 3) first++;
  const again = document.createElement('button'); again.type = 'button'; again.className = 'go'; again.dataset.touch = ''; again.textContent = 'New crowd';
  let guess = 0, total = 0, crowds = 0;
  async function go(seed) {
    again.disabled = true; picks.forEach((b) => { b.disabled = true; }); told.textContent = '';
    const n = await w.run(25, seed);
    total += n; crowds++;
    told.textContent = crowds === 1 ? `${n}. ${guess === 3 ? 'You knew.' : 'Wrong answers drag a bluffer back down.'}` : `${n} this time. ${total} of ${crowds * 100} so far.`;
    again.disabled = false; if (!again.isConnected) { $('.picks').append(again); }
  }
  picks.forEach((b) => b.addEventListener('click', () => { guess = +b.dataset.n; b.classList.add('mine-is'); picks.forEach((x) => x.classList.toggle('true-is', x.dataset.n === '3')); if (innerWidth < 900) $('.guess .walk').scrollIntoView({ behavior: 'smooth', block: 'center' }); go('crowd ' + first); }));
  again.addEventListener('click', () => go(crypto.getRandomValues(new Uint8Array(32))));
}, '600px');
