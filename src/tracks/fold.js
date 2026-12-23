// Fold: a sheet is folded a few times and punched. Where are the holes when it opens?
//
// The sheet is a grid of cells. A fold turns some cells over a line, on top of others.
// Punching a cell goes through every layer lying there.

const KEY = 'abcdefghijkl';
const nameOf = (x, y) => KEY[x] + (y + 1);

// How a fold moves a cell, and which side of the line gets turned over.
const FOLDS = {
  right: (at) => ({ moves: (x) => x < at, to: (x, y) => [2 * at - 1 - x, y] }),   // left flap goes right
  left: (at) => ({ moves: (x) => x >= at, to: (x, y) => [2 * at - 1 - x, y] }),
  down: (at) => ({ moves: (x, y) => y < at, to: (x, y) => [x, 2 * at - 1 - y] }),
  up: (at) => ({ moves: (x, y) => y >= at, to: (x, y) => [x, 2 * at - 1 - y] }),
  // Corner to corner, over the line x + y = at (rising) or x - y = at (falling).
  cornerDown: (at) => ({ moves: (x, y) => x + y < at, to: (x, y) => [at - y, at - x] }),
  cornerUp: (at) => ({ moves: (x, y) => x + y > at, to: (x, y) => [at - y, at - x] }),
};

// Every original cell keeps track of where it now lies.
export function foldAll(size, folds) {
  const cells = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push({ home: [x, y], at: [x, y], turned: 0, layer: 0 });
  const stages = [cells.map((c) => ({ ...c }))];
  for (const [kind, at] of folds) {
    const f = FOLDS[kind](at), top = Math.max(...cells.map((c) => c.layer));
    for (const c of cells) if (f.moves(...c.at)) { c.at = f.to(...c.at); c.turned ^= 1; c.layer = 2 * top + 1 - c.layer; }
    stages.push(cells.map((c) => ({ ...c })));
  }
  return stages;
}

const box = (cells) => ({
  x0: Math.min(...cells.map((c) => c.at[0])), x1: Math.max(...cells.map((c) => c.at[0])) + 1,
  y0: Math.min(...cells.map((c) => c.at[1])), y1: Math.max(...cells.map((c) => c.at[1])) + 1,
});

const PLAN = [
  { size: 4, halves: 1, parts: 0, corners: 0, holes: 1, seconds: 40 },
  { size: 4, halves: 2, parts: 0, corners: 0, holes: 1, seconds: 50 },
  { size: 4, halves: 2, parts: 0, corners: 0, holes: 2, seconds: 70 },
  { size: 6, halves: 1, parts: 1, corners: 0, holes: 2, seconds: 90 },
  { size: 6, halves: 1, parts: 1, corners: 1, holes: 2, seconds: 110 },
  { size: 8, halves: 2, parts: 1, corners: 1, holes: 2, seconds: 150 },
];

function tryOne(plan, r) {
  const kinds = r.shuffle([...Array(plan.halves).fill('half'), ...Array(plan.parts).fill('part'), ...Array(plan.corners).fill('corner')]);
  const folds = [];
  for (const kind of kinds) {
    const cells = foldAll(plan.size, folds).pop(), b = box(cells), w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (kind === 'corner') {
      const n = Math.min(w, h);
      folds.push(r.chance(1, 2) ? ['cornerDown', b.x0 + b.y0 + r.range(1, n - 1)] : ['cornerUp', b.x1 + b.y1 - 2 - r.range(1, n - 1)]);
      continue;
    }
    const wide = w > 1 && (h < 2 || r.chance(1, 2)), len = wide ? w : h, from = wide ? b.x0 : b.y0, first = r.chance(1, 2);
    if (len < 2) return null;
    let flap = len / 2;
    if (kind === 'part') { if (len < 3) return null; flap = r.range(1, Math.ceil(len / 2) - 1); }
    if (flap % 1) return null;
    folds.push([wide ? (first ? 'right' : 'left') : (first ? 'down' : 'up'), first ? from + flap : from + len - flap]);
  }
  const cells = foldAll(plan.size, folds).pop(), under = new Map();
  for (const c of cells) {
    const k = nameOf(...c.at);
    if (c.at[0] < 0 || c.at[1] < 0 || c.at[0] >= plan.size || c.at[1] >= plan.size) return null;
    under.set(k, [...(under.get(k) || []), c]);
  }
  // A hole on a slanted crease would only cut half a cell, so those spots are left out.
  const crease = (x, y) => folds.some(([kind, at], i) => kind.startsWith('corner') && foldAll(plan.size, folds.slice(0, i + 1)).pop()
    .some((c, k) => c.at[0] + c.at[1] === at && cells[k].at[0] === x && cells[k].at[1] === y));
  const spots = [...under].filter(([, list]) => !crease(...list[0].at));
  const deep = spots.filter(([, list]) => list.length > 1);
  if (deep.length < plan.holes) return null;
  const punched = r.sample(deep, plan.holes);
  const holes = punched.flatMap(([, list]) => list.map((c) => c.home));
  if (holes.length > plan.size * plan.size / 2) return null;
  return { size: plan.size, folds, punched: punched.map(([, list]) => list[0].at), solution: tidy(holes.map((h) => nameOf(...h))) };
}

const tidy = (names) => [...new Set(names)].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0) || a.slice(1) - b.slice(1)).join(' ');

export default {
  id: 4, key: 'fold', name: 'Fold', recipe: 1,
  can: ['Unfolds one fold in the head.', 'Unfolds two folds.', 'Follows two holes through two folds.', 'Handles folds that stop short.', 'Handles slanted folds.', 'Unfolds four mixed folds.'],
  sample: 'a1 d1\x1eb2 c2 b3 c3\x1ea1 a4 d1 d4 b2 c3\x1ee2 f5\x1e',
  make(level, r) {
    const plan = PLAN[level - 1];
    let c;
    do c = tryOne(plan, r); while (!c);
    return { ...c, seconds: plan.seconds };
  },
  grade: (c, text) => tidy(text.trim().split(/\s+/)) === c.solution,
  blunder(c, r) {
    const cells = c.solution.split(' ');
    cells[r.int(cells.length)] = nameOf(r.int(c.size), r.int(c.size));
    const out = tidy(cells);
    return out === c.solution ? tidy(cells.slice(1)) || 'a1' : out;
  },
};
