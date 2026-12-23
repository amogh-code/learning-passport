// Ear: hear a tune, play it back. The first note is given.
// Notes are piano key numbers, 60 is middle C.

const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];   // white keys
const PLAN = [
  { notes: 3, keys: [0, 7], leap: 2, sharps: 0, beat: 560, seconds: 40 },
  { notes: 4, keys: [0, 7], leap: 3, sharps: 0, beat: 520, seconds: 50 },
  { notes: 5, keys: [0, 7], leap: 4, sharps: 0, beat: 480, seconds: 60 },
  { notes: 6, keys: [0, 9], leap: 5, sharps: 0, beat: 440, seconds: 75 },
  { notes: 7, keys: [0, 9], leap: 5, sharps: 2, beat: 410, seconds: 90 },
  { notes: 9, keys: [0, 9], leap: 7, sharps: 3, beat: 380, seconds: 120 },
];

export default {
  id: 5, key: 'ear', name: 'Ear', recipe: 1,
  can: ['Plays back three notes.', 'Plays back four notes.', 'Plays back five notes.', 'Plays back six notes with jumps.', 'Plays back seven notes, black keys too.', 'Plays back nine notes, black keys too.'],
  sample: '60 62 64\x1e67 65 64 62\x1e72 71 69 67 64\x1e60 64 67 72 70 66\x1e',
  make(level, r) {
    const p = PLAN[level - 1], [low, high] = p.keys;
    let at = r.range(low + 1, high - 1);
    const steps = [at];
    while (steps.length < p.notes) {
      let next;
      do next = at + r.range(1, p.leap) * (r.chance(1, 2) ? 1 : -1); while (next < low || next > high);
      steps.push(at = next);
    }
    const tune = steps.map((s) => 60 + SCALE[s]);
    // Raise a few notes to the black key above, never the first and never E or B.
    const open = tune.map((n, i) => i).filter((i) => i && ![4, 11].includes(tune[i] % 12));
    for (const i of r.sample(open, p.sharps)) tune[i]++;
    return { tune, top: 60 + SCALE[high], beat: p.beat, seconds: p.seconds, solution: tune.join(' ') };
  },
  grade: (c, text) => text.trim() === c.solution,
  blunder(c, r) {
    const t = c.tune.slice(), i = r.range(1, t.length - 1);
    t[i] += t[i] > 60 ? -1 : 1;
    return t.join(' ');
  },
};
