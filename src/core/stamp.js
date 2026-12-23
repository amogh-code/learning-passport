// A stamp carries its whole test: the seed that made the challenges, every answer and
// how long each took. It never carries a score. Whoever reads a stamp makes the
// challenges again, marks the answers again and works the level out for themselves.

import { Rng, hash, concat, utf8, u32 } from './rng.js';
import { begin, step } from './race.js';
import { squeeze, unsqueeze } from './squeeze.js';
import { toBase64, fromBase64 } from './text.js';
import { hashToSign } from './badge.js';
import { sign, verify } from '../vendor/noble.js';
import { TRACKS } from '../tracks/index.js';

const FORMAT = 1;
const MODES = ['climb', 'race'];
const GAP = '\x1e';

export const trackOf = (id) => TRACKS.find((t) => t.id === id);

// The seed ties the challenges to one holder, one moment, one try and one random
// number. In a live check that number comes from the person checking, so nobody can
// have seen the challenges before.
export function seedOf(s) {
  return hash('learning-passport/1', new Uint8Array([s.track, s.recipe, MODES.indexOf(s.mode), s.start]),
    s.holder, s.nonce, u32(s.minute), u32(s.tries));
}

export function challenge(s, index, level) {
  const track = trackOf(s.track);
  const c = track.make(level, new Rng(hash('challenge', seedOf(s), u32(index), u32(level))));
  c.level = level;
  return c;
}

// Plays the whole test back. This is the only place a level ever comes from.
export function replay(s) {
  const track = trackOf(s.track);
  if (!track) throw new Error('This stamp is for a track this passport does not know');
  if (track.recipe !== s.recipe) throw new Error('This stamp was made by another version of the recipe');
  let race = begin(s.mode, s.start);
  const rows = [];
  for (let i = 0; i < s.answers.length; i++) {
    if (race.done) throw Object.assign(new Error('This stamp has answers after the end'), { rows });
    const c = challenge(s, i, race.level), a = s.answers[i];
    const right = a.text !== '' && a.tenths <= c.seconds * 10 + 20 && track.grade(c, a.text);
    rows.push({ level: race.level, challenge: c, answer: a.text, tenths: a.tenths, right });
    race = step(race, right);
  }
  return { race, rows };
}

// ---------- packing ----------

const varint = (n) => { const out = []; while (n > 127) { out.push(n & 127 | 128); n >>>= 7; } out.push(n); return new Uint8Array(out); };

export function pack(s) {
  const name = utf8(s.name || '').slice(0, 60), track = trackOf(s.track);
  const parts = [
    new Uint8Array([FORMAT, s.track, s.recipe, MODES.indexOf(s.mode) << 4 | s.start, s.witness ? 1 : 0]),
    s.holder, s.nonce, u32(s.minute), varint(s.tries), varint(name.length), name,
    varint(s.answers.length), ...s.answers.map((a) => varint(a.tenths)),
  ];
  if (s.witness) {
    const by = utf8(s.witness.name).slice(0, 60);
    parts.push(s.witness.key, varint(by.length), by);
  }
  parts.push(s.signature || new Uint8Array(64), squeeze(s.answers.map((a) => a.text).join(GAP), track.sample));
  return concat(...parts);
}

export function unpack(bytes) {
  let at = 0;
  const take = (n) => { if (at + n > bytes.length) throw new Error('This stamp is cut short'); at += n; return bytes.slice(at - n, at); };
  const number = () => { let n = 0, shift = 0, b; do { b = take(1)[0]; n |= (b & 127) << shift; shift += 7; } while (b > 127 && shift < 35); return n >>> 0; };
  const text = () => new TextDecoder().decode(take(number()));
  const [format, track, recipe, how, seen] = take(5);
  if (format !== FORMAT) throw new Error('That is not a stamp');
  const kind = trackOf(track);
  if (!kind || !MODES[how >> 4]) throw new Error('That is not a stamp');
  const s = { track, recipe, mode: MODES[how >> 4], start: how & 15, holder: take(32), nonce: take(10) };
  const m = take(4);
  s.minute = (m[0] << 24 | m[1] << 16 | m[2] << 8 | m[3]) >>> 0;
  s.tries = number();
  s.name = text();
  const count = number();
  if (count > 40) throw new Error('That is not a stamp');
  const times = Array.from({ length: count }, number);
  if (seen) s.witness = { key: take(32), name: text() };
  s.signature = take(64);
  const texts = unsqueeze(bytes.slice(at), kind.sample).split(GAP);
  if (count && texts.length !== count) throw new Error('This stamp is damaged');
  s.answers = times.map((tenths, i) => ({ text: texts[i], tenths }));
  return s;
}

export const toCode = (s) => toBase64(pack(s));
export const fromCode = (code) => unpack(fromBase64(code));

// ---------- signing and checking ----------

export function signStamp(s, secret) {
  return { ...s, signature: sign(hashToSign(s, replay(s)), secret) };
}

// Everything a stranger can check without asking anybody.
export function inspect(s) {
  const report = { made: false, marked: false, level: 0, lead: 0, result: 'none', signed: false, witnessed: !!s.witness, rows: [], problem: '' };
  try {
    const { race, rows } = replay(s);
    report.rows = rows;
    report.made = true;
    report.marked = race.done !== null;
    if (race.done) { report.result = race.done.result; report.lead = race.done.lead; report.level = race.done.result === 'yes' ? race.done.level : 0; }
    report.signed = verify(s.signature, hashToSign(s, { race, rows }), s.witness ? s.witness.key : s.holder);
  } catch (e) { report.problem = e.message; report.rows = e.rows || []; }
  report.good = report.result === 'yes' && report.signed;
  return report;
}
