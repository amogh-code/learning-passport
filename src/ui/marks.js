// Turns the small maths markup into elements, and into plain text.
import { el } from './kit.js';

export function rich(text) {
  const out = document.createDocumentFragment();
  let i = 0, run = '';
  const flush = () => { if (run) out.append(run); run = ''; };
  const arg = () => { let depth = 1, s = ''; i++; while (depth) { const ch = text[i++]; if (ch === '{') depth++; if (ch === '}') depth--; if (depth) s += ch; } return s; };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      const kind = text[i + 1];
      flush(); i += 2;
      if (kind === 'f') out.append(el('span.frac', {}, el('span', {}, rich(arg())), el('span', {}, rich(arg()))));
      else if (kind === 'r') out.append(el('span.root', {}, '√', el('span', {}, rich(arg()))));
      else { const cells = []; while (text[i] === '{') cells.push(arg()); out.append(el('span.matrix', { style: `--n:${Math.sqrt(cells.length)}` }, cells.map((c) => el('span', {}, rich(c))))); }
    } else if ((ch === '^' || ch === '_') && text[i + 1] === '{') { flush(); i++; out.append(el(ch === '^' ? 'sup' : 'sub', {}, rich(arg()))); }
    else { run += ch; i++; }
  }
  flush();
  return out;
}

export function plain(text) {
  let t = text;
  for (let i = 0; i < 4; i++) {
    t = t.replace(/\\f\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2').replace(/\\r\{([^{}]*)\}/g, '√$1').replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '_$1');
  }
  return t.replace(/\\m((?:\{[^{}]*\})+)/g, (_, c) => { const v = c.slice(1, -1).split('}{'), n = Math.sqrt(v.length); return '[' + Array.from({ length: n }, (_, k) => v.slice(k * n, k * n + n).join(' ')).join('; ') + ']'; }).replace(/([.?])\n/g, '$1 ').replace(/\n/g, ', ');
}
