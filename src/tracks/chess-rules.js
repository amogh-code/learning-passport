// The rules of chess: legal moves, check and mate. Squares are 0 (a8) to 63 (h1).

export const square = (name) => (name.charCodeAt(0) - 97) + (8 - name[1]) * 8;
export const nameOf = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const isWhite = (p) => p >= 'A' && p <= 'Z';

export function fromFen(fen) {
  const [rows, turn, castle = '-', en = '-'] = fen.split(' '), at = Array(64).fill('');
  let i = 0;
  for (const ch of rows) { if (ch === '/') continue; if (ch >= '1' && ch <= '8') i += +ch; else at[i++] = ch; }
  return { at, white: turn === 'w', castle: castle === '-' ? '' : castle, en: en === '-' ? -1 : square(en) };
}

export function toFen(p) {
  let rows = '';
  for (let y = 0; y < 8; y++) {
    let gap = 0;
    for (let x = 0; x < 8; x++) { const c = p.at[y * 8 + x]; if (!c) gap++; else { rows += (gap || '') + c; gap = 0; } }
    rows += (gap || '') + (y < 7 ? '/' : '');
  }
  return `${rows} ${p.white ? 'w' : 'b'} ${p.castle || '-'} ${p.en < 0 ? '-' : nameOf(p.en)}`;
}

const HOPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]], SLANT = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const on = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;

function attacked(at, i, byWhite) {
  const x = i & 7, y = i >> 3, is = (c, kind) => c && isWhite(c) === byWhite && kind.includes(c.toLowerCase());
  for (const [dx, dy] of HOPS) if (on(x + dx, y + dy) && is(at[(y + dy) * 8 + x + dx], 'n')) return true;
  for (const [dx, dy] of [...STRAIGHT, ...SLANT]) if (on(x + dx, y + dy) && is(at[(y + dy) * 8 + x + dx], 'k')) return true;
  const py = y + (byWhite ? 1 : -1);
  for (const dx of [-1, 1]) if (on(x + dx, py) && is(at[py * 8 + x + dx], 'p')) return true;
  for (const [dirs, kinds] of [[STRAIGHT, 'rq'], [SLANT, 'bq']]) for (const [dx, dy] of dirs) {
    for (let a = x + dx, b = y + dy; on(a, b); a += dx, b += dy) { const c = at[b * 8 + a]; if (c) { if (is(c, kinds)) return true; break; } }
  }
  return false;
}

export const inCheck = (p, white = p.white) => attacked(p.at, p.at.indexOf(white ? 'K' : 'k'), !white);

// move is { from, to, become } where become is the new piece for a pawn that arrives.
export function play(p, m) {
  const at = p.at.slice(), piece = at[m.from], kind = piece.toLowerCase();
  let { castle } = p, en = -1;
  at[m.to] = m.become ? (p.white ? m.become.toUpperCase() : m.become) : piece;
  at[m.from] = '';
  if (kind === 'p' && m.to === p.en) at[m.to + (p.white ? 8 : -8)] = '';
  if (kind === 'p' && Math.abs(m.to - m.from) === 16) en = (m.to + m.from) / 2;
  if (kind === 'k') {
    if (m.to - m.from === 2) { at[m.from + 1] = at[m.from + 3]; at[m.from + 3] = ''; }
    if (m.from - m.to === 2) { at[m.from - 1] = at[m.from - 4]; at[m.from - 4] = ''; }
    castle = castle.replace(p.white ? /[KQ]/g : /[kq]/g, '');
  }
  for (const [i, c] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === i || m.to === i) castle = castle.replace(c, '');
  return { at, white: !p.white, castle, en };
}

export function moves(p, only = -1) {
  const out = [], { at } = p;
  const add = (from, to, become) => { const m = become ? { from, to, become } : { from, to }; if (!inCheck(play(p, m), p.white)) out.push(m); };
  for (let i = 0; i < 64; i++) {
    const c = at[i];
    if (!c || isWhite(c) !== p.white || (only >= 0 && i !== only)) continue;
    const x = i & 7, y = i >> 3, kind = c.toLowerCase();
    if (kind === 'p') {
      const d = p.white ? -1 : 1, last = p.white ? 0 : 7, go = (to) => { if (to >> 3 === last) for (const b of 'qrbn') add(i, to, b); else add(i, to); };
      if (!at[i + d * 8]) { go(i + d * 8); if (y === (p.white ? 6 : 1) && !at[i + d * 16]) add(i, i + d * 16); }
      for (const dx of [-1, 1]) if (on(x + dx, y + d)) { const to = (y + d) * 8 + x + dx; if ((at[to] && isWhite(at[to]) !== p.white) || to === p.en) go(to); }
      continue;
    }
    const far = 'rbq'.includes(kind), dirs = kind === 'n' ? HOPS : kind === 'r' ? STRAIGHT : kind === 'b' ? SLANT : [...STRAIGHT, ...SLANT];
    for (const [dx, dy] of dirs) for (let a = x + dx, b = y + dy; on(a, b); a += dx, b += dy) {
      const t = at[b * 8 + a];
      if (!t || isWhite(t) !== p.white) add(i, b * 8 + a);
      if (t || !far) break;
    }
    if (kind === 'k' && !inCheck(p)) {
      const free = (...s) => s.every((k) => !at[k]), safe = (...s) => s.every((k) => !attacked(at, k, !p.white));
      if (p.castle.includes(p.white ? 'K' : 'k') && free(i + 1, i + 2) && safe(i + 1, i + 2)) add(i, i + 2);
      if (p.castle.includes(p.white ? 'Q' : 'q') && free(i - 1, i - 2, i - 3) && safe(i - 1, i - 2)) add(i, i - 2);
    }
  }
  return out;
}

export const toUci = (m) => nameOf(m.from) + nameOf(m.to) + (m.become || '');
export const fromUci = (u) => ({ from: square(u), to: square(u.slice(2)), ...(u[4] ? { become: u[4] } : {}) });
export const isMate = (p) => inCheck(p) && moves(p).length === 0;

export function countGames(p, depth) {
  const list = moves(p);
  return depth === 1 ? list.length : list.reduce((n, m) => n + countGames(play(p, m), depth - 1), 0);
}
