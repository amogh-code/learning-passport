// Opens every page at seven screen sizes and uses every toy, by mouse, by touch and by keyboard.
// Needs Playwright and the site running: npm start, then npm run test:pages (or URL=https://… for the live site).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.URL || 'http://localhost:8080/', SIZES = [[1440, 900], [1280, 680], [1024, 700], [820, 1180], [740, 360], [390, 844], [360, 640], [320, 568]];
const b = await chromium.launch(); let bad = 0; const fail = (...x) => { bad++; console.log('FAIL', ...x); }, ok = (yes, ...x) => { if (!yes) fail(...x); };
const pages = ['', 'product.html', 'about.html', 'made.html'], only = process.env.ONLY || '';   // ONLY=320x568 or ONLY=made or ONLY=toys

for (const [w, h] of SIZES) for (const path of [...pages, 'play.html']) {
  if (only && !`${w}x${h} /${path}`.includes(only)) continue;
  const touch = w < 900, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), at = `${w}x${h} /${path}`;
  p.on('pageerror', (e) => fail(at, e.message)); p.on('console', (m) => m.type() === 'error' && fail(at, m.text()));
  await p.goto(url + path); await p.waitForTimeout(900);
  const site = path !== 'play.html';
  // Start is in sight, and the bottom left belongs to the credit.
  if (site) ok(await p.evaluate(() => [...document.querySelectorAll('#start, .edge .begin')].some((n) => { const r = n.getBoundingClientRect(); return n.checkVisibility({ visibilityProperty: true }) && r.width > 60 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })), at, 'no Start in sight');
  const corner = await p.evaluate(() => { const hit = new Set(); for (let x = 6; x < 236; x += 12) for (let y = innerHeight - 58; y < innerHeight; y += 9) { const n = document.elementsFromPoint(x, y).find((e) => e.id !== 'amogh-signature'); if (n?.closest('a,button,h1,h2,p,canvas')) hit.add(n.tagName + '.' + n.className + n.id); } return [...hit]; });
  if (site) ok(!corner.length, at, 'something under the credit', corner.join(' '));
  // Nothing off the side, all the way down.
  const wide = await p.evaluate(async () => {
    const out = new Set(), high = document.scrollingElement.scrollHeight, real = screen.width;
    for (let y = 0; y < high; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 40)); if (document.scrollingElement.scrollWidth > real || innerWidth > real) out.add(`page ${document.scrollingElement.scrollWidth}`); } 
      for (const n of document.querySelectorAll('main h1, main h2, main p, main b, main span, main button, main a, main td, main th')) { if (!n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || n.closest('.rail, .book, .leaf, #sub, .slot')) continue; const r = n.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight && (r.right > real + 1 || r.left < -1)) out.add(`${n.tagName}.${n.className} "${n.textContent.slice(0, 20)}" ${Math.round(r.left)}..${Math.round(r.right)}`); } }
    return [...out];
  });
  ok(!wide.length, at, 'too wide', wide.slice(0, 4).join(' | '));
  if (site) {
    const pics = await p.evaluate(async () => { const out = []; for (const i of document.images) { i.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); try { await i.decode(); } catch { out.push(i.src); } if (!i.naturalWidth) out.push(i.src); } return out; });
    ok(!pics.length, at, 'pictures missing', pics.join(' '));
    if (touch) { const small = await p.evaluate(() => [...document.querySelectorAll('button, a[href]')].filter((n) => n.checkVisibility({ visibilityProperty: true }) && !n.closest('#cells, .words, .name-note, [inert]')).map((n) => [n, n.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 43 || r.width < 36)).map(([n, r]) => `${n.textContent.trim().slice(0, 16)} ${Math.round(r.width)}x${Math.round(r.height)}`)); ok(!small.length, at, 'small targets', small.join(' | ')); }
    // Every menu item can really be pressed, at the top and further down.
    for (const y of [0, 900]) { await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(500); const hid = await p.evaluate(() => [...document.querySelectorAll('.edge a')].filter((n) => n.checkVisibility({ visibilityProperty: true })).filter((n) => { const r = n.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !n.contains(t) || r.right > innerWidth || r.bottom > innerHeight; }).map((n) => n.textContent.trim())); ok(!hid.length, at, `menu covered at ${y}`, hid.join(' ')); }
  }
  await c.close();
}
console.log('layout done, problems:', bad);

