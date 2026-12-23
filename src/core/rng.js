// Every challenge is made from a seed, so the same seed must give the same
// challenge on every machine, for ever. Integers only: no Math.random, no floats
// that could round differently somewhere else.
import { sha256 } from '../vendor/noble.js';

const encoder = new TextEncoder();
export const utf8 = (text) => encoder.encode(text);

export function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export const hash = (...parts) => sha256(concat(...parts.map((p) => (typeof p === 'string' ? utf8(p) : p))));

export const u32 = (n) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n]);

export class Rng {
  constructor(seed) {
    const s = typeof seed === 'string' ? hash(seed) : seed;
    const word = (i) => (s[i] << 24 | s[i + 1] << 16 | s[i + 2] << 8 | s[i + 3]) >>> 0;
    this.a = word(0); this.b = word(4); this.c = word(8); this.d = word(12);
    for (let i = 0; i < 12; i++) this.u32();
  }

  // sfc32, a small well-tested generator.
  u32() {
    const t = (this.a + this.b >>> 0) + this.d >>> 0;
    this.d = this.d + 1 >>> 0;
    this.a = this.b ^ this.b >>> 9;
    this.b = this.c + (this.c << 3) >>> 0;
    this.c = (this.c << 21 | this.c >>> 11) >>> 0;
    this.c = this.c + t >>> 0;
    return t;
  }

  // A fair whole number from 0 to n - 1.
  int(n) {
    const limit = 4294967296 - 4294967296 % n;
    let x;
    do x = this.u32(); while (x >= limit);
    return x % n;
  }

  range(low, high) { return low + this.int(high - low + 1); }
  chance(top, bottom) { return this.int(bottom) < top; }
  pick(list) { return list[this.int(list.length)]; }

  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  sample(list, n) { return this.shuffle(list).slice(0, n); }
}
