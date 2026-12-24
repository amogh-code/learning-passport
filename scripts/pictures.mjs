// Takes every picture on the site by playing the real thing, once at laptop size and once at phone size.
// Needs Playwright and the site running: npm start, then node scripts/pictures.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.URL || 'http://localhost:8080/', out = new URL('../shots/', import.meta.url).pathname, only = process.argv.slice(2);
const b = await chromium.launch();
const maker = await b.newPage();
async function save(name, png, q = 0.8) {
  if (name.endsWith('.jpg')) return writeFileSync(out + name, png);
  const data = await maker.evaluate(async ([src, q]) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', q); }, ['data:image/png;base64,' + png.toString('base64'), q]);
  writeFileSync(out + name, Buffer.from(data.split(',')[1], 'base64'));
}
const want = (n) => !only.length || only.some((o) => n.startsWith(o));

for (const phone of [false, true]) {
  const end = phone ? '-p.webp' : '.webp', size = phone ? { width: 390, height: 760 } : { width: 1280, height: 800 };
  const open = async (path, viewport = size, scale = phone ? 2 : 1.5) => {
    const c = await b.newContext({ viewport, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone }), p = await c.newPage();
    await p.goto(url + path); await p.addStyleTag({ content: '#amogh-signature{display:none!important}' }); await p.waitForTimeout(700); return p;
  };
  const shot = async (p, name, o = {}) => { await save(name + end, await p.screenshot(o)); await p.context().close(); console.log(name + end); };
  // Any skill, any level, with a few answers already given by the engine itself.
  const ask = (p, track, start, given = 0, mode = 'race') => p.evaluate(async ([track, start, given, mode]) => {
    const { takeTest } = await import('./src/ui/test.js'); crypto.getRandomValues = (a) => { new Uint8Array(a.buffer).fill(11 + track); return a; }; takeTest({ track, start, mode });
  }, [track, start, given, mode]);
  const stamps = (p) => p.evaluate(async () => {
    const st = await import('./src/core/stamp.js'), R = await import('./src/core/race.js'), store = await import('./src/ui/store.js'), T = await import('./src/tracks/index.js'), N = await import('./src/vendor/noble.js');
    store.setName('Meera'); const by = new Uint8Array(32).fill(3);
    for (const [n, level, seen] of [[0, 4, true], [1, 3, false], [2, 5, false], [4, 2, true]]) { const t = T.TRACKS[n]; let s = { track: t.id, recipe: t.recipe, mode: 'climb', start: 1, holder: store.me, nonce: store.nonce(), minute: Math.floor(Date.now() / 60000), tries: 1, name: 'Meera', answers: [] }, r = R.begin('climb', 1), i = 0;
      while (!r.done) { const ch = st.challenge(s, s.answers.length, r.level), ok = r.level <= level; s.answers.push({ text: ok ? ch.solution : t.blunder(ch, { int: () => 0, range: (a) => a, pick: (l) => l[0], chance: () => true }), tenths: 60 + 37 * i++ % 190 }); r = R.step(r, ok); }
      if (seen) s.witness = { key: N.publicKey(by), name: 'Vikram' }; store.keep(st.signStamp(s, seen ? by : store.secret)); }
  });

  if (want('step-stamp')) {
    const p = await open('play.html'), s = await p.locator('#stamper').boundingBox(), t = await p.locator('.slot').nth(phone ? 1 : 3).boundingBox();
    await p.mouse.move(s.x + s.width / 2, s.y + s.height * 0.4); await p.mouse.down();
    await p.mouse.move(t.x + t.width / 2 + 12, t.y + t.height / 2 - s.height * 0.46 - 18, { steps: 12 }); await p.waitForTimeout(700); await shot(p, 'step-stamp');
  }
  if (want('step-solve') || want('step-miss')) {
    const p = await open('play.html'); await ask(p, 4, 3); await p.waitForTimeout(3600);
    await p.locator('.holes button').nth(5).click(); await p.locator('.holes button').nth(6).click(); await p.waitForTimeout(500);
    await save('step-solve' + end, await p.screenshot()); await p.locator('.reply > .go').click(); await p.waitForTimeout(4600); await shot(p, 'step-miss');
  }
  if (want('step-show')) { const p = await open('play.html'); await stamps(p); await p.reload(); await p.addStyleTag({ content: '#amogh-signature{display:none!important}' }); await p.waitForTimeout(700); await p.locator('.slot').nth(0).click(); await p.waitForTimeout(2400); await shot(p, 'step-show'); }
  const view = phone ? size : { width: 920, height: 600 };
  for (const [n, key, level, before] of [[1, 'maths', 4], [2, 'code', 2], [3, 'chess', 3, async (p) => { await p.waitForTimeout(500); for (const q of await p.locator('.squares button').all()) { await q.click(); if (await p.locator('.squares .can').count() > 3) break; } }], [4, 'fold', 2], [5, 'ear', 4, async (p) => { for (const i of [4, 6, 2]) await p.locator('.piano button').nth(i).dispatchEvent('pointerdown'); }], [6, 'map', 5]]) {
    if (!want('skill-' + key)) continue;
    const p = await open('play.html', view); await ask(p, n, level); await p.waitForTimeout(3200); await before?.(p); await p.waitForTimeout(500);
    await shot(p, 'skill-' + key, phone ? { clip: { x: 0, y: 84, width: 390, height: 480 } } : {});
  }
  const door = phone ? { width: 390, height: 760 } : { width: 1280, height: 800 };
  if (want('door-product')) { const p = await open('play.html', phone ? door : { width: 900, height: 675 }); await ask(p, 3, 2); await p.waitForTimeout(1800); await shot(p, 'door-product', phone ? { clip: { x: 0, y: 190, width: 390, height: 244 } } : {}); }
  if (want('door-about')) { const p = await open('about.html', door); await p.locator('.see').scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
    await p.evaluate(async () => { const { paintStamp, dateOf } = await import('./src/ui/ink.js'); const h = document.createElement('div'); h.id = 'both'; h.style.cssText = 'position:fixed;inset:0;z-index:99;background:#D9CDF7;display:flex;align-items:center;justify-content:center;gap:4%'; document.body.append(h); for (const kind of ['alone', 'seen']) { const d = document.createElement('div'), c = document.createElement('canvas'); d.className = 'face' + (kind === 'seen' ? ' sealed' : ''); d.append(c); h.append(d); paintStamp(c, { key: 'ear', name: 'Ear', level: 5, date: dateOf(Date.now() / 60000), kind, by: kind === 'seen' ? 'SEEN BY VIKRAM' : '', seed: kind }, innerWidth * 0.44); } });
    await p.waitForTimeout(300); await shot(p, 'door-about', { clip: phone ? { x: 0, y: 258, width: 390, height: 244 } : { x: 106, y: 0, width: 1067, height: 800 } }); }
  if (want('door-made')) { const p = await open('made.html', door); await p.locator('#cells button').nth(phone ? 53 : 107).click(); await p.waitForTimeout(1200); await p.evaluate(() => scrollTo({ top: document.getElementById('cells').getBoundingClientRect().top + scrollY - 40, behavior: 'instant' })); await p.waitForTimeout(300); const q = await p.locator('#cells').boundingBox(); await shot(p, 'door-made', { clip: { x: q.x, y: q.y, width: q.width, height: Math.min(q.height, q.width * (phone ? 0.626 : 0.5)) } }); }
}
if (want('page')) { const c = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }), p = await c.newPage(); await p.goto(url); await p.addStyleTag({ content: '#amogh-signature{display:none!important}' }); await p.waitForTimeout(11500); await save('page.jpg', await p.screenshot({ type: 'jpeg', quality: 80 })); console.log('page.jpg'); }
await b.close();
