// Browsers keep files from GitHub Pages for ten minutes, so a returning visitor could get a new page with an old script.
// This writes a short fingerprint behind every style and script address in the pages. Run it before publishing: npm run version.
// The scripts import each other by plain names; an import map in each page points those names at the fingerprinted ones.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root)), mark = (f) => `${f}?v=${createHash('sha256').update(read(f)).digest('hex').slice(0, 8)}`;
const scripts = readdirSync(new URL('src/', root), { recursive: true }).map((f) => `src/${f.replaceAll('\\', '/')}`).filter((f) => f.endsWith('.js')).sort();
const map = `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(scripts.map((f) => [`./${f}`, `./${mark(f)}`])) })}</script>`;

export const PAGES = ['index.html', 'product.html', 'about.html', 'made.html', 'play.html'];
export const fresh = (page) => String(read(page))
  .replace(/<script type="importmap">.*?<\/script>\n/s, '')
  .replace(/(<link rel="stylesheet" href="|<script type="module" src=")([^":?]+)(?:\?v=\w+)?"/g, (_, tag, f) => `${tag}${mark(f)}"`)
  .replace(/<link rel="stylesheet"/, `${map}\n$&`);
if (process.argv[1]?.endsWith('version.mjs')) for (const p of PAGES) writeFileSync(new URL(p, root), fresh(p));
