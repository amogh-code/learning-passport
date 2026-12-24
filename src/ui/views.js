// One view per territory. A view shows the challenge, collects an answer and, when the
// answer was wrong, plays the solution as a picture instead of describing it.
import { el, svg, clamp, spring, wait, calm, note, blip } from './kit.js';
import { rich, plain } from './marks.js';
import { piece, PIECE } from './pieces.js';
import { makeSheet } from './paper.js';
import { world } from './world.js';
import { run } from '../tracks/py.js';
import { fromFen, play, moves, fromUci, toUci, nameOf, square, isMate, inCheck } from '../tracks/chess-rules.js';
import { NAMES } from '../tracks/map-data.js';

const button = (text, props = {}) => el('button', { type: 'button', 'data-touch': '', ...props }, text);
const go = (text, onclick) => button(text, { class: 'go', onclick });

// Reveals things one by one. Tapping ahead shows them all.
function player(total, show, { pace = 900, label = 'step' } = {}) {
  let at = 0, alive = true, playing = !calm();
  const bar = el('input', { type: 'range', min: '0', max: String(total - 1), value: '0', 'aria-label': `Move through every ${label}`, oninput: () => { playing = false; at = +bar.value; show(at); } });
  const move = (by) => { playing = false; at = clamp(at + by, 0, total - 1); bar.value = at; show(at); };
  const node = el('div.player', {}, button('‹', { 'aria-label': 'Back', onclick: () => move(-1) }), bar, button('›', { 'aria-label': 'Forward', onclick: () => move(1) }));
  if (!playing) { at = total - 1; bar.value = at; }
  show(at);
  (async () => { while (alive && playing && at < total - 1) { await wait(pace); if (!alive || !playing) return; at++; bar.value = at; show(at); } })();
  return { bar: total > 1 ? node : null, stop() { alive = false; } };
}

// ---------- maths ----------

export function triangle([a, b, c]) {
  const q = (v) => (v === '?' ? 'ask' : '');
  return svg('svg', { viewBox: '0 0 260 170', class: 'triangle', role: 'img', 'aria-label': `Right triangle with sides ${a}, ${b} and long side ${c}` },
    svg('path', { d: 'M40 20V140H230Z' }), svg('path', { d: 'M40 124H56V140', class: 'thin' }),
    svg('text', { x: 22, y: 86, class: q(a) }, String(a)), svg('text', { x: 135, y: 162, class: q(b) }, String(b)), svg('text', { x: 150, y: 70, class: q(c) }, String(c)));
}

function maths(host, c, api) {
  let typed = '';
  const lines = c.text.split('\n'), out = el('output.typed', { 'aria-live': 'polite' }), board = el('div.sum', { role: 'img', 'aria-label': plain(c.text) }, c.triangle ? triangle(c.triangle) : lines.map((l) => el('div', {}, rich(l))));
  if (!c.triangle && plain(c.text).length > 26) board.classList.add('long');
  const show = () => { out.textContent = typed.replace('-', '−') || ' '; out.classList.toggle('blank', !typed); };
  const press = (k) => {
    if (k === 'back') typed = typed.slice(0, -1);
    else if (k === 'ok') { if (/\d/.test(typed)) api.submit(typed); return; }
    else if (typed.length < 12) typed += k;
    show();
  };
  const key = (label, k, props = {}) => button(label, { onclick: () => press(k), ...props });
  const pad = el('div.pad', {}, ['7', '8', '9'].map((n) => key(n, n)), key('⌫', 'back', { 'aria-label': 'Delete' }), ['4', '5', '6'].map((n) => key(n, n)), key('−', '-', { 'aria-label': 'Minus' }),
    ['1', '2', '3'].map((n) => key(n, n)), key('/', '/', { 'aria-label': 'Fraction bar' }), key('0', '0'), key('.', '.', { 'aria-label': 'Point' }), key('OK', 'ok', { class: 'go wide' }));
  const keys = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (/^[0-9./-]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('back'); else if (e.key === 'Enter' && !e.target.closest?.('button:not(.pad *)')) { e.preventDefault(); press('ok'); }
  };
  addEventListener('keydown', keys);
  show();
  host.append(board, el('div.reply', {}, out, pad));
  return {
    stop: () => removeEventListener('keydown', keys),
    explain() {
      const steps = c.steps.filter((s, i) => s !== c.steps[i - 1]), rows = steps.map((s) => el('li', {}, rich(s)));
      const p = player(rows.length, (at) => rows.forEach((r, i) => { r.classList.toggle('on', i <= at); r.classList.toggle('now', i === at); }), { pace: 850 });
      return { node: el('ol.steps', {}, rows), bar: p.bar, stop: p.stop };
    },
  };
}

