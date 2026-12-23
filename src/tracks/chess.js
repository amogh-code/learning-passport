// Chess: find the winning moves. The positions come from real games and their difficulty
// from real people: every puzzle here was tried at least 1,000 times on lichess.org.
import { fromFen, toFen, play, moves, fromUci, toUci, isMate } from './chess-rules.js';
import { PUZZLES } from './chess-data.js';

export const RATING = [700, 1000, 1300, 1600, 1900, 2200];

const other = (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());

// The same puzzle seen from the other side, or in a mirror, is just as hard but looks new.
function turn(fen, line, swap, mirror) {
  let [rows, who, castle, en] = fen.split(' ');
  if (swap) {
    rows = rows.split('/').reverse().join('/').replace(/[a-z]/gi, other);
    who = who === 'w' ? 'b' : 'w';
    castle = [...castle].map(other).sort().join('');
    en = en === '-' ? en : en[0] + (9 - en[1]);
  }
  if (mirror) { rows = rows.split('/').map((x) => [...x].reverse().join('')).join('/'); en = en === '-' ? en : 'hgfedcba'['abcdefgh'.indexOf(en[0])] + en[1]; }
  const sq = (s) => (mirror ? 'hgfedcba'['abcdefgh'.indexOf(s[0])] : s[0]) + (swap ? 9 - s[1] : s[1]);
  return [`${rows} ${who} ${castle} ${en}`, line.map((u) => sq(u) + sq(u.slice(2)) + u.slice(4))];
}

export default {
  id: 3, key: 'chess', name: 'Chess', recipe: 1,
  can: RATING.map((n) => `Solves puzzles that people rated ${n} fail about half the time.`),
  sample: 'e7e8\x1ed1h5 h5f7\x1ec3d5\x1ea1a8 g8h7\x1ef3g5 d8h4 g1g2\x1eb2b7\x1e',
  make(level, r) {
    const [id, start, line, rating] = r.pick(PUZZLES[level - 1]).split(',');
    const [fen, all] = turn(start, line.split(' '), r.chance(1, 2), start.split(' ')[2] === '-' && r.chance(1, 2));
    return { id, fen, line: all, rating: +rating, seconds: [45, 60, 90, 120, 150, 180][level - 1], solution: all.filter((_, i) => i % 2).join(' ') };
  },
  // Plays the answer out. Any checkmate counts, as it does on lichess.
  grade(c, text) {
    const mine = text.trim().split(/\s+/);
    let p = play(fromFen(c.fen), fromUci(c.line[0]));
    for (let i = 1, k = 0; i < c.line.length; i += 2, k++) {
      const m = moves(p).find((x) => toUci(x) === mine[k]);
      if (!m) return false;
      p = play(p, m);
      if (isMate(p)) return true;
      if (mine[k] !== c.line[i]) return false;
      if (c.line[i + 1]) p = play(p, fromUci(c.line[i + 1]));
    }
    return true;
  },
  blunder(c, r) {
    const p = play(fromFen(c.fen), fromUci(c.line[0]));
    const wrong = moves(p).filter((m) => toUci(m) !== c.line[1] && !isMate(play(p, m)));
    return wrong.length ? toUci(r.pick(wrong)) : 'a1a1';
  },
};

export { toFen };
