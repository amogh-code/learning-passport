// One stamp up close: its evidence under a lamp, its checks, its QR code, and the live re-test.
import { el, wait, slam, calm, spring } from './kit.js';
import { paintStamp, INK, dateOf } from './ink.js';
import { SAY } from './views.js';
import { openRoom, takeTest, TINT } from './test.js';
import { inspect, toCode, trackOf, replay } from '../core/stamp.js';
import { pack } from '../core/stamp.js';
import { toDigits } from '../core/text.js';
import { signedBadge } from '../core/badge.js';
import { qr } from '../core/qr.js';
import * as store from './store.js';

// Links always open the tool, whichever page made them.
export const HOME = new URL('../../play.html', import.meta.url).href;
export const linkOf = (s) => `${HOME}#${toCode(s)}`;

export function paintCode(canvas, s, size) {
  const m = qr(HOME + '#', toDigits(pack(s)), 'L'), n = m.length + 8, dpr = Math.min(3, devicePixelRatio || 1), unit = Math.max(1, Math.floor(size * dpr / n)), c = canvas.getContext('2d');
  canvas.width = canvas.height = n * unit; canvas.style.width = canvas.style.height = size + 'px';
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#2B1030';
  m.forEach((row, y) => row.forEach((v, x) => { if (v) c.fillRect((x + 4) * unit, (y + 4) * unit, unit, unit); }));
}

export function drawStamp(canvas, s, r, size) {
  const t = trackOf(s.track);
  paintStamp(canvas, { key: t.key, name: t.name, level: r.level || '?', date: dateOf(s.minute), kind: !r.good ? 'claim' : r.witnessed ? 'seen' : 'alone', by: r.good && s.witness ? `SEEN BY ${s.witness.name}`.toUpperCase().slice(0, 26) : '', seed: String(s.minute) + s.track }, size);
}

const tick = (n) => (n / 10 < 60 ? `${Math.round(n / 10)} s` : `${Math.floor(n / 600)} m ${Math.round(n / 10 % 60)} s`);

export function evidence(s, r) {
  const t = trackOf(s.track);
  return el('ol.proof', {}, r.rows.map((x) => {
    const [q, a] = SAY[t.key](x.challenge, x.answer);
    return el(`li.${x.right ? 'yes' : 'no'}`, {}, el('b', {}, String(x.level)), el('span', {}, q), el('em', {}, a || 'no answer'), el('small', {}, tick(x.tenths)));
  }));
}

// The lamp: evidence printed in ink that only shows where the light falls.
function lamp(sheet, onchange) {
  let on = false;
  const move = (e) => { if (!on) return; const b = sheet.getBoundingClientRect(); sheet.style.setProperty('--x', `${e.clientX - b.left}px`); sheet.style.setProperty('--y', `${e.clientY - b.top}px`); };
  sheet.addEventListener('pointermove', move); sheet.addEventListener('pointerdown', move);
  return (v) => {
    on = v; sheet.classList.toggle('dark', on); onchange?.(on);
    if (!on) return;
    const b = sheet.getBoundingClientRect(), to = Math.min(b.height * 0.5, 300);
    sheet.style.setProperty('--x', `${b.width * 0.5}px`); sheet.style.setProperty('--y', `${to}px`);
    // One slow sweep, so nobody has to guess that the light moves.
    if (!calm()) spring({ from: b.width * 0.12, to: b.width * 0.55, stiffness: 22, damping: 7, onUpdate: (x) => { if (on && !sheet.matches(':hover')) sheet.style.setProperty('--x', `${x}px`); } });
  };
}

