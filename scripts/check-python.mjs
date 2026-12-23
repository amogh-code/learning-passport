// Runs programs from the Code territory in the small Python and in the real one.
//   node scripts/check-python.mjs 2000
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import code from '../src/tracks/code.js';
import { Rng } from '../src/core/rng.js';

const each = +process.argv[2] || 1000, programs = [];
for (let level = 1; level <= 6; level++) for (let i = 0; i < each; i++) { const c = code.make(level, new Rng(`python ${level} ${i}`)); programs.push([c.code, c.solution]); }

const dir = mkdtempSync(join(tmpdir(), 'lp-'));
writeFileSync(join(dir, 'programs.json'), JSON.stringify(programs));
writeFileSync(join(dir, 'real.py'), `import json, io, sys, contextlib
bad = 0
for source, said in json.load(open(sys.argv[1])):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(source, 'p', 'exec'), {})
    if out.getvalue().rstrip() != said:
        bad += 1
        print(source, '\\nreal:', out.getvalue(), 'ours:', said, '\\n')
print(bad, 'differences')
`);
console.log(`${programs.length} programs:`, execFileSync('python3', ['-I', join(dir, 'real.py'), join(dir, 'programs.json')]).toString().trim().slice(-1500));
