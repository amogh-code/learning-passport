// Runs one test from the first challenge to the stamp.
import { el, wait, slam, spring, blip, tuck, calm, clamp } from './kit.js';
import { paintStamp, INK, dateOf } from './ink.js';
import { VIEWS } from './views.js';
import { begin, step, LEVELS } from '../core/race.js';
import { challenge, signStamp, trackOf } from '../core/stamp.js';
import * as store from './store.js';

export const TINT = { maths: '#FCE3E5', code: '#E7E1FA', chess: '#E8E2F0', fold: '#DCE9FC', ear: '#FBDFEE', map: '#DDF0E4' };
const room = () => document.getElementById('room');

// Opens a full page over the passport. Everything behind it stops listening.
export function openRoom(node, { onclose } = {}) {
  const was = document.activeElement, main = document.querySelector('main');
  room().replaceChildren(node); main.inert = true; document.documentElement.classList.add('busy'); tuck(true);
  const keys = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', keys);
  let done = false;
  function close() {
    if (done) return;
    done = true; removeEventListener('keydown', keys); onclose?.();
    if (room().firstChild === node) { room().replaceChildren(); main.inert = false; document.documentElement.classList.remove('busy'); tuck(false); was?.focus?.({ preventScroll: true }); }
  }
  node.querySelector('[autofocus]')?.focus();
  return close;
}

// Six columns, one per level. Right adds a pip, wrong takes one away. Three pips and it is proven.
export function columns(race) {
  const cols = Array.from({ length: LEVELS }, (_, i) => el('div.col', {}, el('div.up', {}, el('i'), el('i'), el('i')), el('b', {}, String(i + 1)), el('div.down', {}, el('i'), el('i'), el('i'))));
  const node = el('div.columns', { role: 'img' }, cols);
  function draw(r, popped) {
    cols.forEach((c, i) => {
      const lead = r.leads[i + 1], ups = [...c.querySelectorAll('.up i')], downs = [...c.querySelectorAll('.down i')];
      c.classList.toggle('now', r.level === i + 1 && !r.done); c.classList.toggle('won', r.done?.result === 'yes' && r.done.level === i + 1);
      c.classList.toggle('off', r.mode === 'race' && r.level !== i + 1);
      ups.forEach((p, k) => { const on = lead > k; if (on !== p.classList.contains('on')) { p.classList.toggle('on', on); if (popped && on && !calm()) spring({ from: 2.6, to: 1, stiffness: 380, damping: 17, onUpdate: (v) => { p.style.scale = v; } }); } });
      downs.forEach((p, k) => p.classList.toggle('on', -lead > k));
    });
    node.setAttribute('aria-label', `Level ${r.level}. ${r.leads[r.level]} of 3 pips.`);
  }
  draw(race);
  return { node, draw };
}

