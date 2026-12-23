// A small Python. It runs the programs in the Code territory one line at a time and
// writes down what every name held after every line, so a wrong answer can be shown
// rather than explained. Whole numbers, text, lists, tuples, dicts, functions, loops.
// Tested against the real Python on thousands of programs (scripts/check-python.mjs).

// ---------- reading ----------

const WORDS = new Set(['def', 'return', 'if', 'elif', 'else', 'while', 'for', 'in', 'not', 'and', 'or', 'break', 'continue', 'pass', 'lambda', 'nonlocal', 'True', 'False', 'None', 'is']);
const TOKEN = /\s*(?:(\d+)|([A-Za-z_]\w*)|(f?"[^"]*"|f?'[^']*')|(\*\*=|\/\/=|\*\*|\/\/|==|!=|<=|>=|\+=|-=|\*=|%=|[-+*%<>=()[\]{},.:]))/y;

function tokens(text) {
  const out = [];
  TOKEN.lastIndex = 0;
  const end = text.trimEnd().length;
  while (TOKEN.lastIndex < end) {
    const m = TOKEN.exec(text);
    if (!m) throw new Error('Cannot read: ' + text);
    if (m[1]) out.push({ t: 'num', v: +m[1] });
    else if (m[2]) out.push({ t: WORDS.has(m[2]) ? m[2] : 'name', v: m[2] });
    else if (m[3]) out.push({ t: m[3][0] === 'f' ? 'fstr' : 'str', v: m[3].slice(m[3][0] === 'f' ? 2 : 1, -1) });
    else out.push({ t: m[4], v: m[4] });
  }
  out.push({ t: 'end' });
  return out;
}

class Reader {
  constructor(text) { this.list = tokens(text); this.i = 0; }
  get t() { return this.list[this.i].t; }
  next() { return this.list[this.i++]; }
  take(t) { if (this.t !== t) throw new Error(`Expected ${t}, found ${this.t}`); return this.next(); }
  maybe(t) { return this.t === t ? this.next() : null; }

  // a, b, c
  many(end) {
    const first = this.expr();
    if (this.t !== ',') return first;
    const items = [first];
    while (this.maybe(',')) { if (this.t === end || this.t === 'end' || this.t === '=') break; items.push(this.expr()); }
    return { k: 'tuple', items };
  }

  expr() {
    if (this.maybe('lambda')) {
      const names = [];
      while (this.t === 'name') { names.push(this.next().v); this.maybe(','); }
      this.take(':');
      return { k: 'lambda', names, body: this.expr() };
    }
    const yes = this.or();
    if (this.t !== 'if') return yes;
    this.next();
    const test = this.or();
    this.take('else');
    return { k: 'ifelse', test, yes, no: this.expr() };
  }

  or() { let a = this.and(); while (this.maybe('or')) a = { k: 'or', a, b: this.and() }; return a; }
  and() { let a = this.not(); while (this.maybe('and')) a = { k: 'and', a, b: this.not() }; return a; }
  not() { return this.maybe('not') ? { k: 'not', a: this.not() } : this.compare(); }

  compare() {
    const first = this.sum(), rest = [];
    for (;;) {
      let op = null;
      if (['==', '!=', '<', '>', '<=', '>=', 'in'].includes(this.t)) op = this.next().t;
      else if (this.t === 'is') { this.next(); op = this.maybe('not') ? 'is not' : 'is'; }
      else if (this.t === 'not' && this.list[this.i + 1].t === 'in') { this.i += 2; op = 'not in'; }
      else break;
      rest.push([op, this.sum()]);
    }
    return rest.length ? { k: 'compare', first, rest } : first;
  }

  sum() { let a = this.product(); while (this.t === '+' || this.t === '-') a = { k: 'op', op: this.next().t, a, b: this.product() }; return a; }
  product() { let a = this.unary(); while (['*', '//', '%'].includes(this.t)) a = { k: 'op', op: this.next().t, a, b: this.unary() }; return a; }
  unary() { return this.maybe('-') ? { k: 'neg', a: this.unary() } : this.power(); }
  power() { const a = this.after(); return this.maybe('**') ? { k: 'op', op: '**', a, b: this.unary() } : a; }

  after() {
    let a = this.atom();
    for (;;) {
      if (this.maybe('(')) {
        const args = [], named = {};
        while (this.t !== ')') {
          if (this.t === 'name' && this.list[this.i + 1].t === '=') { const n = this.next().v; this.next(); named[n] = this.expr(); } else {
            let e = this.expr();
            if (this.t === 'for') e = { ...this.loop(e), k: 'comp', kind: 'list' };
            args.push(e);
          }
          this.maybe(',');
        }
        this.next();
        a = { k: 'call', f: a, args, named };
      } else if (this.maybe('[')) {
        const part = () => ([':', ']'].includes(this.t) ? null : this.expr()), x = part();
        if (this.maybe(':')) { const y = part(), z = this.maybe(':') ? part() : null; a = { k: 'slice', a, x, y, z }; } else a = { k: 'index', a, i: this.t === ',' ? this.rest(x) : x };
        this.take(']');
      } else if (this.maybe('.')) a = { k: 'dot', a, name: this.take('name').v };
      else return a;
    }
  }

  rest(first) { const items = [first]; while (this.maybe(',')) items.push(this.expr()); return { k: 'tuple', items }; }

  loop(item, value) {
    this.take('for');
    const names = [this.take('name').v];
    while (this.maybe(',')) names.push(this.take('name').v);
    this.take('in');
    const over = this.or();
    return { item, value, names, over, test: this.maybe('if') ? this.or() : null };
  }

  atom() {
    const t = this.next();
    switch (t.t) {
      case 'num': return { k: 'const', v: t.v };
      case 'str': return { k: 'const', v: t.v };
      case 'fstr': return { k: 'fstr', parts: t.v.split(/(\{[^}]*\})/).filter(Boolean).map((p) => (p[0] === '{' ? new Reader(p.slice(1, -1)).expr() : { k: 'const', v: p })) };
      case 'True': return { k: 'const', v: true };
      case 'False': return { k: 'const', v: false };
      case 'None': return { k: 'const', v: null };
      case 'name': return { k: 'name', v: t.v };
      case '(': {
        if (this.maybe(')')) return { k: 'tuple', items: [] };
        let e = this.many(')');
        if (this.t === 'for') e = { ...this.loop(e), k: 'comp', kind: 'list' };
        this.take(')');
        return e;
      }
      case '[': {
        if (this.maybe(']')) return { k: 'list', items: [] };
        const first = this.expr();
        if (this.t === 'for') { const c = this.loop(first); this.take(']'); return { ...c, k: 'comp', kind: 'list' }; }
        const items = [first];
        while (this.maybe(',')) if (this.t !== ']') items.push(this.expr());
        this.take(']');
        return { k: 'list', items };
      }
      case '{': {
        const pairs = [];
        while (this.t !== '}') {
          const key = this.expr();
          this.take(':');
          const value = this.expr();
          if (this.t === 'for') { const c = this.loop(key, value); this.take('}'); return { ...c, k: 'comp', kind: 'dict' }; }
          pairs.push([key, value]);
          this.maybe(',');
        }
        this.next();
        return { k: 'dict', pairs };
      }
      default: throw new Error('Did not expect ' + (t.v || t.t));
    }
  }
}