for (const touch of only && only !== 'toys' ? [] : [false, true]) {
  const c = await b.newContext(touch ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }), p = await c.newPage(), at = touch ? 'touch' : 'mouse';
  p.on('pageerror', (e) => fail(at, e.message));
  const still = () => p.evaluate(async () => { for (let last = -1; last !== scrollY;) { last = scrollY; await new Promise((r) => setTimeout(r, 150)); } });   // wait until the page stops gliding
  const press = async (sel, n = 0) => { const l = p.locator(sel).nth(n); await still(); await l.evaluate((x) => x.scrollIntoView({ block: 'center', behavior: 'instant' })); await still(); if (touch) { const r = await l.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); } else await l.click(); await p.waitForTimeout(250); };
  const text = (sel) => p.locator(sel).first().textContent();
  await p.goto(url); await p.waitForTimeout(600); await press('.picks button', 1); await p.waitForFunction(() => /^3\./.test(document.querySelector('.guess .told').textContent), null, { timeout: 12000 }); await press('.picks .go'); await p.waitForFunction(() => /of 200 so far/.test(document.querySelector('.guess .told').textContent), null, { timeout: 12000 });
  await p.goto(url + 'product.html'); await p.waitForTimeout(600); await press('.level'); ok(await text('.level') === '5' && /tell/.test(await text('.pair-up figcaption.bad')), at, 'the certificate'); await press('#stamp .hold'); await p.waitForTimeout(600); ok(/breaks/.test(await text('.pair-up figcaption.good')), at, 'the stamp should break'); await press('#stamp .hold'); ok(!(await p.locator('#stamp .half').count()), at, 'the stamp should heal');
  if (touch) { await p.locator('.moves .rail').evaluate((n) => { n.scrollTo({ left: n.scrollWidth, behavior: 'instant' }); }); await p.waitForTimeout(500); } else await p.locator('.words button').nth(3).hover();
  await p.waitForTimeout(300); ok(await p.locator('.words button').nth(3).getAttribute('aria-pressed') === 'true', at, 'the four words');
  await p.locator('.get').scrollIntoViewIfNeeded(); await p.waitForTimeout(900); const [file] = await Promise.all([p.waitForEvent('download'), press('#file')]); ok(/maths-level-4/.test(file.suggestedFilename()), at, 'the badge file');
  await press('#scan'); await p.waitForSelector('.card .checks li:nth-child(4)', { timeout: 9000 }); ok(/Asha: maths, level 4/.test(await text('.card h2')) && p.url().includes('play.html'), at, 'the code opens the stamp');
  await p.goto(url + 'product.html'); await press('.t-ear'); await p.waitForSelector('.in-ear .piano', { timeout: 6000 }); ok(p.url().endsWith('play.html'), at, 'a skill opens its test', p.url());
  await p.goto(url + 'about.html'); await p.waitForTimeout(500); for (const n of [0.2, 0.7]) { const r = await p.locator('#days').boundingBox(); if (touch) await p.touchscreen.tap(r.x + r.width * n, r.y + r.height / 2); else await p.mouse.click(r.x + r.width * n, r.y + r.height / 2); await p.waitForTimeout(300); } ok(await p.locator('#days .again').count() === 2 && /20\d\d/.test(await text('#asked')), at, 'any day');
  await press('#watch'); await p.waitForFunction(() => /132/.test(document.querySelector('.why .told').textContent), null, { timeout: 6000 }); await press('#look'); ok(/solid/.test(await text('#seen')), at, 'striped to solid');
  await p.goto(url + 'made.html'); await p.waitForTimeout(700); ok(/Real/.test(await text('#verdict')), at, 'the stamp starts real'); for (const i of [2, 40, 60, 100, 175]) { await press('#cells button', i); ok(/Broken/.test(await text('#verdict')), at, `byte ${i} should break it`); } await press('#cells button', 175); ok(/Real/.test(await text('#verdict')), at, 'putting it back');
  const was = await text('#reseed b'); await press('#reseed'); await p.waitForTimeout(700); ok(await text('#reseed b') !== was && await p.locator('#grown .g').count() === 6, at, 'a new seed');
  await p.locator('#skill').scrollIntoViewIfNeeded(); await still(); await p.waitForTimeout(400); await p.locator('#skill').fill('90'); ok(/100 in 100|Over 99/.test(await text('#rate')), at, 'the slider', await text('#rate')); await press('#count'); await p.waitForFunction(() => /Counted/.test(document.querySelector('#count').textContent), null, { timeout: 60000 }); ok(await text('#counted') === '197,281', at, 'counting games', await text('#counted')); await press('summary'); ok(await p.locator('details li').count() === 7, at, 'sources');
  // Start goes to the tool, and coming back finds the cover closed again.
  await p.goto(url); await p.waitForTimeout(500); if (touch) await press('.edge .begin'); else await p.keyboard.press('Enter'); await p.waitForURL('**/play.html', { timeout: 6000 }); await p.goBack(); await p.waitForTimeout(500); ok(!(await p.locator('.lid').count()), at, 'the cover stays open after going back');
  await c.close();
}
// Old addresses still work, and a shared link with extra words stays on Home.
{ const p = await b.newPage(); await p.goto(url + '#page'); await p.waitForURL('**/play.html'); await p.goto(url + 'how.html#limits'); await p.waitForURL('**/about.html'); await p.goto(url + 'how.html'); await p.waitForURL('**/made.html');
  const code = await p.evaluate(async () => { const { makeSpecimen } = await import('./src/ui/toys.js'), { toCode } = await import('./src/core/stamp.js'); return toCode(makeSpecimen()); }); await p.goto('about:blank'); await p.goto(url + '#' + code); await p.waitForSelector('.card .checks li:nth-child(4)', { timeout: 9000 }); ok(/level 4/.test(await p.locator('.card h2').textContent()), 'an old stamp link');
  await p.goto(url + '?fbclid=1'); await p.waitForTimeout(500); ok(await p.locator('#start').count() === 1, 'a shared link left Home'); }
// Keyboard only, then no motion.
{ const p = await b.newPage(); await p.goto(url + 'made.html'); await p.waitForTimeout(600); await p.locator('#cells button').first().focus(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); ok(/Broken/.test(await p.locator('#verdict').textContent()), 'bytes by keyboard');
  const q = await (await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })).newPage(); q.on('pageerror', (e) => fail('calm', e.message)); await q.goto(url); await q.waitForTimeout(1500); await q.locator('.picks button').first().click(); await q.waitForTimeout(500); ok(/^3\./.test(await q.locator('.guess .told').textContent()), 'the guess without motion'); await q.click('#start'); await q.waitForURL('**/play.html'); }
console.log(bad ? `${bad} problems` : 'all pages fine'); await b.close(); process.exit(bad ? 1 : 0);