// ---------- code ----------

const COLOUR = /("[^"]*"|'[^']*')|\b(def|return|for|while|if|elif|else|in|and|or|not|break|lambda|True|False|None)\b|\b(\d+)\b|\b(print|len|range|sum|str|int|sorted|max|min|zip|list|set|enumerate)\b/g;
function colour(line) {
  const out = []; let at = 0;
  for (const m of line.matchAll(COLOUR)) { out.push(line.slice(at, m.index), el(m[1] ? 'i.str' : m[2] ? 'i.kw' : m[3] ? 'i.num' : 'i.fn', {}, m[0])); at = m.index + m[0].length; }
  out.push(line.slice(at));
  return out;
}

function code(host, c, api) {
  const rows = c.code.split('\n').map((l) => el('div', {}, colour(l || ' '))), sheet = el('pre.code', { tabindex: '0', 'aria-label': 'Python program' }, rows);
  const box = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'What does it print?', placeholder: 'It prints…' });
  const send = () => { if (box.value.trim()) api.submit(box.value.trim().slice(0, 80)); };
  const form = el('form.say', { onsubmit: (e) => { e.preventDefault(); send(); } }, box, el('button', { type: 'submit', class: 'go', 'data-touch': '' }, 'OK'));
  host.append(sheet, el('div.reply', {}, form));
  if (matchMedia('(pointer: fine)').matches) box.focus();
  return {
    stop() {},
    explain() {
      const { steps, out } = run(c.code), names = el('dl.names'), paper = el('pre.printed', {});
      const p = player(steps.length + 1, (at) => {
        const s = steps[Math.min(at, steps.length - 1)], end = at >= steps.length;
        rows.forEach((r, i) => r.classList.toggle('now', !end && i + 1 === s.line));
        if (!end) rows[s.line - 1]?.scrollIntoView({ block: 'nearest' });
        const before = new Map([...names.children].map((n) => [n.dataset.key, n.dataset.value]));
        names.replaceChildren(...s.names.map(([n, v]) => el(`div${before.has(n) && before.get(n) !== v ? '.new' : ''}`, { 'data-key': n, 'data-value': v }, el('dt', {}, n), el('dd', {}, v))));
        paper.textContent = end ? out : s.out; paper.hidden = !paper.textContent;
        paper.classList.toggle('done', end);
      }, { pace: clamp(9000 / steps.length, 110, 700), label: 'line as it runs' });
      return { node: el('div.trace', {}, names, paper), bar: p.bar, stop: p.stop };
    },
  };
}

// ---------- chess ----------