function read(source) {
  const lines = source.split('\n').map((text, i) => ({ text, n: i + 1, in: text.length - text.trimStart().length })).filter((l) => l.text.trim());
  let i = 0;
  const block = (depth) => {
    const out = [];
    while (i < lines.length && lines[i].in === depth) out.push(statement(depth));
    return out;
  };
  const inside = (r, depth) => {
    r.take(':');
    if (r.t !== 'end') return [simple(r, lines[i - 1].n)];
    return block(lines[i].in > depth ? lines[i].in : -1);
  };
  const simple = (r, line) => {
    if (r.maybe('return')) return { s: 'return', line, value: r.t === 'end' ? { k: 'const', v: null } : r.many() };
    for (const w of ['break', 'continue', 'pass']) if (r.maybe(w)) return { s: w, line };
    if (r.maybe('nonlocal')) return { s: 'nonlocal', line, name: r.take('name').v };
    const left = r.many('=');
    if (r.maybe('=')) {
      const targets = [left];
      let value = r.many('=');
      while (r.maybe('=')) { targets.push(value); value = r.many('='); }
      return { s: 'set', line, targets, value };
    }
    for (const op of ['+=', '-=', '*=', '//=', '%=', '**=']) if (r.maybe(op)) return { s: 'change', line, target: left, op: op.slice(0, -1), value: r.many() };
    return { s: 'expr', line, value: left };
  };
  const statement = (depth) => {
    const l = lines[i++], r = new Reader(l.text);
    if (r.maybe('def')) {
      const name = r.take('name').v, names = [], defaults = {};
      r.take('(');
      while (r.t !== ')') { const p = r.take('name').v; names.push(p); if (r.maybe('=')) defaults[p] = r.expr(); r.maybe(','); }
      r.next();
      return { s: 'def', line: l.n, name, names, defaults, body: inside(r, depth) };
    }
    if (r.maybe('while')) { const test = r.expr(); return { s: 'while', line: l.n, test, body: inside(r, depth) }; }
    if (r.maybe('for')) {
      const names = [r.take('name').v];
      while (r.maybe(',')) names.push(r.take('name').v);
      r.take('in');
      const over = r.many();
      return { s: 'for', line: l.n, names, over, body: inside(r, depth) };
    }
    if (r.maybe('if')) {
      const arms = [];
      const test = r.expr();
      arms.push({ line: l.n, test, body: inside(r, depth) });
      for (;;) {
        const n = lines[i];
        if (!n || n.in !== depth) break;
        const q = new Reader(n.text);
        if (q.maybe('elif')) { i++; const t = q.expr(); arms.push({ line: n.n, test: t, body: inside(q, depth) }); } else if (q.maybe('else')) { i++; arms.push({ line: n.n, test: null, body: inside(q, depth) }); break; } else break;
      }
      return { s: 'if', line: l.n, arms };
    }
    return simple(r, l.n);
  };
  return block(0);
}

