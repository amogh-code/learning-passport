// Maths, from sums to calculus. Every answer is one exact number.
// Text in these challenges uses a small markup: \f{a}{b} is a fraction, ^{n} a power,
// _{n} a lower mark, \r{n} a square root and \m{..}{..} a square matrix.

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const frac = (a, b) => { const g = (gcd(a, b) || 1) * (b < 0 ? -1 : 1); a /= g; b /= g; return b === 1 ? String(a) : `${a}/${b}`; };
const neg = (n) => String(n).replace('-', '−');
const pretty = (text) => { const [a, b] = text.split('/'); return b ? `${a[0] === '-' ? '−' : ''}\\f{${a.replace('-', '')}}{${b}}` : neg(a); };
const paren = (n) => (n < 0 ? `(${neg(n)})` : String(n));
const plus = (n) => (n < 0 ? ` − ${-n}` : ` + ${n}`);
const times = (c, body, first = false) => {
  if (!c) return '';
  const size = Math.abs(c) === 1 ? '' : Math.abs(c);
  return (first ? (c < 0 ? '−' : '') : c < 0 ? ' − ' : ' + ') + size + body;
};
const nonzero = (r, a, b) => { let n; do n = r.range(a, b); while (!n); return n; };
const card = (text, answer, steps) => ({ text, answer: String(answer), steps });

