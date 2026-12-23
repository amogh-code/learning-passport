// Everything this device remembers. Nothing here is ever sent anywhere.
import { fromBase64, toBase64 } from '../core/text.js';
import { fromCode, toCode, inspect, trackOf } from '../core/stamp.js';
import { publicKey } from '../vendor/noble.js';

const PLACE = 'learning-passport';
const random = (n) => crypto.getRandomValues(new Uint8Array(n));

let data;
try { data = JSON.parse(localStorage.getItem(PLACE)); } catch { data = null; }
if (!data?.secret) data = { secret: toBase64(random(32)), name: '', stamps: [], tries: {}, claims: [] };
const save = () => { try { localStorage.setItem(PLACE, JSON.stringify(data)); } catch { /* private window: the passport lasts until the tab closes */ } };
save();

export const secret = fromBase64(data.secret);
export const me = publicKey(secret);
export const nonce = () => random(10);
export const isMe = (key) => key.every((b, i) => b === me[i]);

export const name = () => data.name;
export function setName(n) { data.name = n.trim().slice(0, 40); save(); }

export const sound = () => !!data.sound;
export function setSound(on) { data.sound = on; save(); }
export const opened = () => !!data.opened;
export function open() { data.opened = true; save(); }

export const triesOf = (id) => data.tries[id] || 0;
export function countTry(id) { data.tries[id] = triesOf(id) + 1; save(); return data.tries[id]; }

export const claimed = (id) => data.claims.includes(id);
export function claim(id) { if (!claimed(id)) { data.claims.push(id); save(); } }

// The best stamp per territory. A witnessed one beats a higher one that nobody saw.
const cache = new Map();
export function best(id) {
  let top = null;
  for (const code of data.stamps) {
    if (!cache.has(code)) { try { const s = fromCode(code); cache.set(code, { s, r: inspect(s) }); } catch { cache.set(code, null); } }
    const it = cache.get(code);
    if (!it?.r.good || it.s.track !== id) continue;
    const worth = (it.r.witnessed ? 10 : 0) + it.r.level;
    if (!top || worth >= top.worth) top = { ...it, worth };
  }
  return top;
}
export function keep(s) {
  const code = toCode(s);
  if (!data.stamps.includes(code)) { data.stamps.push(code); save(); }
}
export { trackOf };