// ---------- running ----------

class List { constructor(v) { this.v = v; } }
class Tuple { constructor(v) { this.v = v; } }
class Dict { constructor() { this.m = new Map(); } }
class Func { constructor(names, defaults, body, scope, name) { Object.assign(this, { names, defaults, body, scope, name }); } }

const keyOf = (v) => (v instanceof Tuple ? 't(' + v.v.map(keyOf).join() + ')' : typeof v === 'boolean' ? 'number' + +v : typeof v + v);
const isTrue = (v) => (v instanceof List || v instanceof Tuple ? v.v.length > 0 : v instanceof Dict ? v.m.size > 0 : !!v);
const num = (v) => { if (typeof v !== 'number' && typeof v !== 'boolean') throw new Error('Not a number'); return +v; };

export function repr(v) {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return `'${v}'`;
  if (v instanceof List) return '[' + v.v.map(repr).join(', ') + ']';
  if (v instanceof Tuple) return v.v.length === 1 ? `(${repr(v.v[0])},)` : '(' + v.v.map(repr).join(', ') + ')';
  if (v instanceof Dict) return '{' + [...v.m.values()].map(([k, x]) => `${repr(k)}: ${repr(x)}`).join(', ') + '}';
  return v.name || 'function';
}
const str = (v) => (typeof v === 'string' ? v : repr(v));