export function chessBoard(white, onTry) {
  const layer = el('div.pieces', {}), nodes = new Map(), cells = [];
  const xy = (i) => (white ? [i & 7, i >> 3] : [7 - (i & 7), 7 - (i >> 3)]);
  const put = (n, i) => { const [x, y] = xy(i); n.style.transform = `translate(${x * 100}%, ${y * 100}%)`; };
  const grid = el('div.squares', {}, Array.from({ length: 64 }, (_, k) => {
    const i = white ? k : 63 - k, b = el(`button${((k & 7) + (k >> 3)) % 2 ? '.dark' : ''}`, { type: 'button', 'data-square': String(i), onclick: () => onTry?.(i) });
    cells[i] = b;
    return b;
  }));
  const node = el('div.chess', {}, grid, layer);
  let now = null;
  function sync(p, m) {
    if (m && nodes.has(m.from)) { nodes.get(m.to)?.node.remove(); const it = nodes.get(m.from); nodes.delete(m.from); nodes.set(m.to, it); put(it.node, m.to); layer.append(it.node); }
    for (const [i, it] of nodes) if (p.at[i] !== it.ch) { it.node.remove(); nodes.delete(i); }
    p.at.forEach((ch, i) => { if (ch && !nodes.has(i)) { const n = el('div.at', {}, piece(ch)); put(n, i); layer.append(n); nodes.set(i, { node: n, ch }); } });
    cells.forEach((b, i) => { b.setAttribute('aria-label', nameOf(i) + (p.at[i] ? `, ${p.at[i] < 'a' ? 'white' : 'black'} ${PIECE[p.at[i].toLowerCase()]}` : '')); b.classList.toggle('from', !!m && (i === m.from || i === m.to)); b.classList.toggle('check', inCheck(p) && p.at[i] === (p.white ? 'K' : 'k')); });
    now = p;
  }
  return { node, grid, layer, cells, nodes, sync, light(list, cls = 'can') { cells.forEach((b, i) => b.classList.toggle(cls, list.includes(i))); }, get position() { return now; } };
}

function chess(host, c, api) {
  const first = fromFen(c.fen), mine = !first.white, said = [];
  let p = first, chosen = -1, open = false, legal = [], over = false;
  const line = el('p.hint', {}, el('span.side-chip', {}, piece(mine ? 'K' : 'k')), mine ? 'You are white' : 'You are black');
  const b = chessBoard(mine, press), ask = el('div.become', { hidden: true });
  host.append(el('div.boardwrap', {}, b.node, ask), el('div.reply', {}, line));
  b.sync(p);
  const pick = (i) => { chosen = i; b.light(i < 0 ? [] : [i], 'chosen'); b.light(i < 0 ? [] : legal.filter((m) => m.from === i).map((m) => m.to)); };
  const reply = async (u) => { await wait(calm() ? 0 : 420); if (over) return; const m = fromUci(u); p = play(p, m); b.sync(p, m); legal = moves(p); open = true; };
  reply(c.line[0]);
  function press(i) {
    if (!open) return;
    const ch = p.at[i], own = ch && (ch < 'a') === mine;
    if (chosen >= 0) {
      const can = legal.filter((m) => m.from === chosen && m.to === i);
      if (can.length > 1) { ask.replaceChildren(...can.map((m) => el('button', { type: 'button', 'aria-label': PIECE[m.become], onclick: () => { ask.hidden = true; make(m); } }, piece(mine ? m.become.toUpperCase() : m.become)))); ask.hidden = false; return; }
      if (can.length) return make(can[0]);
    }
    pick(own && i !== chosen ? i : -1);
  }
  function make(m) {
    open = false; pick(-1);
    const u = toUci(m), k = said.length * 2 + 1;
    p = play(p, m); b.sync(p, m); said.push(u);
    const good = u === c.line[k];
    if (isMate(p) || !good || !c.line[k + 1]) { over = true; setTimeout(() => api.submit(said.join(' ')), calm() ? 0 : 330); } else { line.textContent = 'Good. And now?'; reply(c.line[k + 1]); }
  }
  // Dragging a piece is the same as pressing two squares.
  let held = null;
  b.grid.addEventListener('pointerdown', (e) => { const i = +e.target.dataset.square, it = b.nodes.get(i); if (open && it && (it.ch < 'a') === mine) held = { i, it, x: e.clientX, y: e.clientY, on: false }; });
  const drag = (e) => {
    if (!held) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (!held.on && Math.hypot(dx, dy) > 6) { held.on = true; pick(held.i); held.it.node.classList.add('held'); }
    if (held.on) { e.preventDefault(); held.it.node.style.translate = `${dx}px ${dy}px`; }
  };
  const drop = (e) => {
    if (!held) return;
    const h = held; held = null;
    if (!h.on) return;
    h.it.node.classList.remove('held'); h.it.node.style.translate = '';
    const to = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.dataset?.square);
    if (to && +to.dataset.square !== h.i) press(+to.dataset.square);
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    b.grid.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => b.grid.removeEventListener('click', stop, { capture: true }), 60);
  };
  addEventListener('pointermove', drag, { passive: false }); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  return {
    stop() { over = true; removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); },
    explain() {
      over = true; open = false; pick(-1); ask.hidden = true;
      const stops = [play(first, fromUci(c.line[0]))], made = [fromUci(c.line[0])];
      for (const u of c.line.slice(1)) { made.push(fromUci(u)); stops.push(play(stops[stops.length - 1], fromUci(u))); }
      line.textContent = 'Watch';
      const pl = player(stops.length, (at) => { b.sync(stops[at], made[at]); line.textContent = at ? (at % 2 ? 'You' : 'They answer') : 'From here'; }, { pace: 1100, label: 'move' });
      return { bar: pl.bar, stop: pl.stop };
    },
  };
}

