// Two toys. One shows how fast asking again finds a bluffer. The other lets you attack a real signed stamp.
import { el, svg, spring, slam, calm, blip, clamp } from './kit.js';
import { INK, paintStamp, dateOf } from './ink.js';
import { drawStamp } from './card.js';
import { SAY } from './views.js';
import { Rng, hash } from '../core/rng.js';
import { begin, step, LEAD, odds } from '../core/race.js';
import { challenge, signStamp, inspect, replay, trackOf } from '../core/stamp.js';
import { publicKey } from '../vendor/noble.js';
import { TRACKS } from '../tracks/index.js';
import * as store from './store.js';

// ---------- passport photos ----------

const HAIR = [
  'M58 92C50 40 78 22 100 22s50 18 42 70c-4-22-14-34-30-38-18 8-40 8-46 12-4 6-6 14-8 26Z',
  'M52 150C40 70 62 20 100 20s60 50 48 130h-14c4-30 6-60 0-84-20-4-40-12-48-16-10 14-22 20-24 40-2 22 0 40 4 60Z',
  'M56 88c-4-20 0-34 8-42 4-18 26-26 40-24 22 0 40 16 40 40 2 10 2 18 0 26-4-16-8-24-14-30-22 4-44 2-60 0-8 8-12 18-14 30Z',
  'M100 10a18 18 0 0 1 14 28c20 6 32 24 28 54-4-20-16-34-42-36-26 2-38 16-42 36-4-30 8-48 28-54a18 18 0 0 1 14-28Z',
  'M60 80c-14-2-18-18-8-26-4-14 10-24 20-20 6-14 26-16 34-6 12-6 28 2 28 16 14 2 16 20 6 28 2 4 2 8 0 12-6-14-14-22-22-26-20 4-36 2-46 0-6 6-10 12-12 22Z',
  'M57 84c2-10 6-18 12-24 20-10 42-10 62 0 6 6 10 14 12 24-4-8-8-12-14-14-20-4-38-4-58 0-6 2-10 6-14 14Z',
];
export function portrait(seed) {
  const r = new Rng('face ' + seed), ink = r.pick(Object.values(INK)), hair = r.pick(HAIR), wide = r.range(38, 44), glasses = r.chance(1, 3), beard = r.chance(1, 4), brow = r.range(-3, 3), top = r.int(3);
  return svg('svg', { viewBox: '0 0 200 240', class: 'photo', 'aria-hidden': 'true', style: `--ink:${ink}` },
    svg('rect', { width: 200, height: 240, class: 'back' }),
    svg('path', { d: 'M18 240c2-44 30-58 62-64h40c32 6 60 20 62 64Z', class: 'solid' }),
    top === 0 && svg('path', { d: 'M78 176l22 34 22-34Z', class: 'skin' }), top === 1 && svg('path', { d: 'M74 176c6 16 46 16 52 0', class: 'cut' }), top === 2 && svg('path', { d: 'M100 186v54M76 178l24 18 24-18', class: 'cut' }),
    svg('path', { d: 'M82 140v34c4 12 32 12 36 0v-34Z', class: 'skin' }),
    svg('path', { d: `M${100 - wide} 92c0-60 ${wide * 2}-60 ${wide * 2} 0 0 40-18 66-${wide} 66s-${wide}-26-${wide}-66Z`, class: 'skin' }),
    beard && svg('path', { d: `M${101 - wide} 104c4 16 14 20 24 20 6-6 24-6 30 0 10 0 20-4 24-20-2 34-20 56-39 56s-37-22-39-56Z`, class: 'solid' }),
    svg('path', { d: hair, class: 'solid' }),
    svg('path', { d: `M74 ${90 + brow}q9-6 18 0M108 90q9-6 18 ${brow}`, class: 'pen' }), svg('circle', { cx: 83, cy: 101, r: 3.6, class: 'dot' }), svg('circle', { cx: 117, cy: 101, r: 3.6, class: 'dot' }),
    glasses && svg('path', { d: 'M69 94h27v17a10 10 0 0 1-10 9h-7a10 10 0 0 1-10-9ZM104 94h27v17a10 10 0 0 1-10 9h-7a10 10 0 0 1-10-9ZM96 99q4-3 8 0', class: 'pen' }),
    svg('path', { d: 'M100 104l-5 17q4 4 9 1', class: 'pen' }), svg('path', { d: beard ? 'M90 137q10 5 20 0' : `M88 136q12 ${6 + brow} 24 0`, class: beard ? 'cut' : 'pen' }));
}

