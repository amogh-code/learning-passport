// Code: read a short Python program and say what it prints.
import { run } from './py.js';

const FRUIT = ['mango', 'papaya', 'banana', 'cherry', 'guava', 'lychee', 'orange', 'tomato', 'potato', 'pepper', 'carrot', 'celery'];
const NAMES = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Tara', 'Omar', 'Lena', 'Yuki', 'Zara', 'Noor'];
const list = (r, n, a, b) => Array.from({ length: n }, () => r.range(a, b));
const mixed = (r, n, a, b) => { const all = []; for (let i = a; i <= b; i++) all.push(i); return r.sample(all, n); };
const arr = (v) => '[' + v.map((x) => (typeof x === 'string' ? `"${x}"` : x)).join(', ') + ']';

const RECIPES = [
  // 1: names and numbers
  [
    (r) => `a = ${r.range(14, 59)}\nb = ${r.range(3, 9)}\nc = a // b\nd = a % b\nprint(c * 10 + d)`,
    (r) => `x = ${r.range(2, 9)}\ny = ${r.range(2, 9)}\nx, y = y, x + y\nx, y = y, x + y\nprint(x * y)`,
    (r) => `n = ${r.range(3, 9)}\nn += ${r.range(2, 8)}\nn *= ${r.range(2, 4)}\nn -= ${r.range(3, 9)}\nprint(n)`,
    (r) => `s = "${r.pick(FRUIT)}"\nprint(s[${r.range(1, 2)}] + s[-1] + s[0])`,
    (r) => `s = "${r.pick(FRUIT)}"\nn = len(s)\nprint(s[:${r.range(2, 3)}] * 2 + str(n))`,
    (r) => `a = ${r.range(3, 9)}\nb = a * ${r.range(2, 5)}\na = b - a\nb = b - a\nprint(a, b)`,
  ],
  // 2: loops and choices
  [
    (r) => { const s = r.range(1, 4), k = r.pick([2, 3, 4]); return `total = 0\nfor i in range(${s}, ${s + r.range(5, 8)}):\n    if i % ${k} == 0:\n        total += i\n    else:\n        total -= 1\nprint(total)`; },
    (r) => `out = ""\nfor ch in "${r.pick(FRUIT)}":\n    if ch not in "aeiou":\n        out = ch + out\nprint(out)`,
    (r) => `best = ${r.range(8, 12)}\nfor n in ${arr(list(r, 5, 2, 25))}:\n    if n > best:\n        best = n\n    elif n < 6:\n        best += 1\nprint(best)`,
    (r) => `count = 0\nword = "${r.pick(FRUIT)}"\nfor i in range(len(word) - 1):\n    if word[i] < word[i + 1]:\n        count += 1\nprint(count * ${r.range(11, 19)})`,
    (r) => `a = ${r.range(1, 4)}\nfor i in range(${r.range(3, 5)}):\n    a = a * 2 - i\nprint(a)`,
  ],
  // 3: while loops, lists that change
  [
    (r) => `n = ${r.range(20, 99)}\nsteps = 0\nwhile n > 1:\n    if n % 2 == 0:\n        n = n // 2\n    else:\n        n = n - 1\n    steps += 1\nprint(steps * ${r.range(11, 17)})`,
    (r) => `a, b = ${r.range(30, 90)}, ${r.range(12, 60)}\nseen = []\nwhile b:\n    seen.append(b)\n    a, b = b, a % b\nprint(a, len(seen))`,
    (r) => `xs = ${arr(list(r, 6, 1, 9))}\nxs.append(xs[0] + xs[-1])\nxs.pop(${r.range(1, 3)})\nprint(sum(xs[${r.range(1, 3)}:]))`,
    (r) => `xs = ${arr(mixed(r, 5, 2, 20))}\nfor i in range(len(xs) - 1):\n    if xs[i] > xs[i + 1]:\n        xs[i], xs[i + 1] = xs[i + 1], xs[i]\nprint(xs)`,
    (r) => `s = "${r.pick(FRUIT)}${r.pick(FRUIT)}"\nprint(s[${r.range(1, 3)}:${r.range(8, 11)}:${r.range(2, 3)}] + s[::-${r.range(4, 5)}])`,
    (r) => `total = 0\ni = ${r.range(1, 3)}\nwhile True:\n    i += ${r.range(2, 4)}\n    if i > ${r.range(14, 22)}:\n        break\n    if i % 3 == 0:\n        continue\n    total += i\nprint(total)`,
  ],
  // 4: functions, dictionaries, loops inside loops
  [
    (r) => `def f(x, y=${r.range(2, 5)}):\n    return x * y + 1\n\ndef g(x):\n    return f(x) - f(x, 1)\n\nprint(g(${r.range(4, 9)}) + f(g(${r.range(2, 4)})))`,
    (r) => `count = {}\nfor ch in "${r.pick(FRUIT)}${r.pick(FRUIT)}":\n    count[ch] = count.get(ch, 0) + 1\nprint(max(count.values()), len(count))`,
    (r) => { const w = r.sample(NAMES, 4), p = list(r, 4, 30, 90); return `marks = {${w.map((n, i) => `"${n}": ${p[i]}`).join(', ')}}\nmarks["${w[1]}"] += ${r.range(5, 30)}\nmarks.pop("${w[2]}")\nbest = ""\nfor name in marks:\n    if best == "" or marks[name] > marks[best]:\n        best = name\nprint(best, marks[best])`; },
    (r) => `total = 0\nfor i in range(1, ${r.range(4, 6)}):\n    for j in range(i, ${r.range(5, 6)}):\n        if (i + j) % ${r.range(2, 3)} == 0:\n            total += j - i\nprint(total * ${r.range(11, 19)})`,
    (r) => `grid = [${[0, 1, 2].map(() => arr(list(r, 3, 1, 9))).join(', ')}]\nt = 0\nfor i in range(3):\n    t += grid[i][i] * grid[i][2 - i]\nprint(t)`,
    (r) => `def shrink(s):\n    out = s[0]\n    for ch in s:\n        if ch != out[-1]:\n            out += ch\n    return out\n\nw = "${Array.from({ length: 5 }, () => r.pick(['a', 'b', 'c', 'd']).repeat(r.range(1, 3))).join('')}"\nprint(shrink(w), len(w))`,
  ],
  // 5: recursion, shared lists, sorting by a rule
  [
    (r) => `def f(n):\n    if n < 2:\n        return ${r.range(1, 3)}\n    return f(n - 1) + ${r.range(1, 2)} * f(n - 2)\n\nprint(f(${r.range(5, 7)}))`,
    (r) => `a = ${arr(list(r, 3, 1, 9))}\nb = a\nc = a[:]\nb.append(${r.range(1, 9)})\nc[0] = ${r.range(11, 19)}\na[1] += ${r.range(2, 9)}\nprint(sum(b) - sum(c))`,
    (r) => { const w = r.sample(FRUIT, 4); return `words = ${arr(w)}\nwords.sort(key=lambda w: (len(w), w[-1]))\nprint(words[1][0] + words[-1][:3])`; },
    (r) => `def add(x, bag=[]):\n    bag.append(x)\n    return sum(bag)\n\na = add(${r.range(2, 9)})\nb = add(${r.range(2, 9)})\nc = add(${r.range(2, 9)}, [${r.range(10, 19)}])\nprint(a, b, c)`,
    (r) => `def dig(n):\n    if n < 10:\n        return n\n    return dig(n // 10 + n % 10 * ${r.range(1, 2)})\n\nprint(dig(${r.range(200, 990)}))`,
    (r) => `xs = ${arr(list(r, 7, 1, 12))}\nys = [x * x for x in xs if x % ${r.range(2, 3)}]\nzs = [y - x for x, y in zip(xs, ys)]\nprint(len(ys), sum(zs))`,
  ],
  // 6: closures, memory, grids and stacks
  [
    (r) => `def make(step):\n    n = ${r.range(1, 6)}\n    def go(k):\n        nonlocal n\n        n = n * k - step\n        return n\n    return go\n\nf = make(${r.range(1, 3)})\ng = make(${r.range(4, 6)})\nf(2)\ng(3)\nprint(f(3) + g(2))`,
    (r) => `memo = {}\ndef ways(n):\n    if n <= 0:\n        return 1 if n == 0 else 0\n    if n not in memo:\n        memo[n] = ways(n - ${r.range(1, 2)}) + ways(n - ${r.range(3, 4)})\n    return memo[n]\n\nprint(ways(${r.range(9, 13)}), len(memo))`,
    (r) => { const ops = r.shuffle(['+', '*', '-']); return `stack = []\nfor t in "${r.range(2, 9)} ${r.range(2, 9)} ${ops[0]} ${r.range(2, 6)} ${ops[1]} ${r.range(2, 9)} ${ops[2]}".split():\n    if t in "+-*":\n        b, a = stack.pop(), stack.pop()\n        if t == "+":\n            stack.append(a + b)\n        elif t == "-":\n            stack.append(b - a)\n        else:\n            stack.append(a * b)\n    else:\n        stack.append(int(t))\nprint(stack)`; },
    (r) => { const w = r.sample(NAMES, 5); return `people = [${w.map((n) => `("${n}", ${r.range(20, 24)})`).join(', ')}]\ngroups = {}\nfor name, age in people:\n    groups.get(age, []).append(name)\n    groups[age] = groups.get(age, []) + [name[0]]\ntop = max(groups, key=lambda k: (len(groups[k]), -k))\nprint(top, "".join(groups[top]))`; },
    (r) => `row = [1]\nfor i in range(${r.range(4, 6)}):\n    row = [1] + [a + b for a, b in zip(row, row[1:])] + [1]\nprint(row[${r.range(2, 3)}], sum(row) - ${r.range(3, 9)})`,
    (r) => `def f(n, a, b):\n    if n == 0:\n        return a\n    if n % 2:\n        return f(n - 1, b, a + b)\n    return f(n - 1, a + b, a)\n\nprint(f(${r.range(5, 8)}, ${r.range(1, 4)}, ${r.range(2, 6)}))`,
  ],
];

