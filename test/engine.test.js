import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/tracks/index.js';
import { Rng, hash } from '../src/core/rng.js';
import { begin, step, chanceOfYes, LEVELS } from '../src/core/race.js';
import { squeeze, unsqueeze } from '../src/core/squeeze.js';
import { toDigits, fromDigits, toBase64, fromBase64, toBase58 } from '../src/core/text.js';
import { challenge, replay, pack, unpack, signStamp, inspect, toCode, fromCode } from '../src/core/stamp.js';
import { publicKey } from '../src/vendor/noble.js';
import { fromFen, countGames } from '../src/tracks/chess-rules.js';
import { run } from '../src/tracks/py.js';

export function takeTest({ track, mode = 'climb', start = 2, skill = () => 1, seed = 'a', witness }) {
  const r = new Rng('person ' + seed), me = hash('holder ' + seed);
  let s = { track: track.id, recipe: track.recipe, mode, start, holder: publicKey(me), nonce: hash('n' + seed).slice(0, 10), minute: 29700000, tries: 3, name: 'Meera', answers: [] };
  let race = begin(mode, start);
  while (!race.done) {
    const c = challenge(s, s.answers.length, race.level), right = r.int(1000) < skill(race.level) * 1000;
    s.answers.push({ text: right ? c.solution : track.blunder(c, r), tenths: r.range(20, c.seconds * 9) });
    race = step(race, right);
  }
  const by = hash('witness ' + seed);
  if (witness) s.witness = { key: publicKey(by), name: witness };
  return { stamp: signStamp(s, witness ? by : me), race };
}

for (const track of TRACKS) {
  test(`${track.name}: every challenge has a right answer that passes and a wrong one that fails`, () => {
    for (let level = 1; level <= LEVELS; level++) for (let i = 0; i < 300; i++) {
      const r = new Rng(`${track.key} ${level} ${i}`), c = track.make(level, r);
      assert.ok(track.grade(c, c.solution), `${level} ${JSON.stringify(c)}`);
      const bad = track.blunder(c, r);
      assert.ok(!track.grade(c, bad), `${level} ${bad} ${JSON.stringify(c)}`);
      assert.ok(!track.grade(c, ''));
      assert.ok(c.seconds > 0);
    }
  });

  test(`${track.name}: always giving the same answer never beats 1 in 4`, () => {
    for (let level = 1; level <= LEVELS; level++) {
      const seen = new Map();
      for (let i = 0; i < 600; i++) { const s = track.make(level, new Rng(`blind ${level} ${i}`)).solution; seen.set(s, (seen.get(s) || 0) + 1); }
      assert.ok(Math.max(...seen.values()) / 600 < 0.25, `${level} ${Math.max(...seen.values()) / 600}`);
    }
  });
}

test('the same seed makes the same challenge, for ever', () => {
  const sum = TRACKS.map((t) => [1, 2, 3, 4, 5, 6].map((l) => JSON.stringify(Array.from({ length: 40 }, (_, i) => t.make(l, new Rng(`frozen ${l} ${i}`)).solution))).join());
  const print = toBase58(hash(sum.join())).slice(0, 12);
  // If this changes, old stamps stop working: raise the recipe number of the track instead.
  assert.equal(print, FROZEN);
});
const FROZEN = '7XwF8rD2KfzG';

test('a stamp survives packing and signing, and a stranger can check it', () => {
  for (const track of TRACKS) for (const witness of [undefined, 'Ravi']) {
    const { stamp, race } = takeTest({ track, witness, seed: track.key + witness });
    const back = fromCode(toCode(stamp)), seen = inspect(back);
    assert.equal(race.done.result, 'yes');
    assert.equal(seen.level, race.done.level);
    assert.ok(seen.good && seen.signed);
    assert.deepEqual(back.answers, stamp.answers);
    assert.ok(pack(stamp).length < 420, `${track.name} ${pack(stamp).length}`);
  }
});

test('any single changed byte breaks a stamp', () => {
  const { stamp } = takeTest({ track: TRACKS[0], witness: 'Ravi' }), bytes = pack(stamp);
  let passed = 0;
  for (let i = 0; i < bytes.length; i++) {
    const copy = bytes.slice(); copy[i] ^= 1 << (i % 8);
    try { if (inspect(unpack(copy)).good && Buffer.compare(pack(unpack(copy)), Buffer.from(bytes))) passed++; } catch { /* broken is right */ }
  }
  assert.equal(passed, 0);
});

test('the race matches the gambler\'s ruin formula', () => {
  const r = new Rng('ruin');
  for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    const seen = { yes: 0, no: 0, unsure: 0 };
    for (let i = 0; i < 20000; i++) { let s = begin('race', 3); while (!s.done) s = step(s, r.int(10000) < p * 10000); seen[s.done.result]++; }
    // Races stopped at the limit count as neither; the rest follow the formula.
    const yes = seen.yes / (seen.yes + seen.no);
    assert.ok(Math.abs(yes - chanceOfYes(p)) < 0.012, `${p} ${yes} ${chanceOfYes(p)}`);
  }
  assert.equal(Math.round(1 / chanceOfYes(0.25)), 28);
});

test('text packing', () => {
  const r = new Rng('squeeze');
  for (let i = 0; i < 200; i++) {
    const text = Array.from({ length: r.int(160) }, () => String.fromCharCode(r.range(32, 126))).join('');
    assert.equal(unsqueeze(squeeze(text, 'abc 12'), 'abc 12'), text);
    const b = Uint8Array.from({ length: r.int(90) }, () => r.int(256));
    assert.deepEqual(fromDigits(toDigits(b)), b);
    assert.deepEqual(fromBase64(toBase64(b)), b);
  }
});

test('chess rules count the same games as everyone else', () => {
  assert.equal(countGames(fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), 4), 197281);
  assert.equal(countGames(fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862);
  assert.equal(countGames(fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 4), 43238);
  assert.equal(countGames(fromFen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8'), 3), 62379);
});

test('small Python', () => {
  assert.equal(run('a = [3, 1, 2]\na.sort()\nprint(a, -7 // 2, -7 % 3, "ab" * 2)').out, '[1, 2, 3] -4 2 abab');
});
