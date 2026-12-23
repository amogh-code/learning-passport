// Small helpers: elements, springs, sound.

export const $ = (selector, root = document) => root.querySelector(selector);

export function el(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.'), n = document.createElement(name || 'div');
  if (classes.length) n.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.style.cssText = v;
    else if (typeof v !== 'string' && k in n) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return n;
}

export function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids.flat().filter(Boolean));
  return n;
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const tuck = (on) => window.Amogh?.tuck?.(on);

// The shared spring, with a plain jump when signature.js could not be loaded.
export function spring(o) {
  if (window.Amogh?.spring) return window.Amogh.spring(o);
  o.onUpdate(o.to ?? 1); o.onDone?.();
  return { to(v) { o.onUpdate(v); }, stop() {} };
}

// Lands something heavy: big and high, then flat on the page with a bounce.
export function slam(node, from = 1.7) {
  thud();
  if (calm()) return;
  spring({ from, to: 1, stiffness: 520, damping: 24, onUpdate: (v) => { node.style.scale = v; }, onDone: () => { node.style.scale = ''; } });
}

// ---------- sound ----------

// Effects stay silent until someone turns sound on. Tunes in the Ear territory only play when asked.
export const effects = { on: false };
let audio = null;
export function speaker() {
  const Kind = window.AudioContext || window.webkitAudioContext;
  if (!Kind) return null;
  audio ||= new Kind();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

export function thud() {
  const a = effects.on && speaker();
  if (!a) return;
  const t = a.currentTime, o = a.createOscillator(), g = a.createGain(), n = a.createBufferSource(), ng = a.createGain(), f = a.createBiquadFilter();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  const b = a.createBuffer(1, a.sampleRate * 0.05, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  n.buffer = b; f.type = 'lowpass'; f.frequency.value = 1400; ng.gain.value = 0.3;
  o.connect(g).connect(a.destination); n.connect(f).connect(ng).connect(a.destination);
  o.start(t); o.stop(t + 0.22); n.start(t);
}

// A struck string, near enough: three partials that fade at different speeds.
export function note(midi, at = 0, length = 0.6, loud = 0.22) {
  const a = speaker();
  if (!a) return;
  const t = a.currentTime + at, f = 440 * 2 ** ((midi - 69) / 12), out = a.createGain();
  out.gain.value = loud; out.connect(a.destination);
  [[1, 1, 1], [2, 0.42, 0.6], [3, 0.16, 0.4], [4.01, 0.07, 0.25]].forEach(([ratio, level, hold]) => {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + length * (0.6 + hold));
    o.connect(g).connect(out); o.start(t); o.stop(t + length * 1.7);
  });
}

export const blip = (right) => effects.on && (right ? [note(76, 0, 0.18, 0.1), note(83, 0.08, 0.3, 0.1)] : note(52, 0, 0.3, 0.12));