// ---------- catch the bluffer ----------

export function bluff(host) {
  let n = 0, caught = 0, asked = 0, who = null;
  const photo = el('div.frame', {}), claim = el('p.claim', {}), talk = el('div.talk', { 'aria-live': 'polite' });
  const marker = el('i.marker', {}), odd = el('output.odds', {}, '1 : 1'), track = el('div.rail', {}, Array.from({ length: LEAD * 2 + 1 }, () => el('s')), marker);
  const left = el('button.liar', { type: 'button', 'data-touch': '', onclick: () => decide(false) }, 'Bluffing'), right = el('button.true', { type: 'button', 'data-touch': '', onclick: () => decide(true) }, 'Real');
  const ask = el('button.go', { type: 'button', 'data-touch': '', onclick: () => (who.over ? next() : again()) }, 'Ask again'), score = el('p.score', {});
  host.append(el('div.person', {}, photo, claim), el('div.scale', {}, talk, odd, el('div.ends', {}, left, track, right), el('div.row', {}, ask, score)));
  let at = 0;
  const slide = spring({ from: 0, to: 0, stiffness: 190, damping: 13, onUpdate: (v) => { at = v; marker.style.transform = `translateX(${v / LEAD * 50}%)`; } });
  function next() {
    n++;
    const r = new Rng(crypto.getRandomValues(new Uint8Array(8))), real = r.chance(1, 2), t = r.pick(TRACKS), level = r.range(3, 6);
    who = { real, p: real ? r.range(75, 92) : r.range(8, 25), lead: 0, r, over: false };
    photo.replaceChildren(portrait(String(r.u32()))); claim.replaceChildren('“', `${t.name}? Level ${level}, easy.`, '”');
    talk.replaceChildren(); ask.textContent = 'Ask again'; left.disabled = right.disabled = false; show();
    if (!calm()) spring({ from: 60, to: 0, stiffness: 210, damping: 17, onUpdate: (v) => { photo.style.translate = `${v}px 0`; photo.style.rotate = `${v / 9 - 2}deg`; } });
  }
  const show = () => { slide.to(clamp(who.lead, -LEAD, LEAD)); const o = odds(Math.abs(who.lead)); odd.textContent = who.lead >= 0 ? `${o} : 1 real` : `${o} : 1 bluffing`; if (!who.lead) odd.textContent = '1 : 1'; };
  function again() {
    asked++;
    const ok = who.r.int(100) < who.p;
    who.lead += ok ? 1 : -1; blip(ok);
    const m = el(`i.${ok ? 'yes' : 'no'}`, { 'aria-label': ok ? 'right' : 'wrong' }, ok ? '✓' : '✗'); talk.append(m); if (talk.children.length > 9) talk.firstChild.remove();
    if (!calm()) spring({ from: 0.2, to: 1, stiffness: 420, damping: 16, onUpdate: (v) => { m.style.scale = v; } });
    show();
    if (Math.abs(who.lead) >= LEAD) { ask.disabled = true; setTimeout(() => { ask.disabled = false; decide(who.lead > 0); }, 500); }
  }
  function decide(real) {
    if (who.over) return;
    who.over = true; left.disabled = right.disabled = true;
    const hit = real === who.real; caught += hit;
    const mark = el(`b.ruling.${who.real ? 'real' : 'fake'}`, {}, who.real ? 'REAL' : 'BLUFF'); photo.append(mark); slam(mark, 2.4);
    ask.textContent = 'Next person';
    score.textContent = `${hit ? 'You saw it.' : 'Fooled.'} ${caught} of ${n}, ${(asked / n).toFixed(1)} questions each.`;
  }
  next();
}

// ---------- try to fake one ----------

export function makeSpecimen() {
  const t = TRACKS[0], me = hash('specimen holder'), by = hash('specimen witness');
  const r = new Rng('specimen 7'), s = { track: t.id, recipe: t.recipe, mode: 'race', start: 4, holder: publicKey(me), nonce: hash('specimen nonce').slice(0, 10), minute: 29700000, tries: 2, name: 'Asha', answers: [] };
  let race = begin('race', 4);
  for (const right of [true, false, true, true, true]) { const c = challenge(s, s.answers.length, 4); s.answers.push({ text: right ? c.solution : t.blunder(c, r), tenths: r.range(200, 700) }); race = step(race, right); }
  s.witness = { key: publicKey(by), name: 'Vikram' };
  return signStamp(s, by);
}

