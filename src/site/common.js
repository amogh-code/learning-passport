// Shared by the four pages around the tool: the menu inked like stamps, Start, and the phone bar.
import { $, calm, spring } from '../ui/kit.js';

export const onView = (node, start, margin = '0px') => { const o = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { o.disconnect(); start(); } }, { rootMargin: margin }); o.observe(node); };
export const whileSeen = (node, change) => { let seen = false; const tell = () => change(seen && !document.hidden); new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; tell(); }).observe(node); document.addEventListener('visibilitychange', tell); };
export const fontsReady = document.fonts.load('800 20px "Sofia Cond"').then(() => document.fonts.ready).catch(() => {});

// Every page you visit gets inked in the menu, the way a passport fills.
const PLACE = 'learning-passport-pages', nav = $('.edge'), here = nav.querySelector('[aria-current]');
let seen = [];
try { seen = JSON.parse(sessionStorage.getItem(PLACE)) || []; } catch { /* no storage: the menu just starts empty each time */ }
nav.querySelectorAll('a[data-page]').forEach((a) => { if (seen.includes(a.dataset.page)) a.classList.add('inked'); });
if (here && !seen.includes(here.dataset.page)) {
  seen.push(here.dataset.page);
  try { sessionStorage.setItem(PLACE, JSON.stringify(seen)); } catch { /* same */ }
  if (!calm()) setTimeout(() => spring({ from: 1.7, to: 1, stiffness: 520, damping: 24, onUpdate: (v) => { here.style.scale = v; }, onDone: () => { here.style.scale = ''; } }), 250);
}

// On a phone the bar sits above the credit, and sinks when the credit steps aside.
const fold = () => { const s = document.scrollingElement, room = s.scrollHeight - innerHeight; document.documentElement.classList.toggle('sunk', room > 160 && s.scrollTop > 60 && s.scrollTop < room - 60); };
addEventListener('scroll', fold, { passive: true }); addEventListener('resize', fold); fold();

// A big Start on the page makes the one in the menu unnecessary while it is on screen.
const big = $('#start'), small = nav.querySelector('.begin'), near = new Set();
const watch = new IntersectionObserver((l) => { l.forEach((e) => near[e.isIntersecting ? 'add' : 'delete'](e.target)); nav.classList.toggle('hush', near.size > 0); });
document.querySelectorAll('#start, .big-start').forEach((n) => watch.observe(n));

// Start opens the cover onto the passport page.
document.querySelectorAll('a[href="play.html"]').forEach((a) => a.addEventListener('click', (e) => {
  if (calm() || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); leave(a.href);
}));
function leave(to) {
  const lid = document.createElement('div'); lid.className = 'lid'; lid.innerHTML = '<i></i>'; document.body.append(lid);
  setTimeout(() => { location.href = to; }, 420);
}
addEventListener('pageshow', () => document.querySelectorAll('.lid').forEach((n) => n.remove()));
addEventListener('keydown', (e) => { if (e.key === 'Enter' && big && !e.target.closest?.('a,button,input,summary')) big.click(); });
export { small };
