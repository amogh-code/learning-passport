// Packs the answers small enough for a QR code.
//
// A tiny model reads a sample of typical answers first, then guesses each bit of the
// real ones from the last 0 to 4 letters. Good guesses cost almost nothing to write
// down. All sums are whole numbers, so every machine unpacks the same text.

const BITS = 16, SIZE = 1 << BITS, ORDERS = 5;

const SQUASH = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348,
  3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
function squash(d) {
  if (d > 2047) return 4095;
  if (d < -2047) return 0;
  const w = d & 127, i = (d >> 7) + 16;
  return (SQUASH[i] * (128 - w) + SQUASH[i + 1] * w + 64) >> 7;
}
const STRETCH = new Int16Array(4096);
for (let x = -2047, p = 0; x <= 2047; x++) { const v = squash(x); for (; p <= v; p++) STRETCH[p] = x; }
STRETCH[4095] = 2047;

class Model {
  constructor() {
    this.tables = Array.from({ length: ORDERS }, () => new Uint16Array(SIZE).fill(2048 << 4));
    this.counts = Array.from({ length: ORDERS }, () => new Uint8Array(SIZE));
    this.weights = Array.from({ length: 256 }, () => new Int32Array(ORDERS).fill(18000));
    this.past = [0, 0, 0, 0];
    this.partial = 1;
    this.at = new Int32Array(ORDERS);
    this.input = new Int32Array(ORDERS);
    this.guess();
  }

  guess() {
    let h = 0, dot = 0;
    const w = this.weights[this.partial];
    for (let n = 0; n < ORDERS; n++) {
      if (n) h = Math.imul(h + this.past[n - 1] + 1, 0x2F0B4C47) ^ n;
      const i = (Math.imul(h ^ Math.imul(this.partial, 0x9E3779B1), 0x5BD1E995) >>> (32 - BITS));
      this.at[n] = i;
      // A context seen often is worth more than one never seen.
      const sure = Math.min(4, this.counts[n][i]);
      this.input[n] = (STRETCH[this.tables[n][i] >> 4] * (sure + 1)) >> 2;
      dot += Math.imul(this.input[n], w[n]) >> 8;
    }
    this.p = Math.max(1, Math.min(4095, squash(dot >> 8)));
  }

  learn(bit) {
    const error = Math.imul((bit << 12) - this.p, 10), w = this.weights[this.partial];
    for (let n = 0; n < ORDERS; n++) {
      w[n] += (Math.imul(this.input[n], error) + 0x2000) >> 14;
      const i = this.at[n], t = this.tables[n], c = this.counts[n];
      const goal = bit ? 65535 : 0;
      t[i] += Math.trunc((goal - t[i]) / (c[i] + 1.5 | 0 || 1) / (c[i] < 1 ? 2 : 1));
      if (c[i] < 12) c[i]++;
    }
    this.partial = this.partial << 1 | bit;
    if (this.partial > 255) {
      this.past = [this.partial & 255, this.past[0], this.past[1], this.past[2]];
      this.partial = 1;
    }
    this.guess();
  }

  read(bytes) { for (const b of bytes) for (let i = 7; i >= 0; i--) this.learn(b >> i & 1); }
}

const enc = new TextEncoder(), dec = new TextDecoder();

export function squeeze(text, sample = '') {
  const data = enc.encode(text), model = new Model(), out = [];
  model.read(enc.encode(sample));
  let low = 0, high = 0xFFFFFFFF;
  const put = (bit) => {
    const mid = (low + Math.floor((high - low) / 4096) * model.p + Math.floor((high - low) % 4096 * model.p / 4096)) >>> 0;
    if (bit) high = mid; else low = mid + 1 >>> 0;
    model.learn(bit);
    while (((low ^ high) & 0xFF000000) === 0) { out.push(high >>> 24); low = low << 8 >>> 0; high = (high << 8 | 255) >>> 0; }
  };
  const length = data.length < 128 ? [data.length] : [128 | data.length >> 8, data.length & 255];
  for (const b of data) for (let i = 7; i >= 0; i--) put(b >> i & 1);
  out.push(low + 0x800000 >>> 24 > low >>> 24 ? (low >>> 24) + 1 : high >>> 24);
  return new Uint8Array([...length, ...out]);
}

export function unsqueeze(bytes, sample = '') {
  let at = 0, length = bytes[at++];
  if (length > 127) length = (length & 127) << 8 | bytes[at++];
  const model = new Model(), out = new Uint8Array(length);
  model.read(enc.encode(sample));
  let low = 0, high = 0xFFFFFFFF, x = 0;
  for (let i = 0; i < 4; i++) x = (x << 8 | (at < bytes.length ? bytes[at] : 0)) >>> 0, at++;
  for (let n = 0; n < length; n++) {
    let c = 0;
    for (let i = 0; i < 8; i++) {
      const mid = (low + Math.floor((high - low) / 4096) * model.p + Math.floor((high - low) % 4096 * model.p / 4096)) >>> 0;
      const bit = x <= mid ? 1 : 0;
      if (bit) high = mid; else low = mid + 1 >>> 0;
      model.learn(bit);
      c = c << 1 | bit;
      while (((low ^ high) & 0xFF000000) === 0) {
        low = low << 8 >>> 0; high = (high << 8 | 255) >>> 0;
        x = (x << 8 | (at < bytes.length ? bytes[at] : 0)) >>> 0; at++;
      }
    }
    out[n] = c;
  }
  return dec.decode(out);
}
