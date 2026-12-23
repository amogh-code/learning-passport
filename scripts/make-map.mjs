// Makes the world map from Natural Earth (public domain).
//
//   base=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
//   curl -LO $base/ne_10m_admin_0_countries.geojson
//   curl -LO $base/ne_10m_admin_0_countries_ind.geojson
//   npm install mapshaper && node scripts/make-map.mjs <folder with both files>
//
// Some borders are disputed. The outlines follow the Indian edition. Neighbours are worked
// out from both editions, and a challenge is only ever asked when both give the same answer.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const mapshaper = createRequire((process.env.LP_MODULES || process.cwd()) + '/')('mapshaper');

const dir = process.argv[2], NAMES = {
  "People's Republic of China": 'China', 'United States of America': 'United States', 'Republic of Ireland': 'Ireland', 'The Gambia': 'Gambia', 'The Bahamas': 'Bahamas',
  'Republic of Korea': 'South Korea', 'Democratic Republic of the Congo': 'DR Congo', 'Republic of the Congo': 'Congo', 'Czech Republic': 'Czechia', Turkey: 'Türkiye', 'East Timor': 'Timor-Leste',
};

// Far-off pieces of a country would make odd neighbours (France touches Brazil), so they go.
const HOME = { FRA: [-6, 41, 10, 52], ESP: [-10, 36, 5, 44], NLD: [3, 50, 8, 54], PRT: [-10, 36, -6, 43], NOR: [4, 57, 32, 72] };
function clean(file) {
  const g = JSON.parse(readFileSync(`${dir}/${file}`));
  g.features = g.features.filter((f) => /Sovereign|Country|Disputed|Indeterminate/.test(f.properties.TYPE) && !['ATA', 'CNM', 'ESB', 'WSB', 'KAS', 'KAB', 'SPI', 'BRT', 'BRI', 'SCR', 'PGA', 'BJN', 'SER', 'IOT', 'FLK', 'GIB', 'ALD', 'GGY', 'JEY', 'IMN', 'HKG', 'MAC', 'SXM', 'CUW', 'ABW'].includes(f.properties.ADM0_A3));
  for (const f of g.features) {
    const p = f.properties, box = HOME[p.ADM0_A3];
    if (box && f.geometry.type === 'MultiPolygon') f.geometry.coordinates = f.geometry.coordinates.filter(([ring]) => ring.every(([x, y]) => x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3]));
    f.properties = { id: p.ADM0_A3, name: NAMES[p.NAME_EN] || p.NAME_EN };
  }
  return JSON.stringify(g);
}

const topo = async (file, extra) => {
  const out = await mapshaper.applyCommands(`-i in.json name=land ${extra} -o out.json format=topojson`, { 'in.json': clean(file) });
  return JSON.parse(out['out.json']);
};

function neighbours(t) {
  const users = new Map(), out = {};
  for (const g of t.objects.land.geometries) {
    if (!g.arcs) continue;
    for (const a of g.arcs.flat(3)) { const k = a < 0 ? ~a : a; if (!users.has(k)) users.set(k, new Set()); users.get(k).add(g.properties.id); }
    out[g.properties.id] = new Set();
  }
  for (const s of users.values()) for (const a of s) for (const b of s) if (a !== b) out[a].add(b);
  return Object.fromEntries(Object.entries(out).filter(([, s]) => s.size).map(([k, s]) => [k, [...s].sort()]));
}

const india = neighbours(await topo('ne_10m_admin_0_countries_ind.geojson', '')), world = neighbours(await topo('ne_10m_admin_0_countries.geojson', ''));
const shapes = await topo('ne_10m_admin_0_countries_ind.geojson', '-simplify 3% weighted keep-shapes -filter-islands min-area=900km2');
const small = JSON.parse((await mapshaper.applyCommands('-i in.json name=land -o out.json format=topojson quantization=6000', { 'in.json': JSON.stringify(shapes) }))['out.json']);

const name = Object.fromEntries(small.objects.land.geometries.map((g) => [g.properties.id, g.properties.name]));
const line = (n) => Object.entries(n).map(([k, v]) => k + v.join('')).join(' ');
writeFileSync('src/tracks/map-data.js', `// World outlines from Natural Earth (public domain), Indian edition. Made by scripts/make-map.mjs.
// A neighbour line reads: country code, then the codes of everyone it touches by land.
export const NAMES = ${JSON.stringify(name)};
export const TOUCH_A = ${JSON.stringify(line(india))};
export const TOUCH_B = ${JSON.stringify(line(world))};
export const LAND = ${JSON.stringify({ transform: small.transform, arcs: small.arcs, shapes: small.objects.land.geometries.map((g) => ({ id: g.properties.id, type: g.type, arcs: g.arcs })) })};
`);
for (const k in { ...india, ...world }) { const a = (india[k] || []).join(), b = (world[k] || []).join(); if (a !== b) console.log(k, '| india:', a, '| world:', b); }
console.log(Object.keys(name).length, 'countries');