// ---------- fold ----------

function fold(host, c, api) {
  const sheet = makeSheet(c), n = c.folds.length, picked = new Set();
  const stills = Array.from({ length: n + 1 }, (_, i) => el('canvas', { role: 'img', 'aria-label': i < n ? `Fold ${i + 1}: ${c.folds[i][0].replace('corner', 'corner ')}` : 'Punched' }));
  let alive = true, turn = 0;
  async function replay() {
    const mine = ++turn;
    stills.forEach((s, i) => { s.style.opacity = i && !calm() ? 0.25 : 1; sheet.draw(s, i < n ? i : n); });
    for (let i = 0; i <= n; i++) {
      if (!alive || mine !== turn) return;
      stills[i].style.opacity = 1;
      if (calm()) { sheet.draw(stills[i], Math.min(i + 1, n), { holes: i === n ? 1 : 0 }); continue; }
      await new Promise((done) => {
        const t0 = performance.now(), time = i < n ? 620 : 260;
        const tick = (now) => { if (!alive || mine !== turn) return done(); const t = clamp((now - t0) / time, 0, 1), e = t * t * (3 - 2 * t); if (i < n) sheet.draw(stills[i], i + e * 0.9999); else sheet.draw(stills[i], n, { holes: e }); if (t < 1) requestAnimationFrame(tick); else { if (i < n) sheet.draw(stills[i], i + 1); done(); } };
        requestAnimationFrame(tick);
      });
      await wait(160);
    }
  }
  const strip = el('div.strip', { onclick: replay, title: 'Tap to watch again' }, stills);
  const cells = [];
  for (let y = 0; y < c.size; y++) for (let x = 0; x < c.size; x++) {
    const key = 'abcdefghijkl'[x] + (y + 1);
    cells.push(el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `Hole at ${key}`, onclick: (e) => { const on = !picked.has(key); if (on) picked.add(key); else picked.delete(key); e.currentTarget.setAttribute('aria-pressed', on); ok.disabled = !picked.size; } }));
  }
  const grid = el('div.holes', { style: `--n:${c.size}` }, cells), ok = go('OK', () => api.submit([...picked].sort().join(' ')));
  ok.disabled = true;
  const under = el('div.under', {}, grid);
  host.append(strip, el('div.reply', {}, el('p.hint', {}, 'Open it. Where are the holes?'), under, ok));
  requestAnimationFrame(replay);
  const again = () => stills.forEach((s, i) => sheet.draw(s, Math.min(i + 1, n), { holes: i === n ? 1 : 0 }));
  const enter = (e) => { if (e.key === 'Enter' && !ok.disabled && ok.isConnected && !e.target.closest?.('button')) ok.click(); };
  addEventListener('resize', again); addEventListener('keydown', enter);
  return {
    stop() { alive = false; removeEventListener('resize', again); removeEventListener('keydown', enter); },
    explain() {
      const big = el('canvas.unfold', { role: 'img', 'aria-label': 'The sheet opening' }), truth = new Set(c.solution.split(' ')), at = (k) => [k.charCodeAt(0) - 97, k.slice(1) - 1];
      const marks = { extra: [...picked].filter((k) => !truth.has(k)).map(at), missed: [...truth].filter((k) => !picked.has(k)).map(at) };
      under.replaceChildren(big); ok.remove();
      let go = true, from = n;
      const slide = (to) => {
        const a = from; from = to;
        if (calm()) return sheet.draw(big, to, { holes: 1, marks: to ? null : marks });
        spring({ from: a, to, stiffness: 60, damping: 13, onUpdate: (v) => { if (go) sheet.draw(big, clamp(v, 0, n), { holes: 1 }); }, onDone: () => { if (go && from === to && !to) sheet.draw(big, 0, { holes: 1, marks }); } });
      };
      requestAnimationFrame(() => sheet.draw(big, from, { holes: 1 }));
      const p = player(n + 1, (k) => { if (big.clientWidth || k) slide(n - k); }, { pace: 1200, label: 'fold' });
      if (calm()) requestAnimationFrame(() => slide(0));
      return { bar: p.bar, stop() { go = false; p.stop(); } };
    },
  };
}

