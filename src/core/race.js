// The rule of three.
//
// Level N is meant to say: you solve at least 3 in 4 fresh challenges made by level N's recipe.
// A bluffer solves at most 1 in 4. So a right answer is three times likelier from
// someone real, and a wrong one three times likelier from a bluffer. Each right answer
// moves the marker one step up, each wrong one a step down, and every step is a factor
// of three. Three steps clear is 27 to 1, and that ends it.
//
// This is Wald's sequential test in its simplest form. The error rate is exact, by the
// gambler's ruin formula, and does not depend on how hard we think a challenge is.

export const LEAD = 3;
export const LEVELS = 6;
const MOST = { climb: 24, race: 12 };

// mode 'climb' finds your level and proves it. mode 'race' proves one level.
export function begin(mode, level) {
  return { mode, level, leads: Array(LEVELS + 1).fill(0), asked: 0, log: [], done: null };
}

// Climbing: a right answer moves you up, a level you are behind on moves you down. After
// one slip a level is tried again once you are two ahead below it. Two behind closes it.
// So a slip costs a few questions, not a level. Moving never touches a lead, so the
// 1 in 27 bound holds on every level.
const canGoUp = (s, lead) => s.level < LEVELS && lead > (s.leads[s.level + 1] < 0 ? 1 : 0) && s.leads[s.level + 1] > -2;

export function step(state, right) {
  if (state.done) throw new Error('This race is over');
  const s = { ...state, leads: state.leads.slice(), log: [...state.log, { level: state.level, right }] };
  s.asked++;
  s.leads[s.level] += right ? 1 : -1;
  const lead = s.leads[s.level], climb = s.mode === 'climb';
  if (lead >= LEAD) s.done = { result: 'yes', level: s.level, lead };
  else if (lead <= -LEAD) s.done = { result: 'no', level: s.level, lead };
  else if (climb && right && canGoUp(s, lead)) s.level++;
  else if (climb && !right && lead < 0 && s.level > 1) s.level--;
  if (!s.done && s.asked >= MOST[s.mode]) s.done = { result: 'unsure', level: s.level, lead };
  return s;
}

// The chance that someone who solves a share p of challenges ends up with a yes,
// and how many challenges it takes, both exact for a race without a limit.
export function chanceOfYes(p, lead = LEAD) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 / (1 + ((1 - p) / p) ** lead);
}

export function expectedLength(p, lead = LEAD) {
  if (Math.abs(p - 0.5) < 1e-9) return lead * lead;
  return lead * (2 * chanceOfYes(p, lead) - 1) / (2 * p - 1);
}

// The same for one level with its limit of twelve questions, worked out by adding up every path.
export function exactRace(p) {
  let at = new Map([[0, 1]]), yes = 0, asked = 0;
  for (let i = 1; i <= MOST.race; i++) {
    const next = new Map();
    for (const [lead, share] of at) for (const [to, part] of [[lead + 1, share * p], [lead - 1, share * (1 - p)]]) {
      if (to >= LEAD) yes += part;
      if (Math.abs(to) >= LEAD || i === MOST.race) asked += part * i; else next.set(to, (next.get(to) || 0) + part);
    }
    at = next;
  }
  return { yes, asked };
}

export const odds = (lead) => 3 ** lead;
