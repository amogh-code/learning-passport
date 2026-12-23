// Map: find countries, find the one in between, then walk across the world.
import { NAMES, TOUCH_A, TOUCH_B } from './map-data.js';

const graph = (text) => new Map(text.split(' ').map((line) => { const codes = line.match(/.{3}/g); return [codes[0], new Set(codes.slice(1))]; }));
const A = graph(TOUCH_A), B = graph(TOUCH_B);
const touches = (g, a, b) => !!g.get(a)?.has(b);

const LISTS = [
  'IND CHN USA BRA AUS RUS CAN ARG ZAF EGY JPN GBR FRA ITA MEX SAU',
  'DEU ESP TUR IRN PAK IDN NOR SWE FIN POL UKR THA NZL MDG GRL PER CHL COL VEN KAZ MNG DZA LBY NGA KEN',
  'BOL PRY URY ECU GUY MAR TUN SDN ETH SOM TZA MOZ ZWE BWA NAM AGO COD CMR IRQ SYR YEM OMN AFG NPL BGD MMR VNM KHM PHL MYS PNG ROU GRC PRT IRL ISL CUB',
  'SUR GTM HND NIC CRI PAN BLZ MRT MLI NER TCD CAF COG GAB GHA CIV BFA BEN SEN GIN ZMB MWI UGA ERI SDS UZB TKM KGZ TJK LAO PRK BGR HUN SRB HRV BLR LTU LVA EST AZE GEO ARM JOR ALB SVK CZE AUT',
].map((s) => s.split(' ').filter((c) => NAMES[c]));
const KNOWN = [...LISTS[0], ...LISTS[1], ...LISTS[2]];

function distance(g, from, to) {
  const seen = new Map([[from, 0]]), queue = [from];
  for (const c of queue) {
    if (c === to) return seen.get(c);
    for (const n of g.get(c) || []) if (!seen.has(n)) { seen.set(n, seen.get(c) + 1); queue.push(n); }
  }
  return -1;
}
function shortest(g, from, to) {
  const back = new Map([[to, null]]), queue = [to];
  for (const c of queue) for (const n of g.get(c) || []) if (!back.has(n)) { back.set(n, c); queue.push(n); }
  const out = [];
  for (let c = from; c; c = back.get(c)) out.push(c);
  return out;
}
const between = (g, x, y) => [...(g.get(x) || [])].filter((c) => c !== y && touches(g, c, y)).sort();

export default {
  id: 6, key: 'map', name: 'Map', recipe: 1,
  can: ['Finds the giants.', 'Finds the well known.', 'Finds most of the world.', 'Finds almost anywhere.', 'Finds the country in between.', 'Walks between far countries by the shortest way.'],
  sample: 'IND\x1eBRA\x1eNER\x1eFRA DEU POL UKR RUS\x1ePRT ESP FRA ITA\x1eTCD\x1eKAZ CHN\x1eEGY SDN ETH KEN\x1e',
  make(level, r) {
    if (level <= 4) {
      const code = r.pick(LISTS[level - 1]);
      return { kind: 'find', find: code, names: [NAMES[code]], solution: code, seconds: [25, 25, 30, 35][level - 1] };
    }
    for (;;) {
      const x = r.pick(level === 5 ? [...KNOWN, ...LISTS[3]] : KNOWN), y = r.pick(KNOWN);
      if (x === y || !A.has(x) || !A.has(y) || !B.has(x) || !B.has(y)) continue;
      if (level === 5) {
        const a = between(A, x, y), b = between(B, x, y);
        if (a.length !== 1 || a.join() !== b.join() || !NAMES[a[0]] || touches(A, x, y) !== touches(B, x, y)) continue;
        return { kind: 'between', names: [NAMES[x], NAMES[y]], ends: [x, y], solution: a[0], seconds: 60 };
      }
      const d = distance(A, x, y);
      if (d < 4 || d > 7 || d !== distance(B, x, y)) continue;
      return { kind: 'walk', names: [NAMES[x], NAMES[y]], ends: [x, y], steps: d, solution: shortest(B, x, y).join(' '), seconds: 120 };
    }
  },
  grade(c, text) {
    const said = text.trim().split(/\s+/);
    if (c.kind !== 'walk') return said.length === 1 && said[0] === c.solution;
    return said[0] === c.ends[0] && said[said.length - 1] === c.ends[1] && said.length === c.steps + 1
      && said.every((s, i) => !i || touches(A, said[i - 1], s) || touches(B, said[i - 1], s));
  },
  blunder(c, r) {
    const said = c.solution.split(' ');
    let n;
    do n = r.pick(KNOWN); while (said.includes(n) || (c.kind === 'walk' && touches(A, said[0], n)));
    said[said.length > 1 ? 1 : 0] = n;
    return said.join(' ');
  },
};
