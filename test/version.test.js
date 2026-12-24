import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, fresh } from '../scripts/version.mjs';

test('every page points at the newest styles and scripts (npm run version)', () => {
  for (const p of PAGES) assert.equal(String(readFileSync(new URL(`../${p}`, import.meta.url))), fresh(p), p);
});