const tidy = (text) => text.replace(/[“”"]/g, "'").replace(/[‘’]/g, "'").replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').replace(/([[({]) /g, '$1').trim();

export default {
  id: 2, key: 'code', name: 'Code', recipe: 1,
  can: ['Follows names and numbers.', 'Follows loops and choices.', 'Follows lists as they change.', 'Follows functions and dictionaries.', 'Follows recursion and shared lists.', 'Follows closures, memory and stacks.'],
  sample: '42\x1e17 3\x1enam\x1e[2, 5, 9, 14]\x1e-6\x1eTara 88\x1e105\x1eabcad 9\x1e',
  make(level, r) {
    for (;;) {
      const code = r.pick(RECIPES[level - 1])(r);
      let played;
      try { played = run(code); } catch { continue; }
      if (!played.out || played.out.length > 26 || played.steps.length > 160) continue;
      return { code, solution: played.out, seconds: [45, 70, 90, 120, 150, 180][level - 1] };
    }
  },
  grade: (c, text) => tidy(text) === tidy(c.solution),
  blunder(c, r) {
    const m = /-?\d+/.exec(c.solution);
    if (m) return c.solution.replace(m[0], String(+m[0] + r.pick([-2, -1, 1, 2, 10])));
    const s = c.solution;
    return s.length > 2 ? s.slice(1) + s[0] + (s.slice(1) + s[0] === s ? 'x' : '') : s + 'a';
  },
};
