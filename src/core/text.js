// Bytes to text and back, in the three alphabets a stamp travels in.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function toBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = bytes[i] << 16 | (bytes[i + 1] || 0) << 8 | (bytes[i + 2] || 0);
    out += B64[n >> 18] + B64[n >> 12 & 63];
    if (i + 1 < bytes.length) out += B64[n >> 6 & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

export function fromBase64(text) {
  const clean = text.trim(), out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let bits = 0, n = 0, at = 0;
  for (const ch of clean) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('That is not a stamp');
    n = (n << 6 | v) & 0xFFFFF; bits += 6;
    if (bits >= 8) { bits -= 8; out[at++] = n >> bits & 255; }
  }
  return out.slice(0, at);
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function toBase58(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits = [];
  for (const b of bytes) {
    let carry = b;
    for (let i = 0; i < digits.length; i++) { carry += digits[i] << 8; digits[i] = carry % 58; carry = carry / 58 | 0; }
    while (carry) { digits.push(carry % 58); carry = carry / 58 | 0; }
  }
  return '1'.repeat(zeros) + digits.reverse().map((d) => B58[d]).join('');
}

// Digits only: a QR code stores three digits in ten bits, which wastes almost nothing.
// Seven bytes become seventeen digits.
export function toDigits(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 7) {
    const chunk = bytes.slice(i, i + 7);
    let n = 0n;
    for (const b of chunk) n = n << 8n | BigInt(b);
    out += n.toString().padStart(Math.ceil(chunk.length * 8 * Math.LOG10E * Math.LN2), '0');
  }
  return out;
}

export function fromDigits(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 17) {
    const chunk = text.slice(i, i + 17), size = Math.floor(chunk.length * 3.3219281 / 8);
    let n = BigInt(chunk);
    const part = [];
    for (let k = 0; k < size; k++) { part.unshift(Number(n & 255n)); n >>= 8n; }
    out.push(...part);
  }
  return new Uint8Array(out);
}

export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
