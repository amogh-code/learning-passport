// Thousands of made-up people take the real test. Does the rule catch the ones who bluff?
// Run: npm run simulate
import { Rng } from '../src/core/rng.js';
import { begin, step, chanceOfYes, expectedLength } from '../src/core/race.js';

const PEOPLE = +process.argv[2] || 100000, r = new Rng('simulate 1');
const percent = (n, of = PEOPLE) => (100 * n / of).toFixed(1) + '%';
function sit(mode, start, skill) { let s = begin(mode, start); while (!s.done) s = step(s, r.u32() / 2 ** 32 < skill(s.level)); return s; }

console.log(`One level, ${PEOPLE} people for each row\nsolves   stamped   exact (no limit)   questions`);
for (const p of [0.05, 0.1, 0.15, 0.25, 0.4, 0.5, 0.6, 0.75, 0.85, 0.9, 0.95]) {
  let yes = 0, asked = 0;
  for (let i = 0; i < PEOPLE; i++) { const s = sit('race', 3, () => p); yes += s.done.result === 'yes'; asked += s.asked; }
  console.log(`${(p * 100).toFixed(0).padStart(4)}%  ${percent(yes).padStart(8)}  ${(100 * chanceOfYes(p)).toFixed(1).padStart(8)}%  ${(asked / PEOPLE).toFixed(1).padStart(14)}   (${expectedLength(p).toFixed(1)})`);
}

// Finding a level: skill falls off as levels get harder, steeply or gently.
console.log('\nFinding a level: true level is the highest one they solve at least 3 in 4 of');
for (const [name, slope] of [['steep', 2.2], ['gentle', 1.1]]) {
  let exact = 0, near = 0, over = 0, bluffed = 0, none = 0, asked = 0;
  for (let i = 0; i < PEOPLE; i++) {
    const theta = r.range(50, 700) / 100, skill = (l) => 0.97 / (1 + Math.exp(-slope * (theta - l)));
    let real = 0; for (let l = 1; l <= 6; l++) if (skill(l) >= 0.75) real = l;
    const s = sit('climb', 1, skill), got = s.done.result === 'yes' ? s.done.level : 0;
    asked += s.asked; exact += got === real; near += Math.abs(got - real) <= 1; over += got > real; none += got === 0; if (got && skill(got) <= 0.25) bluffed++;
  }
  console.log(`${name}: same level ${percent(exact)}, within one ${percent(near)}, too high ${percent(over)}, a level they solve 1 in 4 of or less ${percent(bluffed)}, no stamp ${percent(none)}, ${(asked / PEOPLE).toFixed(1)} questions`);
}