export function openCard(s, { onagain, onkeep } = {}) {
  const r = inspect(s), t = trackOf(s.track), mine = store.isMe(s.holder), owned = mine && !onkeep;
  if (!t) return openTrouble(r.problem);
  const canvas = el('canvas', { role: 'img', 'aria-label': `${t.name}, level ${r.level}` }), size = Math.min(430, innerWidth - 90, innerHeight * (innerWidth < 760 ? 0.38 : 0.52));
  drawStamp(canvas, s, r, size);
  const checks = el('ul.checks', {}), code = el('canvas.code', { role: 'img', 'aria-label': 'QR code holding this whole stamp' });
  const holder = s.name || 'Someone';
  const title = r.good ? `${owned ? 'You' : holder}: ${t.name.toLowerCase()}, level ${r.level}.` : 'This stamp is broken.';
  const proof = evidence(s, r), sheet = el('div.sheet', {}, el(`div.face${r.good && r.witnessed ? '.sealed' : ''}`, {}, canvas), proof);
  const light = el('button.uv', { type: 'button', 'data-touch': '', 'aria-pressed': 'false', onclick: () => { const on = light.getAttribute('aria-pressed') !== 'true'; light.setAttribute('aria-pressed', on); shine(on); } }, el('i'), 'Lamp');
  const shine = lamp(sheet);
  const copied = (b, text) => { const was = b.textContent; b.textContent = text; setTimeout(() => { b.textContent = was; }, 1600); };
  const copy = async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(linkOf(s)); copied(b, 'Copied'); } catch { const f = el('input', { class: 'link', value: linkOf(s), readonly: true, 'aria-label': 'Link' }); b.replaceWith(f); f.select(); } };
  const send = async () => { try { await navigator.share({ title: 'My stamp', url: linkOf(s) }); } catch { /* closed the share sheet */ } };
  const file = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(signedBadge(s, replay(s)), null, 2)], { type: 'application/json' })), download: `${t.key}-level-${r.level}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const buttons = [];
  if (onkeep) buttons.push(el('button.go', { type: 'button', 'data-touch': '', onclick: () => { onkeep(); close(); } }, 'Keep it'));
  if (!owned && !onkeep && r.good) buttons.push(el('button.go', { type: 'button', 'data-touch': '', onclick: () => { close(); witness(s, r); } }, 'Make them do it again'));
  if (r.good && navigator.share && matchMedia('(pointer: coarse)').matches) buttons.push(el('button', { type: 'button', 'data-touch': '', onclick: send }, 'Send it'));
  else if (r.good) buttons.push(el('button', { type: 'button', 'data-touch': '', onclick: copy }, 'Copy link'));
  if (r.good && owned) buttons.push(el('button', { type: 'button', 'data-touch': '', onclick: file }, 'Badge file'));
  if (owned && onagain) buttons.push(el('button', { type: 'button', 'data-touch': '', onclick: () => { close(); onagain(r.level); } }, r.level < 6 ? `Try level ${r.level + 1}` : 'Do it again'));
  const node = el('div.test.card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: `--ink:${INK[t.key]};--tint:${TINT[t.key]}` },
    el('header', {}, el('h2', {}, title), el('button.shut', { type: 'button', 'aria-label': 'Close', 'data-touch': '', onclick: () => close() }, '✕')),
    el('div.board.show', {}, el('div.under-lamp', {}, sheet, light), el('div.side', {}, checks, r.good && el('div.scan', {}, code, el('p', {}, owned || onkeep ? 'The whole test is in here. Let someone scan it.' : t.can[r.level - 1])), el('div.row', {}, buttons))));
  const close = openRoom(node, { onclose: () => { if (location.hash.length > 1) history.replaceState(null, '', location.pathname); } });
  if (r.good) paintCode(code, s, Math.min(230, innerWidth - 120));
  runChecks(checks, s, r);
  slam(canvas, 1.4);
  return close;
}

async function runChecks(list, s, r) {
  const n = r.rows.length, right = r.rows.filter((x) => x.right).length;
  const items = [
    [r.made, `${n} challenges made again`, 'The challenges do not come out the same'],
    [r.result === 'yes', `${right} of ${n} right, three ahead`, r.marked ? 'The answers do not reach a level' : 'The test was never finished'],
    [r.signed, 'Signature fits', 'Signature does not fit. Something was changed'],
    [r.good && r.witnessed, r.witnessed ? `${s.witness.name || 'Someone'} watched` : '', r.witnessed ? 'The witness did not sign this' : 'Nobody watched'],
  ];
  for (const [ok, yes, no] of items) { await wait(calm() ? 0 : 260); list.append(el(`li.${ok ? 'yes' : 'no'}`, {}, ok ? yes : no)); }
}

export function openTrouble(why) {
  const close = openRoom(el('div.test.card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Problem', style: '--ink:#CF1F3A;--tint:#FCE3E5' }, el('div.board.result', {}, el('div.end', {}, el('h2', {}, 'This stamp can\'t be read.'), el('p', {}, `${why}. Ask for the link or code again.`), el('button.go', { type: 'button', 'data-touch': '', autofocus: true, onclick: () => close() }, 'Open my passport')))), { onclose: () => history.replaceState(null, '', location.pathname) });
}

// Two people, one device: this one asks, the holder answers, and this one signs.
export function witness(s, r) {
  const t = trackOf(s.track), box = el('input', { type: 'text', maxlength: '24', placeholder: 'Your name, the witness', value: '', 'aria-label': 'Your name, the witness', autofocus: true });
  const holder = s.name || 'them';
  const start = (e) => {
    e.preventDefault(); close();
    takeTest({ track: s.track, mode: 'race', start: r.level, live: { stamp: s, witness: box.value.trim() || 'A witness', done(stamp, board, shut) {
      const rr = inspect(stamp), canvas = el('canvas', { role: 'img', 'aria-label': 'Witnessed stamp' }), code = el('canvas.code', { role: 'img', 'aria-label': 'QR code of the witnessed stamp' });
      drawStamp(canvas, stamp, rr, Math.min(260, innerWidth - 90)); paintCode(code, stamp, Math.min(250, innerWidth - 90));
      const copy = el('button', { type: 'button', 'data-touch': '', onclick: async () => { try { await navigator.clipboard.writeText(linkOf(stamp)); copy.textContent = 'Copied'; } catch { location.hash = toCode(stamp); } } }, 'Copy link');
      board.replaceChildren(el('div.end', {}, el('div.pair', {}, el('div.face.sealed', {}, canvas), code), el('h2', {}, 'Solid ink.'), el('p', {}, `${s.name || 'The holder'} scans this to keep it.`), el('div.row', {}, el('button.go', { type: 'button', 'data-touch': '', onclick: shut }, 'Done'), copy)));
      slam(canvas, 2.2);
    } } });
  };
  const node = el('div.test.card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Watch them do it', style: `--ink:${INK[t.key]};--tint:${TINT[t.key]}` }, el('header', {}, el('span'), el('button.shut', { type: 'button', 'aria-label': 'Close', 'data-touch': '', onclick: () => close() }, '✕')),
    el('div.board.result', {}, el('form.end', { onsubmit: start }, el('h2', {}, `Hand ${holder} this screen. Watch.`), el('p', {}, 'New challenges, picked just now. You don\'t need to know the answers.'), el('div.row', {}, box, el('button', { type: 'submit', class: 'go', 'data-touch': '' }, 'Start')))));
  const close = openRoom(node);
}