// ---------- ear ----------

const BLACK = [1, 3, 6, 8, 10], NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const noteName = (m) => NOTE[m % 12] + (m > 71 ? '′' : '');

function ear(host, c, api) {
  const mine = [c.tune[0]], n = c.tune.length, low = 60, high = c.top + (BLACK.includes((c.top + 1) % 12) ? 2 : 0);
  let left = 3, timers = [];
  const dots = (tune, cls) => tune.map((m, i) => svg('g', { class: `${cls} n${i}`, transform: `translate(${(i + 0.5) * 100 / n * 3} ${88 - (m - low) / (high - low) * 72})` }, svg('circle', { r: 7 })));
  const draw = svg('svg', { viewBox: '0 0 300 100', class: 'tune', 'aria-hidden': 'true' });
  const slots = () => Array.from({ length: n }, (_, i) => svg('path', { class: 'slot', d: `M${(i + 0.5) * 300 / n - 9} 97H${(i + 0.5) * 300 / n + 9}` }));
  const link = (tune, cls) => svg('path', { class: `link ${cls}`, d: 'M' + tune.map((m, i) => `${(i + 0.5) * 300 / n} ${88 - (m - low) / (high - low) * 72}`).join('L') });
  const show = () => { draw.replaceChildren(...slots(), link(mine, 'you'), ...dots(mine, 'you')); ok.disabled = mine.length < n; undo.disabled = mine.length < 2; };
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  function perform(tune, look) { clear(); tune.forEach((m, i) => { note(m, i * c.beat / 1000 + 0.05, c.beat / 1000 * 1.3); timers.push(setTimeout(() => look?.(i, m), i * c.beat + 50)); }); }
  const play = button('', { class: 'listen', onclick: () => { if (!left) return; left--; count(); perform(c.tune, (i) => { draw.querySelectorAll('.slot').forEach((s, k) => s.classList.toggle('now', k === i)); if (i === n - 1) timers.push(setTimeout(() => draw.querySelectorAll('.slot').forEach((s) => s.classList.remove('now')), c.beat)); }); } });
  const count = () => { play.replaceChildren(svg('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' }, svg('path', { d: 'M8 15v10h7l9 8V7l-9 8Z' }), left ? svg('path', { d: 'M28 13q5 7 0 14M32.500 9q8 11 0 22', class: 'wave' }) : svg('path', { d: 'M28 15l8 10M36 15l-8 10', class: 'wave' })), el('span', {}, left ? `Play it, ${left} left` : 'No plays left')); play.disabled = !left; };
  const strike = (m) => { note(m, 0, 0.5); const k = piano.querySelector(`[data-key="${m}"]`); k?.classList.add('hit'); setTimeout(() => k?.classList.remove('hit'), 160); if (mine.length < n) { mine.push(m); show(); } };
  const LETTERS = 'awsedftgyhujkolp;';
  const keys = [];
  for (let m = low; m <= high; m++) keys.push(m);
  const typed = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !row.isConnected) return;
    const at = LETTERS.indexOf(e.key.toLowerCase());
    if (at >= 0 && low + at <= high) strike(low + at);
    else if (e.key === ' ') { e.preventDefault(); play.click(); } else if (e.key === 'Backspace') undo.click(); else if (e.key === 'Enter' && !ok.disabled && !e.target.closest?.('button')) ok.click();
  };
  addEventListener('keydown', typed);
  const whites = keys.filter((m) => !BLACK.includes(m % 12));
  const piano = el('div.piano', { style: `--n:${whites.length}` }, keys.map((m) => {
    const dark = BLACK.includes(m % 12), at = whites.filter((w) => w < m).length;
    return el(`button${dark ? '.dark' : ''}${m === c.tune[0] ? '.first' : ''}`, { type: 'button', 'data-key': String(m), 'aria-label': noteName(m), style: dark ? `left:${at / whites.length * 100}%` : '', onpointerdown: (e) => { e.preventDefault(); strike(m); }, onclick: (e) => { if (!e.detail) strike(m); } }, el('kbd', { 'aria-hidden': 'true' }, LETTERS[m - low].toUpperCase()));
  }));
  const undo = button('⌫', { 'aria-label': 'Take back the last note', onclick: () => { if (mine.length > 1) { mine.pop(); show(); } } }), ok = go('OK', () => api.submit(mine.join(' ')));
  const row = el('div.row', {}, undo, ok);
  host.append(el('div.hear', {}, play, draw), el('div.reply', {}, piano, row));
  count(); show();
  return {
    stop() { clear(); removeEventListener('keydown', typed); },
    explain() {
      play.remove(); row.remove();
      const both = () => draw.replaceChildren(...slots(), link(mine, 'you'), link(c.tune, 'true'), ...dots(mine, 'you'), ...dots(c.tune, 'true'));
      both();
      const light = (cls) => (i, m) => { draw.querySelectorAll('.big').forEach((g) => g.classList.remove('big')); draw.querySelector(`.${cls}.n${i}`)?.classList.add('big'); const k = piano.querySelector(`[data-key="${m}"]`); k?.classList.add('hit'); setTimeout(() => k?.classList.remove('hit'), 220); };
      const hear = (tune, cls) => () => perform(tune, light(cls));
      timers.push(setTimeout(hear(c.tune, 'true'), 500));
      return { bar: el('div.row', {}, button('The tune', { class: 'hear-true', onclick: hear(c.tune, 'true') }), mine.length > 1 && button('Yours', { class: 'hear-you', onclick: hear(mine, 'you') })), stop: clear };
    },
  };
}