// Two halves slip apart and stay apart.
export function crack(box, canvas) {
  slam(canvas, 1.06);
  if (calm()) return;
  const twin = canvas.cloneNode(); twin.getContext('2d').drawImage(canvas, 0, 0); twin.className = 'half'; box.querySelector('.half')?.remove(); box.append(twin);
  spring({ from: 0, to: 1, stiffness: 160, damping: 9, onUpdate: (v) => { twin.style.translate = `${v * 11}px ${v * 9}px`; twin.style.rotate = `${v * 5}deg`; canvas.style.translate = `${-v * 5}px ${-v * 4}px`; } });
}

export function fake(host) {
  const real = makeSpecimen(), t = trackOf(real.track);
  let s = null;
  const canvas = el('canvas', { role: 'img' }), name = el('button.part', { type: 'button', 'data-touch': '' }), date = el('button.part', { type: 'button', 'data-touch': '' }), list = el('div.answers', {});
  const stampBox = el('div.hold', {}, canvas), out = el('p.break', { 'aria-live': 'polite' }), back = el('button', { type: 'button', 'data-touch': '', onclick: () => set({ ...real }, '') }, 'Undo it'), resign = el('button', { type: 'button', 'data-touch': '' }, 'Sign it myself');
  host.append(el('div.ticket', {}, stampBox, el('div.parts', {}, el('div', {}, el('small', {}, 'Holder'), name), el('div', {}, el('small', {}, 'Date'), date), el('div.wide', {}, el('small', {}, 'Answers'), list))), out, el('div.row', {}, resign, back));
  const size = () => Math.min(300, innerWidth - 100);
  name.onclick = () => set({ ...s, name: s.name === real.name ? (store.name() || 'You') : real.name }, 'New name.');
  date.onclick = () => set({ ...s, minute: s.minute === real.minute ? s.minute + 527040 : real.minute }, 'New date, so new questions. The old answers are nonsense.');
  // A forger with their own key can sign anything, but a new holder means new questions.
  resign.onclick = () => {
    const mine = { ...s, name: store.name() || 'You', holder: store.me };
    delete mine.witness;
    try { replay(mine); } catch (e) { mine.answers = mine.answers.slice(0, e.rows.length); }
    set(signStamp(mine, store.secret), 'Your name, your signature. But a new holder gets new questions, so the old answers fail.', true);
  };
  function set(next, what, signed = false) {
    whole();
    const changed = s !== null; s = next;
    const r = inspect(s);
    name.textContent = s.name; date.textContent = dateOf(s.minute); name.classList.toggle('cut', s.name !== real.name); date.classList.toggle('cut', s.minute !== real.minute);
    list.replaceChildren(...r.rows.map((x, i) => { const [q, a] = SAY[t.key](x.challenge, x.answer); return el(`button.part.${x.right ? 'yes' : 'no'}${s.answers[i].text !== real.answers[i].text ? '.cut' : ''}`, { type: 'button', 'data-touch': '', 'aria-label': `${q} Answer ${a}, ${x.right ? 'right' : 'wrong'}. Press to change it.`, onclick: () => { const answers = s.answers.slice(); answers[i] = { ...answers[i], text: answers[i].text === real.answers[i].text ? (x.right ? '0' : x.challenge.solution) : real.answers[i].text }; set({ ...s, answers }, 'New answer.'); } }, el('span', {}, q), el('b', {}, a)); }));
    drawStamp(canvas, s, r, size()); canvas.setAttribute('aria-label', r.good ? 'Stamp holds' : 'Stamp is broken');
    stampBox.classList.toggle('sealed', r.good && r.witnessed); back.disabled = next.signature === real.signature && r.good; 
    out.className = `break ${r.good ? 'yes' : 'no'}`;
    out.textContent = !changed || !what ? 'This one is real. Tap any part to change it.' : r.good ? `${what} It holds.` : signed ? what : `${what} ${r.result === 'yes' && !r.signed ? 'The signature breaks.' : 'It breaks.'}`;
    if (changed && !r.good) crack(stampBox, canvas); else if (changed) slam(canvas, 1.3);
  }
  function whole() { stampBox.querySelector('.half')?.remove(); canvas.style.translate = ''; }
  set({ ...real }, '');
}