const RECIPES = [
  // 1: sums and tables
  [
    (r) => { const a = r.range(17, 78), b = r.range(14, 69), tens = b - b % 10; return card(`${a} + ${b}`, a + b, [`${a} + ${tens} = ${a + tens}`, `${a + tens} + ${b % 10} = ${a + b}`]); },
    (r) => { const b = r.range(13, 58), a = b + r.range(12, 41), up = 10 - b % 10; return card(`${a} − ${b}`, a - b, [`${b} + ${up} = ${b + up}`, `${b + up} + ${a - b - up} = ${a}`, `${up} + ${a - b - up} = ${a - b}`]); },
    (r) => { const a = r.range(3, 9), b = r.range(4, 12); return card(`${a} × ${b}`, a * b, [`${a} × ${b - 1} = ${a * (b - 1)}`, `${a * (b - 1)} + ${a} = ${a * b}`]); },
    (r) => { const a = r.range(3, 9), b = r.range(4, 12); return card(`${a * b} ÷ ${a}`, b, [`${a} × ? = ${a * b}`, `${a} × ${b} = ${a * b}`]); },
  ],
  // 2: percentages, order, parts
  [
    (r) => { const p = r.pick([5, 15, 20, 25, 30, 40, 60, 75]), n = r.range(2, 12) * 20; return card(`${p}% of ${n}`, p * n / 100, [`10% of ${n} = ${n / 10}`, `${p / 10} × ${n / 10} = ${p * n / 100}`]); },
    (r) => { const a = r.range(13, 48), b = r.range(3, 9), t = a - a % 10; return card(`${a} × ${b}`, a * b, [`${t} × ${b} = ${t * b}`, `${a % 10} × ${b} = ${a % 10 * b}`, `${t * b} + ${a % 10 * b} = ${a * b}`]); },
    (r) => { const a = r.range(3, 20), b = r.range(3, 9), c = r.range(3, 9), d = r.range(2, 15); return card(`${a} + ${b} × ${c} − ${d}`, a + b * c - d, [`${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${a + b * c}`, `${a + b * c} − ${d} = ${neg(a + b * c - d)}`]); },
    (r) => { const q = r.pick([3, 4, 5, 6, 8]), p = r.range(2, q - 1), n = r.range(3, 12); return card(`\\f{${p}}{${q}} of ${q * n}`, p * n, [`${q * n} ÷ ${q} = ${n}`, `${n} × ${p} = ${p * n}`]); },
    (r) => { const a = r.range(6, 9), x = r.range(12, 19); return card(`? × ${a} = ${a * x}`, x, [`10 × ${a} = ${a * 10}`, `${a * x} − ${a * 10} = ${a * (x - 10)}`, `${x - 10} × ${a} = ${a * (x - 10)}`, `10 + ${x - 10} = ${x}`]); },
  ],
  // 3: one unknown, fractions, powers
  [
    (r) => { const x = nonzero(r, -6, 9), c = r.range(1, 5), a = c + r.range(2, 6), b = nonzero(r, -12, 15), d = (a - c) * x + b; return card(`${a}x${plus(b)} = ${times(c, 'x', true)}${plus(d)}\nx = ?`, x, [`${a - c}x${plus(b)} = ${neg(d)}`, `${a - c}x = ${neg(d - b)}`, `x = ${neg(x)}`]); },
    (r) => { const q = r.pick([3, 4, 5, 6]), s = r.pick([2, 3, 4, 7, 8].filter((n) => n !== q)), p = r.range(1, q - 1), t = r.range(1, s - 1), sum = p * s + t * q; return card(`\\f{${p}}{${q}} + \\f{${t}}{${s}}`, frac(sum, q * s), [`\\f{${p * s}}{${q * s}} + \\f{${t * q}}{${q * s}}`, `\\f{${sum}}{${q * s}}`, pretty(frac(sum, q * s))]); },
    (r) => { const b = r.pick([2, 3, 5, 7]), m = r.range(4, 9), n = r.range(2, 6), k = r.range(1, 4); return card(`\\f{${b}^{${m}} × ${b}^{${n}}}{${b}^{${k}}} = ${b}^{?}`, m + n - k, [`${b}^{${m}} × ${b}^{${n}} = ${b}^{${m + n}}`, `${b}^{${m + n}} ÷ ${b}^{${k}} = ${b}^{${m + n - k}}`]); },
    (r) => { const mean = r.range(8, 15), a = mean + r.range(-5, 5), b = mean + r.range(-5, 5), c = mean + r.range(-4, 4), x = 4 * mean - a - b - c; return card(`${a}, ${b}, ${c}, ?\naverage ${mean}`, x, [`4 × ${mean} = ${4 * mean}`, `${a} + ${b} + ${c} = ${a + b + c}`, `${4 * mean} − ${a + b + c} = ${neg(x)}`]); },
    (r) => { const a = r.range(3, 9), b = r.range(2, 7), c = b + r.range(3, 9); return card(`−${a} × (${b} − ${c})`, a * (c - b), [`${b} − ${c} = −${c - b}`, `−${a} × −${c - b} = ${a * (c - b)}`]); },
  ],
  // 4: quadratics, pairs of equations, chance
  [
    (r) => { const p = nonzero(r, -7, 8); let q; do q = nonzero(r, -7, 8); while (q === p || q === -p); const hi = Math.max(p, q), lo = Math.min(p, q); return card(`x^{2}${times(-(p + q), 'x')}${plus(p * q)} = 0\nlarger x = ?`, hi, [`(x${plus(-hi)})(x${plus(-lo)}) = 0`, `x = ${neg(hi)} or ${neg(lo)}`]); },
    (r) => { const x = nonzero(r, -5, 8), y = nonzero(r, -5, 8), a = r.range(2, 5), b = r.range(1, 4), c = r.range(1, 3); return card(`${a + c}x${times(b, 'y')} = ${neg((a + c) * x + b * y)}\n${times(c, 'x', true)}${times(b, 'y')} = ${neg(c * x + b * y)}\nx = ?`, x, [`first − second: ${a}x = ${neg(a * x)}`, `x = ${neg(x)}`]); },
    (r) => { const [a, b, c] = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]]), k = r.range(1, c < 14 ? 3 : 2), A = a * k, B = b * k, C = c * k; return r.chance(1, 2) ? { ...card('? = ', B, [`${C}^{2} − ${A}^{2} = ${B * B}`, `\\r{${B * B}} = ${B}`]), triangle: [A, '?', C] } : { ...card('? = ', C, [`${A}^{2} + ${B}^{2} = ${C * C}`, `\\r{${C * C}} = ${C}`]), triangle: [A, B, '?'] }; },
    (r) => { const s = r.pick([4, 5, 6, 8, 9, 10]), ways = 6 - Math.abs(s - 7); return card(`Two dice.\nChance of ${s} in total?`, frac(ways, 36), [`${ways} ways out of 36`, `\\f{${ways}}{36} = ${pretty(frac(ways, 36))}`]); },
    (r) => { const a = r.range(2, 9), d = r.range(2, 7), n = r.range(8, 14), last = a + (n - 1) * d; return card(`${a} + ${a + d} + ${a + 2 * d} + … + ${last}`, n * (a + last) / 2, [`${n} numbers, average \\f{${a + last}}{2}`, `${n} × \\f{${a + last}}{2} = ${n * (a + last) / 2}`]); },
    (r) => { const a = r.range(2, 5), b = nonzero(r, -6, 6), c = r.range(2, 4), d = nonzero(r, -5, 5), x = r.range(2, 5), g = c * x + d; return card(`f(x) = ${a}x${plus(b)}\ng(x) = ${c}x${plus(d)}\nf(g(${x})) = ?`, a * g + b, [`g(${x}) = ${neg(g)}`, `f(${neg(g)}) = ${neg(a * g)}${plus(b)} = ${neg(a * g + b)}`]); },
  ],
  // 5: logs, series, counting, trigonometry
  [
    (r) => { const b = r.pick([2, 3, 5]), m = r.range(2, b === 2 ? 6 : 4), n = r.range(1, 3), k = r.range(2, 3); return card(`${k} log_{${b}} ${b ** m} − log_{${b}} ${b ** n}`, k * m - n, [`log_{${b}} ${b ** m} = ${m}`, `log_{${b}} ${b ** n} = ${n}`, `${k} × ${m} − ${n} = ${k * m - n}`]); },
    (r) => { const q = r.range(2, 6), p = r.range(1, q - 1), g = gcd(p, q), a = r.range(2, 12), P = p / g, Q = q / g, sum = frac(a * Q, Q - P); return card(`${a} + ${pretty(frac(a * P, Q))} + ${pretty(frac(a * P * P, Q * Q))} + …\nfor ever`, sum, [`each term is \\f{${P}}{${Q}} of the last`, `${a} ÷ (1 − \\f{${P}}{${Q}}) = ${a} ÷ \\f{${Q - P}}{${Q}}`, pretty(sum)]); },
    (r) => { const n = r.range(7, 11), k = r.range(3, 4); let top = 1, under = 1; for (let i = 0; i < k; i++) { top *= n - i; under *= i + 1; } return card(`Pick ${k} people from ${n}.\nHow many ways?`, top / under, [`\\f{${Array.from({ length: k }, (_, i) => n - i).join(' × ')}}{${Array.from({ length: k }, (_, i) => k - i).join(' × ')}}`, `\\f{${top}}{${under}} = ${top / under}`]); },
    (r) => { const b = r.pick([2, 3, 7, 8, 12, 13, 17, 18]), e = r.range(21, 99), ends = [b % 10]; while (ends.length < 4) ends.push(ends[ends.length - 1] * b % 10); const at = (e - 1) % 4; return card(`Last digit of ${b}^{${e}}`, ends[at], [`powers of ${b} end in ${ends.join(', ')}, then repeat`, `${e} = 4 × ${(e - at - 1) / 4} + ${at + 1}`, `so it ends like ${b}^{${at + 1}}: ${ends[at]}`]); },
    (r) => { const a = r.range(2, 9) * 2, b = r.range(1, 7) * 2, c = r.range(1, 9), f = r.pick(['sin 30°', 'cos 60°']), g = r.pick([['cos 180°', -1], ['tan 45°', 1], ['sin 90°', 1], ['cos 0°', 1]]), v = a / 2 + b * g[1] - c; return card(`${a} ${f} + ${b} ${g[0]} − ${c}`, v, [`${f} = \\f{1}{2}`, `${g[0]} = ${neg(g[1])}`, `${a / 2}${plus(b * g[1])} − ${c} = ${neg(v)}`]); },
    (r) => { const b = r.pick([2, 3]), x = r.range(2, 8), m = r.range(2, 3), c = r.range(1, 5), k = (m - 1) * x - c; return card(`${b}^{${m}x − ${c}} = ${b}^{x${k ? plus(k) : ''}}\nx = ?`, x, [`${m}x − ${c} = x${k ? plus(k) : ''}`, `${times(m - 1, 'x', true)} = ${k + c}`, `x = ${x}`]); },
  ],
  // 6: calculus and matrices
  [
    (r) => { const a = nonzero(r, -3, 4), b = nonzero(r, -5, 6), c = nonzero(r, -7, 9), x = r.pick([-2, -1, 2, 3]), v = 3 * a * x * x + 2 * b * x + c; return card(`f(x) = ${times(a, 'x^{3}', true)}${times(b, 'x^{2}')}${times(c, 'x')}\nf′(${neg(x)}) = ?`, v, [`f′(x) = ${times(3 * a, 'x^{2}', true)}${times(2 * b, 'x')}${plus(c)}`, `${neg(3 * a * x * x)}${plus(2 * b * x)}${plus(c)} = ${neg(v)}`]); },
    (r) => { const a = r.range(1, 4), b = nonzero(r, -4, 5), lo = r.range(-1, 1), hi = lo + r.range(1, 3), F = (x) => a * x ** 3 + b * x * x; return card(`∫_{${neg(lo)}}^{${neg(hi)}} (${times(3 * a, 'x^{2}', true)}${times(2 * b, 'x')}) dx`, F(hi) - F(lo), [`F(x) = ${times(a, 'x^{3}', true)}${times(b, 'x^{2}')}`, `F(${neg(hi)}) = ${neg(F(hi))}`, `F(${neg(lo)}) = ${neg(F(lo))}`, `${neg(F(hi))} − ${paren(F(lo))} = ${neg(F(hi) - F(lo))}`]); },
    (r) => { const p = nonzero(r, -4, 7); let q; do q = nonzero(r, -4, 7); while (q === p); const t = nonzero(r, -3, 3), a = p + t, d = q - t, bc = a * d - p * q, b = bc ? r.pick([1, 2, 3, 5, 7].filter((n) => bc % n === 0)) : 1; return card(`\\m{${neg(a)}}{${neg(b)}}{${neg(bc / b)}}{${neg(d)}}\nlarger eigenvalue = ?`, Math.max(p, q), [`trace ${neg(p + q)}, determinant ${neg(p * q)}`, `λ^{2}${times(-(p + q), 'λ')}${plus(p * q)} = 0`, `λ = ${neg(p)} or ${neg(q)}`]); },
    (r) => { const a = r.range(2, 9), b = r.range(2, 9); return card(`lim_{x → 0} \\f{sin ${a}x}{${b}x}`, frac(a, b), [`near 0, sin ${a}x is almost ${a}x`, `\\f{${a}x}{${b}x} = ${pretty(frac(a, b))}`]); },
    (r) => { const [a, d, e, f, g, h, i] = Array.from({ length: 7 }, () => r.range(-3, 4)), b = nonzero(r, -3, 4), one = a * (e * i - f * h), two = b * (d * i - f * g); return card(`\\m{${[a, b, 0, d, e, f, g, h, i].map(neg).join('}{')}}\ndeterminant = ?`, one - two, [`${neg(a)} × (${neg(e * i)} − ${paren(f * h)}) = ${neg(one)}`, `${neg(b)} × (${neg(d * i)} − ${paren(f * g)}) = ${neg(two)}`, `${neg(one)} − ${paren(two)} = ${neg(one - two)}`]); },
    (r) => { const a = r.range(2, 5), b = nonzero(r, -4, 5), n = r.range(3, 5), v = n * a * b ** (n - 1); return card(`f(x) = (${a}x${plus(b)})^{${n}}\nf′(0) = ?`, v, [`f′(x) = ${n * a}(${a}x${plus(b)})^{${n - 1}}`, `${n * a} × ${paren(b)}^{${n - 1}} = ${neg(v)}`]); },
  ],
];