// ---------- map ----------

function map(host, c, api) {
  const canvas = el('canvas.world', { 'data-busy': '', 'aria-label': 'World map. Arrow keys move, Enter picks.' });
  let route = c.kind === 'walk' ? [c.ends[0]] : [], over = false;
  const big = el('p.ask', {}, c.kind === 'find' ? c.names[0] : c.kind === 'between' ? ['What touches both ', el('b', {}, c.names[0]), ' and ', el('b', {}, c.names[1]), '?'] : ['Walk from ', el('b', {}, c.names[0]), ' to ', el('b', {}, c.names[1]), '. Shortest way.']);
  const undo = button('⌫', { 'aria-label': 'Take back', onclick: () => { route = route.slice(0, c.kind === 'walk' ? Math.max(1, route.length - 1) : 0); show(); } });
  const ok = go('OK', () => api.submit(route.join(' '))), count = el('span.count', {});
  const w = world(canvas, { onTap: tap });
  const START = '#7A3FC4', PICK = '#06714A';
  function show() {
    const marks = {};
    if (c.ends) for (const e of c.ends) marks[e] = START;
    for (const r of route) if (!marks[r] || !c.ends) marks[r] = PICK;
    w.show({ marks, route: c.kind === 'walk' ? route : [], labels: c.ends ? c.ends.map((id, i) => ({ id, text: c.names[i] })) : [] });
    ok.disabled = c.kind === 'walk' ? route[route.length - 1] !== c.ends[1] : !route.length;
    undo.disabled = route.length <= (c.kind === 'walk' ? 1 : 0);
    if (c.kind === 'walk') count.textContent = `${route.length - 1} borders crossed`;
  }
  function tap(id) {
    if (over) return;
    if (c.kind !== 'walk') { route = c.ends?.includes(id) ? route : [id]; return show(); }
    const at = route.indexOf(id);
    if (at >= 0) route = route.slice(0, Math.max(1, at + (at === route.length - 1 ? 0 : 1))); else if (route.length < 14) route.push(id);
    show();
  }
  const zooms = el('div.zooms', {}, button('+', { 'aria-label': 'Zoom in', onclick: () => w.zoom(1.7) }), button('−', { 'aria-label': 'Zoom out', onclick: () => w.zoom(1 / 1.7) }));
  host.append(big, el('div.globe', {}, canvas, zooms), el('div.reply.row', {}, undo, count, ok));
  show();
  if (c.ends) requestAnimationFrame(() => w.fly(c.ends));
  return {
    stop: () => w.stop(),
    explain() {
      over = true; undo.remove(); ok.remove();
      const right = c.solution.split(' '), marks = {}, wrong = route.filter((r) => !right.includes(r));
      for (const r of wrong) marks[r] = '#CF1F3A';
      for (const r of right) marks[r] = PICK;
      if (c.ends) for (const e of c.ends) marks[e] = START;
      const ids = [...new Set([...right, ...(c.ends || []), ...(c.kind === 'walk' ? [] : wrong)])];
      w.show({ marks, route: c.kind === 'walk' ? right : [], labels: ids.map((id) => ({ id, text: NAMES[id] || id })) });
      w.fly(ids);
      count.textContent = c.kind === 'walk' ? `${c.steps} borders is the shortest` : '';
      return { stop() {} };
    },
  };
}

export const VIEWS = { maths, code, chess, fold, ear, map };

// One line of evidence: what was asked and what was said.
const NOTES = (t) => t.split(' ').filter(Boolean).map((m) => noteName(+m)).join(' ');
const PLACES = (t) => t.split(' ').filter(Boolean).map((id) => NAMES[id] || id).join(' › ');
export const SAY = {
  maths: (c, a) => [c.triangle ? `triangle ${c.triangle.join(', ')}` : plain(c.text), a.replace('-', '−')],
  code: (c, a) => [c.code.split('\n').pop().trim(), a],
  chess: (c, a) => [`puzzle ${c.id}, rated ${c.rating}`, a],
  fold: (c, a) => [`${c.folds.length} fold${c.folds.length > 1 ? 's' : ''}, ${c.punched.length} punch${c.punched.length > 1 ? 'es' : ''}`, a],
  ear: (c, a) => [`${c.tune.length} notes from ${noteName(c.tune[0])}`, NOTES(a)],
  map: (c, a) => [c.kind === 'find' ? c.names[0] : c.kind === 'between' ? `between ${c.names.join(' and ')}` : `${c.names[0]} to ${c.names[1]}`, PLACES(a)],
};
export { square };