// live: { stamp, witness } when somebody else's device is asking.
export function takeTest({ track: id, mode = 'climb', start = 1, live = null, onstamp, onclose }) {
  const track = trackOf(id), ink = INK[track.key];
  const s = {
    track: id, recipe: track.recipe, mode, start, holder: live ? live.stamp.holder : store.me, nonce: store.nonce(),
    minute: Math.floor(Date.now() / 60000), tries: live ? live.stamp.tries : store.countTry(id), name: live ? live.stamp.name : store.name(), answers: [],
  };
  let race = begin(mode, start), view = null, extra = null, clock = 0, busy = false, dead = false;
  const cols = columns(race), bar = el('i'), time = el('div.clock', { role: 'timer', 'aria-label': 'Time left' }, bar);
  const shut = el('button.shut', { type: 'button', 'aria-label': 'Close', 'data-touch': '', onclick: () => close() }, '✕');
  const board = el(`div.board.in-${track.key}`, {}), say = el('p.verdict', { 'aria-live': 'assertive' });
  const node = el('div.test', { role: 'dialog', 'aria-modal': 'true', 'aria-label': `${track.name} test`, style: `--ink:${ink};--tint:${TINT[track.key]}` }, el('header', {}, cols.node, shut), time, say, board);
  const stopAll = () => { cancelAnimationFrame(clock); view?.stop(); extra?.stop(); view = extra = null; };
  const close = openRoom(node, { onclose: () => { dead = true; stopAll(); onclose?.(); } });

  let t0 = 0, away = 0;
  function ask() {
    stopAll();
    const c = challenge(s, s.answers.length, race.level), host = el('div.view');
    board.replaceChildren(host); busy = false;
    // The one rule, said once, on the first question of a skill.
    const newcomer = !live && s.tries === 1 && !s.answers.length; say.textContent = newcomer ? 'Get three ahead.' : ''; say.className = `verdict${newcomer ? ' hint' : ''}`;
    view = VIEWS[track.key](host, c, { submit: (text) => answer(c, text) });
    if (!calm()) spring({ from: 26, to: 0, stiffness: 260, damping: 20, onUpdate: (v) => { host.style.translate = `0 ${v}px`; }, onDone: () => { host.style.translate = ''; } });
    t0 = performance.now(); away = 0; time.classList.remove('low'); node.scrollTop = 0;
    const tick = () => {
      const left = 1 - (performance.now() - t0) / 1000 / c.seconds;
      bar.style.transform = `scaleX(${clamp(left, 0, 1)})`; time.classList.toggle('low', left < 0.2);
      if (left <= 0) return answer(c, '');
      clock = requestAnimationFrame(tick);
    };
    tick();
  }

  async function answer(c, text) {
    if (busy || dead) return;
    busy = true; cancelAnimationFrame(clock);
    const tenths = Math.max(1, Math.round((performance.now() - t0) / 100)), right = text !== '' && tenths <= c.seconds * 10 + 20 && track.grade(c, text);
    s.answers.push({ text, tenths });
    race = step(race, right);
    blip(right); cols.draw(race, true); board.classList.add('marked');
    say.textContent = right ? 'Yes.' : text ? 'Not this time. Look:' : 'Time. Look:';
    say.className = `verdict ${right ? 'right' : 'wrong'}`;
    if (right) { await wait(race.done ? 1000 : 750); board.classList.remove('marked'); if (!dead) (race.done ? finish() : ask()); return; }
    if (!calm()) spring({ from: 14, to: 0, stiffness: 500, damping: 12, onUpdate: (v) => { board.style.translate = `${v}px 0`; } });
    extra = view.explain(text);
    const next = el('button.go.next', { type: 'button', 'data-touch': '', onclick: () => { board.classList.remove('marked'); if (race.done) finish(); else ask(); } }, race.done ? 'See result' : 'Next');
    board.firstChild.append(el('div.explain', {}, extra.node, el('div.steer', {}, extra.bar, next)));
    board.classList.remove('marked');
    next.focus({ preventScroll: true });
  }

  function finish() {
    stopAll(); time.style.visibility = 'hidden'; say.textContent = '';
    const { result, level, lead } = race.done, n = s.answers.length, won = result === 'yes';
    board.className = 'board result';
    if (live) return finishLive(won, level, n);
    if (!won) {
      const lower = Math.max(1, level - 1);
      board.replaceChildren(el('div.end', {},
        el('h2', {}, result === 'unsure' ? 'Too close to call.' : 'Not yet.'),
        el('p', {}, result === 'unsure' ? `${n} challenges and still on the edge of level ${level}.` : `Three more misses than hits at level ${level}.`),
        el('div.row', {}, el('button.go', { type: 'button', 'data-touch': '', autofocus: true, onclick: () => again({ mode: 'climb', start: mode === 'race' ? lower : 1 }) }, 'Go again'), el('button', { type: 'button', 'data-touch': '', onclick: close }, 'Back'))));
      board.querySelector('.go').focus({ preventScroll: true });
      return;
    }
    const canvas = el('canvas', { role: 'img', 'aria-label': `${track.name}, level ${level} stamp` }), size = Math.min(380, innerWidth - 60, innerHeight * (innerWidth < 760 ? 0.36 : 0.42));
    const box = el('input', { type: 'text', maxlength: '40', placeholder: 'Your name', value: store.name(), 'aria-label': 'Your name', autocomplete: 'name' });
    const paint = () => paintStamp(canvas, { key: track.key, name: track.name, level, date: dateOf(s.minute), kind: 'alone', seed: String(s.minute) + id }, size);
    paint();
    const keep = (then) => { store.setName(box.value); const stamp = signStamp({ ...s, name: store.name() }, store.secret); store.keep(stamp); onstamp?.(stamp); if (then) then(); else close(); };
    board.replaceChildren(el('form.end', { onsubmit: (e) => { e.preventDefault(); keep(); } },
      canvas, el('h2', {}, `Level ${level}. It's real.`), el('p', {}, track.can[level - 1]),
      el('div.row', {}, box, el('button', { type: 'submit', class: 'go', 'data-touch': '' }, 'Keep it')),
      level < LEVELS && el('button.quiet', { type: 'button', onclick: () => keep(() => again({ mode: 'race', start: level + 1 })) }, `Keep it and try level ${level + 1}`)));
    slam(canvas, 2.2);
  }

  async function finishLive(won, level, n) {
    if (won) { const stamp = signStamp({ ...s, witness: { key: store.me, name: live.witness } }, store.secret); return live.done(stamp, board, close); }
    board.replaceChildren(el('div.end', {}, el('h2', {}, race.done.result === 'unsure' ? 'Too close to call.' : 'It did not hold.'), el('p', {}, `${n} fresh challenges at level ${level}.`), el('div.row', {}, el('button.go', { type: 'button', 'data-touch': '', onclick: () => again({ mode: 'race', start }) }, 'Ask again'), el('button', { type: 'button', 'data-touch': '', onclick: close }, 'Back'))));
  }

  function again(o) { close(); takeTest({ track: id, live, onstamp, onclose, ...o }); }

  if (document.fonts?.ready) document.fonts.ready.then(() => { if (!dead) ask(); }); else ask();
  return close;
}
