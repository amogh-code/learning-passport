"""Picks the chess puzzles from the public-domain (CC0) Lichess puzzle set.

  curl -LO https://huggingface.co/datasets/Lichess/chess-puzzles/resolve/main/data/train-00000-of-00003.parquet
  python3 scripts/make-chess.py train-00000-of-00003.parquet

Keeps puzzles whose human rating is settled (deviation 80 or less, 1,000 or more tries),
that solvers liked, and that take three moves or fewer.
"""
import json, random, sys
import pyarrow.compute as pc
import pyarrow.parquet as pq

RATINGS = [700, 1000, 1300, 1600, 1900, 2200]
t = pq.read_table(sys.argv[1], columns=['PuzzleId', 'FEN', 'Moves', 'Rating', 'RatingDeviation', 'Popularity', 'NbPlays'])
t = t.filter(pc.and_(pc.and_(pc.less_equal(t['RatingDeviation'], 80), pc.greater_equal(t['Popularity'], 90)), pc.greater_equal(t['NbPlays'], 1000)))
rows = t.to_pylist()
random.seed(20261223)
out = []
for rating in RATINGS:
    pool = [x for x in rows if abs(x['Rating'] - rating) <= 60 and len(x['Moves'].split()) <= 6 and all(len(m) == 4 for m in x['Moves'].split())]
    pool.sort(key=lambda x: x['PuzzleId'])
    picked = random.sample(pool, 150)
    out.append([','.join([x['PuzzleId'], ' '.join(x['FEN'].split()[:4]), x['Moves'], str(x['Rating'])]) for x in picked])
    print(rating, 'from', len(pool))
with open('src/tracks/chess-data.js', 'w') as f:
    f.write('// 900 puzzles from the Lichess puzzle set (CC0), 150 for each level. Made by scripts/make-chess.py.\n')
    f.write('// Each line: puzzle id, position before the opponent moves, moves, human rating.\n')
    f.write('export const PUZZLES = ' + json.dumps(out, indent=0) + ';\n')