function same(a, b) {
  if (a instanceof List || a instanceof Tuple) return a.constructor === b?.constructor && a.v.length === b.v.length && a.v.every((x, i) => same(x, b.v[i]));
  if (typeof a === 'boolean') a = +a;
  if (typeof b === 'boolean') b = +b;
  return a === b;
}
function less(a, b) {
  if (a instanceof List || a instanceof Tuple) {
    for (let i = 0; i < Math.min(a.v.length, b.v.length); i++) if (!same(a.v[i], b.v[i])) return less(a.v[i], b.v[i]);
    return a.v.length < b.v.length;
  }
  if (typeof a === 'string' || typeof b === 'string') { if (typeof a !== typeof b) throw new Error('Cannot compare'); return a < b; }
  return num(a) < num(b);
}
const each = (v) => {
  if (typeof v === 'string') return [...v];
  if (v instanceof Dict) return [...v.m.values()].map((p) => p[0]);
  if (v instanceof List || v instanceof Tuple) return v.v;
  throw new Error('Cannot loop over that');
};
const sorted = (list, key, reverse) => {
  const rows = list.map((v, i) => ({ v, i, k: key(v) }));
  rows.sort((a, b) => { const l = less(a.k, b.k), g = less(b.k, a.k); return l === g ? a.i - b.i : (l ? -1 : 1) * (reverse ? -1 : 1); });
  return rows.map((x) => x.v);
};

const RETURN = Symbol('return'), BREAK = Symbol('break'), CONTINUE = Symbol('continue');