function number(text) {
  const m = /^(-?)(\d+)(?:\.(\d+)|\/(\d+))?$/.exec(text.replace(/−/g, '-').replace(/[\s,]/g, ''));
  if (!m) return null;
  const s = m[1] ? -1n : 1n;
  if (m[3]) return [s * BigInt(m[2] + m[3]), 10n ** BigInt(m[3].length)];
  if (m[4]) return BigInt(m[4]) ? [s * BigInt(m[2]), BigInt(m[4])] : null;
  return [s * BigInt(m[2]), 1n];
}

export default {
  id: 1, key: 'maths', name: 'Maths', recipe: 1,
  can: ['Adds, subtracts and knows the tables.', 'Handles percentages and mixed sums.', 'Solves for x and adds fractions.', 'Solves quadratics and pairs of equations.', 'Uses logs, endless series and counting.', 'Does calculus and matrices by hand.'],
  sample: '12\x1e7\x1e-3\x1e48\x1e3/4\x1e105\x1e-18\x1e5/6\x1e240\x1e9\x1e',
  make(level, r) {
    const c = r.pick(RECIPES[level - 1])(r);
    return { ...c, seconds: [25, 40, 75, 120, 150, 180][level - 1], solution: c.answer };
  },
  grade(c, text) {
    const a = number(text), b = number(c.solution);
    return !!a && a[0] * b[1] === b[0] * a[1];
  },
  blunder(c, r) {
    const [p, q] = c.solution.split('/');
    return q ? `${+p + r.range(1, q - 1)}/${q}` : String(+p + r.pick([-10, -2, -1, 1, 2, 10]));
  },
};
