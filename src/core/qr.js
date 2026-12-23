// QR codes, from the standard (ISO/IEC 18004). Text goes in as bytes, digits go in
// as digits, and the smallest square that fits is chosen.

// Per version: total codewords, then error-correction codewords per block and block count for L and M.
const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085, 1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706];
const ECC = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
};
const BLOCKS = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
};
const LEVEL_BITS = { L: 1, M: 0 };

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 285 : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function remainder(data, degree) {
  let gen = [1];
  for (let i = 0; i < degree; i++) {
    const next = Array(gen.length + 1).fill(0);
    gen.forEach((g, k) => { next[k] ^= g; next[k + 1] ^= mul(g, EXP[i]); });
    gen = next;
  }
  const out = new Uint8Array(degree);
  for (const b of data) {
    const f = b ^ out[0];
    out.copyWithin(0, 1); out[degree - 1] = 0;
    for (let i = 0; i < degree; i++) out[i] ^= mul(gen[i + 1], f);
  }
  return out;
}

function alignment(version) {
  if (version === 1) return [];
  const n = Math.floor(version / 7) + 2, size = version * 4 + 17;
  const gap = version === 32 ? 26 : Math.ceil((size - 13) / (n * 2 - 2)) * 2;
  const out = [6];
  for (let at = size - 7; out.length < n; at -= gap) out.splice(1, 0, at);
  return out;
}

function encode(text, digits, version, level) {
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >>> i & 1); };
  const bytes = new TextEncoder().encode(text);
  if (bytes.length) { put(4, 4); put(bytes.length, version < 10 ? 8 : 16); for (const b of bytes) put(b, 8); }
  if (digits.length) {
    put(1, 4); put(digits.length, version < 10 ? 10 : version < 27 ? 12 : 14);
    for (let i = 0; i < digits.length; i += 3) { const d = digits.slice(i, i + 3); put(+d, d.length * 3 + 1); }
  }
  const room = (TOTAL[version] - ECC[level][version] * BLOCKS[level][version]) * 8;
  if (bits.length > room) return null;
  put(0, Math.min(4, room - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xEC; bits.length < room; pad ^= 0xEC ^ 0x11) put(pad, 8);
  const out = new Uint8Array(bits.length / 8);
  bits.forEach((b, i) => { out[i >> 3] |= b << (7 - (i & 7)); });
  return out;
}

export function qr(text, digits = '', level = 'M') {
  let version = 1, data = null;
  for (; version <= 40; version++) { data = encode(text, digits, version, level); if (data) break; }
  if (!data) throw new Error('Too much for one QR code');

  // Split into blocks, add error correction, weave them together.
  const count = BLOCKS[level][version], ecc = ECC[level][version], total = TOTAL[version];
  const short = count - total % count, size0 = Math.floor(total / count), blocks = [];
  for (let i = 0, at = 0; i < count; i++) {
    const part = data.slice(at, at += size0 - ecc + (i < short ? 0 : 1));
    blocks.push({ part, fix: remainder(part, ecc) });
  }
  const words = [];
  for (let i = 0; i <= size0 - ecc; i++) for (const b of blocks) if (i < b.part.length) words.push(b.part[i]);
  for (let i = 0; i < ecc; i++) for (const b of blocks) words.push(b.fix[i]);

  const size = version * 4 + 17;
  const dark = Array.from({ length: size }, () => new Uint8Array(size)), fixed = Array.from({ length: size }, () => new Uint8Array(size));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < size && y < size) { dark[y][x] = v ? 1 : 0; fixed[y][x] = 1; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  }
  const spots = alignment(version), last = spots.length - 1;
  spots.forEach((cy, i) => spots.forEach((cx, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  const format = (mask) => {
    const v = LEVEL_BITS[level] << 3 | mask;
    let r = v;
    for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537;
    const b = (v << 10 | r) ^ 0x5412, bit = (i) => b >>> i & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
  };
  format(0);
  if (version >= 7) {
    let r = version;
    for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25;
    const b = version << 12 | r;
    for (let i = 0; i < 18; i++) { const x = size - 11 + i % 3, y = Math.floor(i / 3); set(x, y, b >>> i & 1); set(y, x, b >>> i & 1); }
  }
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? size - 1 - v : v;
      if (!fixed[y][x] && i < words.length * 8) { dark[y][x] = words[i >> 3] >>> (7 - (i & 7)) & 1; i++; }
    }
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) dark[y][x] ^= 1; };
  let best = 0, least = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const p = penalty(dark, size); if (p < least) { least = p; best = m; } flip(m); }
  flip(best); format(best);
  return dark;
}

function penalty(d, size) {
  let score = 0, black = 0;
  const line = (get) => {
    let run = 1, bits = '';
    for (let i = 0; i < size; i++) {
      bits += get(i);
      if (i && get(i) === get(i - 1)) run++; else run = 1;
      if (run === 5) score += 3; else if (run > 5) score++;
    }
    for (const p of ['10111010000', '00001011101']) for (let at = bits.indexOf(p); at >= 0; at = bits.indexOf(p, at + 1)) score += 40;
  };
  for (let y = 0; y < size; y++) { line((x) => d[y][x]); line((x) => d[x][y]); for (let x = 0; x < size; x++) black += d[y][x]; }
  for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (d[y][x] === d[y][x - 1] && d[y][x] === d[y - 1][x] && d[y][x] === d[y - 1][x - 1]) score += 3;
  return score + Math.floor(Math.abs(black * 20 / size / size - 10)) * 10;
}