export function run(source, limit = 4000) {
  const steps = [];
  let out = '', budget = limit, depth = 0;
  const top = { names: new Map(), up: null, title: '' };

  const find = (scope, name) => { for (let s = scope; s; s = s.up) if (s.names.has(name)) return s; return null; };
  const note = (line, scope) => {
    if (--budget < 0) throw new Error('Too many steps');
    steps.push({ line, depth, title: scope.title, out, names: [...scope.names].filter(([, v]) => !(v instanceof Func)).map(([n, v]) => [n, repr(v)]) });
  };

  const op = (o, a, b) => {
    if (o === '+') {
      if (typeof a === 'string' && typeof b === 'string') return a + b;
      if (a instanceof List && b instanceof List) return new List([...a.v, ...b.v]);
      if (a instanceof Tuple && b instanceof Tuple) return new Tuple([...a.v, ...b.v]);
      return num(a) + num(b);
    }
    if (o === '*') {
      if (typeof b === 'string' || b instanceof List) [a, b] = [b, a];
      if (typeof a === 'string') return a.repeat(Math.max(0, num(b)));
      if (a instanceof List) return new List(Array.from({ length: Math.max(0, num(b)) }, () => a.v).flat());
      return num(a) * num(b);
    }
    const x = num(a), y = num(b);
    if (o === '-') return x - y;
    if (o === '**') { if (y < 0) throw new Error('No fractions here'); return x ** y; }
    if (!y) throw new Error('Division by zero');
    return o === '//' ? Math.floor(x / y) : x - y * Math.floor(x / y);
  };

  const call = (f, args, named = {}) => {
    if (typeof f === 'function') return f(args, named);
    if (!(f instanceof Func)) throw new Error('Cannot call that');
    const scope = { names: new Map(), up: f.scope, title: f.name };
    f.names.forEach((n, i) => {
      const v = i < args.length ? args[i] : n in named ? named[n] : f.defaults[n];
      if (v === undefined) throw new Error('Missing ' + n);
      scope.names.set(n, v);
    });
    if (!Array.isArray(f.body)) return value(f.body, scope);
    if (++depth > 60) throw new Error('Too deep');
    const r = block(f.body, scope);
    depth--;
    return r && r[0] === RETURN ? r[1] : null;
  };

  const place = (seq, i) => { const n = i < 0 ? i + seq.length : i; if (n < 0 || n >= seq.length) throw new Error('Out of range'); return n; };
  const slice = (v, x, y, z) => {
    const seq = typeof v === 'string' ? [...v] : v.v, n = seq.length, s = z ?? 1, picked = [];
    const clip = (i, low, high) => Math.max(low, Math.min(high, i < 0 ? i + n : i));
    if (s > 0) for (let i = x === null ? 0 : clip(x, 0, n), e = y === null ? n : clip(y, 0, n); i < e; i += s) picked.push(seq[i]);
    else for (let i = x === null ? n - 1 : clip(x, -1, n - 1), e = y === null ? -1 : clip(y, -1, n - 1); i > e; i += s) picked.push(seq[i]);
    return typeof v === 'string' ? picked.join('') : new v.constructor(picked);
  };

  const METHODS = {
    append: (o, [v]) => { o.v.push(v); return null; },
    pop: (o, [i, other]) => { if (o instanceof Dict) { const k = keyOf(i); if (!o.m.has(k)) { if (other === undefined) throw new Error('No such key'); return other; } const v = o.m.get(k)[1]; o.m.delete(k); return v; } return o.v.splice(place(o.v, i ?? -1), 1)[0]; },
    insert: (o, [i, v]) => { o.v.splice(i < 0 ? Math.max(0, i + o.v.length) : i, 0, v); return null; },
    extend: (o, [v]) => { o.v.push(...each(v)); return null; },
    remove: (o, [v]) => { const i = o.v.findIndex((x) => same(x, v)); if (i < 0) throw new Error('Not in list'); o.v.splice(i, 1); return null; },
    reverse: (o) => { o.v.reverse(); return null; },
    sort: (o, _, n) => { o.v = sorted(o.v, n.key ? (v) => call(n.key, [v]) : (v) => v, isTrue(n.reverse ?? false)); return null; },
    count: (o, [v]) => (typeof o === 'string' ? o.split(v).length - 1 : o.v.filter((x) => same(x, v)).length),
    index: (o, [v]) => { const i = typeof o === 'string' ? o.indexOf(v) : o.v.findIndex((x) => same(x, v)); if (i < 0) throw new Error('Not found'); return i; },
    get: (o, [k, d = null]) => (o.m.has(keyOf(k)) ? o.m.get(keyOf(k))[1] : d),
    items: (o) => new List([...o.m.values()].map((p) => new Tuple(p.slice()))),
    keys: (o) => new List([...o.m.values()].map((p) => p[0])),
    values: (o) => new List([...o.m.values()].map((p) => p[1])),
    upper: (o) => o.toUpperCase(),
    lower: (o) => o.toLowerCase(),
    strip: (o) => o.trim(),
    replace: (o, [a, b]) => o.split(a).join(b),
    split: (o, [s]) => new List(s === undefined ? o.trim().split(/\s+/).filter(Boolean) : o.split(s)),
    join: (o, [v]) => each(v).join(o),
    startswith: (o, [s]) => o.startsWith(s),
    endswith: (o, [s]) => o.endsWith(s),
    find: (o, [s]) => o.indexOf(s),
  };

  const best = (sign) => (args, n) => {
    const list = args.length > 1 ? args : each(args[0]), key = n.key ? (v) => call(n.key, [v]) : (v) => v;
    if (!list.length) throw new Error('Nothing there');
    return list.reduce((a, b) => ((sign > 0 ? less(key(a), key(b)) : less(key(b), key(a))) ? b : a));
  };
  const BUILT = {
    print: (args) => { out += args.map(str).join(' ') + '\n'; return null; },
    len: ([v]) => (v instanceof Dict ? v.m.size : each(v).length),
    range: ([a, b, c = 1]) => { if (b === undefined) [a, b] = [0, a]; const v = []; for (let i = num(a); c > 0 ? i < b : i > b; i += c) v.push(i); return new List(v); },
    sum: ([v]) => each(v).reduce((a, b) => a + num(b), 0),
    min: best(-1), max: best(1),
    abs: ([v]) => Math.abs(num(v)),
    str: ([v]) => str(v),
    int: ([v]) => { const n = typeof v === 'string' ? Number(v) : num(v); if (!Number.isInteger(n)) throw new Error('Not a whole number'); return n; },
    list: ([v]) => new List(v === undefined ? [] : [...each(v)]),
    tuple: ([v]) => new Tuple([...each(v)]),
    dict: () => new Dict(),
    sorted: ([v], n) => new List(sorted(each(v), n.key ? (x) => call(n.key, [x]) : (x) => x, isTrue(n.reverse ?? false))),
    reversed: ([v]) => new List([...each(v)].reverse()),
    enumerate: ([v, s = 0]) => new List(each(v).map((x, i) => new Tuple([i + s, x]))),
    zip: (args) => { const l = args.map(each); return new List(Array.from({ length: Math.min(...l.map((x) => x.length)) }, (_, i) => new Tuple(l.map((x) => x[i])))); },
    any: ([v]) => each(v).some(isTrue),
    all: ([v]) => each(v).every(isTrue),
  };

  const COMPARE = {
    '==': same, '!=': (a, b) => !same(a, b), '<': less, '>': (a, b) => less(b, a), '<=': (a, b) => !less(b, a), '>=': (a, b) => !less(a, b),
    in: (a, b) => (typeof b === 'string' ? b.includes(a) : b instanceof Dict ? b.m.has(keyOf(a)) : each(b).some((x) => same(a, x))),
    'not in': (a, b) => !COMPARE.in(a, b), is: (a, b) => a === b, 'is not': (a, b) => a !== b,
  };

  function value(e, scope) {
    switch (e.k) {
      case 'const': return e.v;
      case 'name': { const s = find(scope, e.v); if (s) return s.names.get(e.v); if (BUILT[e.v]) return BUILT[e.v]; throw new Error(e.v + ' is not defined'); }
      case 'list': return new List(e.items.map((x) => value(x, scope)));
      case 'tuple': return new Tuple(e.items.map((x) => value(x, scope)));
      case 'dict': { const d = new Dict(); for (const [k, v] of e.pairs) { const key = value(k, scope); d.m.set(keyOf(key), [key, value(v, scope)]); } return d; }
      case 'fstr': return e.parts.map((p) => str(value(p, scope))).join('');
      case 'op': return op(e.op, value(e.a, scope), value(e.b, scope));
      case 'neg': return -num(value(e.a, scope));
      case 'not': return !isTrue(value(e.a, scope));
      case 'and': { const a = value(e.a, scope); return isTrue(a) ? value(e.b, scope) : a; }
      case 'or': { const a = value(e.a, scope); return isTrue(a) ? a : value(e.b, scope); }
      case 'ifelse': return value(isTrue(value(e.test, scope)) ? e.yes : e.no, scope);
      case 'compare': { let a = value(e.first, scope); for (const [o, x] of e.rest) { const b = value(x, scope); if (!COMPARE[o](a, b)) return false; a = b; } return true; }
      case 'lambda': return new Func(e.names, {}, e.body, scope, 'lambda');
      case 'index': { const a = value(e.a, scope), i = value(e.i, scope); if (a instanceof Dict) { if (!a.m.has(keyOf(i))) throw new Error('No key ' + repr(i)); return a.m.get(keyOf(i))[1]; } const seq = typeof a === 'string' ? a : a.v; return seq[place(seq, num(i))]; }
      case 'slice': return slice(value(e.a, scope), ...[e.x, e.y, e.z].map((x) => (x ? value(x, scope) : null)));
      case 'comp': {
        const inner = { names: new Map(), up: scope, title: scope.title }, list = [], d = new Dict();
        for (const v of each(value(e.over, scope))) {
          bind(e.names, v, inner);
          if (e.test && !isTrue(value(e.test, inner))) continue;
          const item = value(e.item, inner);
          if (e.kind === 'dict') d.m.set(keyOf(item), [item, value(e.value, inner)]); else list.push(item);
        }
        return e.kind === 'dict' ? d : new List(list);
      }
      case 'call': {
        const named = {};
        for (const n in e.named) named[n] = value(e.named[n], scope);
        if (e.f.k === 'dot') {
          const o = value(e.f.a, scope), m = METHODS[e.f.name];
          if (!m) throw new Error('No method ' + e.f.name);
          return m(o, e.args.map((x) => value(x, scope)), named);
        }
        return call(value(e.f, scope), e.args.map((x) => value(x, scope)), named);
      }
      default: throw new Error('Cannot work out ' + e.k);
    }
  }

  const bind = (names, v, scope) => { if (names.length === 1) scope.names.set(names[0], v); else each(v).forEach((x, i) => scope.names.set(names[i], x)); };

  function assign(t, v, scope) {
    if (t.k === 'name') { const s = scope.outer?.has(t.v) ? find(scope.up, t.v) : scope; s.names.set(t.v, v); } else if (t.k === 'tuple') { const list = each(v); if (list.length !== t.items.length) throw new Error('Wrong number of values'); t.items.forEach((x, i) => assign(x, list[i], scope)); } else if (t.k === 'index') {
      const o = value(t.a, scope), i = value(t.i, scope);
      if (o instanceof Dict) { const k = keyOf(i); o.m.set(k, [o.m.has(k) ? o.m.get(k)[0] : i, v]); } else o.v[place(o.v, num(i))] = v;
    } else throw new Error('Cannot set that');
  }

  function block(body, scope) { for (const s of body) { const r = one(s, scope); if (r) return r; } return null; }

  function one(s, scope) {
    switch (s.s) {
      case 'expr': value(s.value, scope); note(s.line, scope); return null;
      case 'set': { const v = value(s.value, scope); for (const t of s.targets) assign(t, v, scope); note(s.line, scope); return null; }
      case 'change': {
        const old = value(s.target, scope), by = value(s.value, scope);
        if (s.op === '+' && old instanceof List) old.v.push(...each(by)); else assign(s.target, op(s.op, old, by), scope);
        note(s.line, scope);
        return null;
      }
      case 'def': { const d = {}; for (const n in s.defaults) d[n] = value(s.defaults[n], scope); scope.names.set(s.name, new Func(s.names, d, s.body, scope, s.name)); note(s.line, scope); return null; }
      case 'nonlocal': (scope.outer ||= new Set()).add(s.name); return null;
      case 'return': { const v = value(s.value, scope); note(s.line, scope); return [RETURN, v]; }
      case 'break': note(s.line, scope); return [BREAK];
      case 'continue': note(s.line, scope); return [CONTINUE];
      case 'pass': return null;
      case 'if':
        for (const arm of s.arms) {
          const yes = !arm.test || isTrue(value(arm.test, scope));
          if (arm.test) note(arm.line, scope);
          if (yes) return block(arm.body, scope);
        }
        return null;
      case 'while':
        for (;;) {
          const go = isTrue(value(s.test, scope));
          note(s.line, scope);
          if (!go) return null;
          const r = block(s.body, scope);
          if (r) { if (r[0] === BREAK) return null; if (r[0] === RETURN) return r; }
        }
      case 'for':
        for (const v of [...each(value(s.over, scope))]) {
          bind(s.names, v, scope);
          note(s.line, scope);
          const r = block(s.body, scope);
          if (r) { if (r[0] === BREAK) return null; if (r[0] === RETURN) return r; }
        }
        return null;
      default: throw new Error('Cannot run ' + s.s);
    }
  }

  block(read(source), top);
  return { out: out.trimEnd(), steps };
}
