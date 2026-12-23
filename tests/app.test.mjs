// Browser tests against the fake database. The live database is blocked outright.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer } from '../tools/dev-server.mjs';

const person = (n, color = '#E63946') => ({ id: `p_${n}`, name: `Tester ${n}`, color });
const crew = n => ({ people: Array.from({ length: n }, (_, i) => person(i + 1)), picks: {} });
const browser = await chromium.launch();
let passed = 0, failed = 0;

async function test(name, app, data, fn) {
  const server = await startServer({ app, data });
  const contexts = [];
  const open = async (opts = {}, hash = '') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...opts });
    contexts.push(ctx);
    // Only localhost is allowed. Fonts and any real database are cut off.
    await ctx.route(u => u.hostname !== 'localhost', r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => { throw e; });
    await page.goto(server.url + hash);
    await page.waitForSelector('.day-tabs');
    return page;
  };
  try { await fn({ server, open }); passed++; console.log(`ok    [${app}] ${name}`); }
  catch (e) { failed++; console.log(`FAIL  [${app}] ${name}\n      ${e.message}`); }
  finally { for (const c of contexts) await c.close(); server.close(); }
}
const until = async (fn, what) => {
  for (let i = 0; i < 60; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); }
  throw new Error(`timed out waiting for: ${what}`);
};
const addMe = async (page, name) => {
  await page.click('.add-person-btn');
  await page.fill('#new-person-name', name);
  await page.click('.add-form .save-mini');
};
const hold = async (page, sel) => {
  await page.locator(sel).scrollIntoViewIfNeeded();
  await page.hover(sel);
  await page.mouse.down();
  await page.waitForTimeout(600);
  const openedEarly = await page.locator('.modal').count();
  await page.mouse.up();
  await page.waitForSelector('.modal');
  return openedEarly;
};

for (const app of ['.', 'template']) {
  await test('add yourself, pick a band, second phone sees it live', app, null, async ({ server, open }) => {
    const a = await open(), b = await open();
    await addMe(a, 'Ranger Dave');
    await a.click('#act-F-c7');
    await until(() => Object.values(server.state.data?.picks || {}).flat().includes('F-c7'), 'pick saved');
    await until(async () => (await b.locator('#act-F-c7 .mini-dot').innerText({ timeout: 100 }).catch(() => '')) === 'RD', 'pick on second phone');
    assert.equal(await b.locator('.person-chip.me').count(), 0, 'second phone must not become Ranger Dave');
  });
  await test('typed name survives picking a color', app, null, async ({ open }) => {
    const p = await open();
    await p.click('.add-person-btn');
    await p.fill('#new-person-name', 'Ranger Dave');
    await p.click('.add-form .swatch >> nth=4');
    assert.equal(await p.inputValue('#new-person-name'), 'Ranger Dave');
  });
  await test('a link with an old #id does not give away an identity', app, crew(2), async ({ open }) => {
    const p = await open({}, '#id=p_1');
    assert.equal(await p.locator('.person-chip.me').count(), 0);
    assert.ok(!p.url().includes('#'));
  });
  await test('identity survives a reload', app, null, async ({ server, open }) => {
    const p = await open();
    await addMe(p, 'Ranger Dave');
    await until(() => server.state.data, 'save');
    await p.reload();
    await p.waitForSelector('.person-chip.me');
  });
  await test('Saturday pick stays on Saturday', app, crew(1), async ({ server, open }) => {
    const p = await open();
    await addMe(p, 'Ranger Dave');
    await p.click('.day-tab >> nth=1');
    await p.click('#act-A-a5');
    await until(() => Object.values(server.state.data.picks || {}).flat().length === 1, 'save');
    await p.click('.day-tab >> nth=2');
    assert.equal(await p.locator('.mini-dot').count(), 0);
  });
  await test('holding a band opens the list on release, not mid-hold', app, { people: [person(1)], picks: { p_1: ['F-a1'] } }, async ({ server, open }) => {
    const p = await open();
    assert.equal(await hold(p, '#act-F-a1'), 0, 'opened while still held');
    assert.match(await p.locator('.modal').innerText(), /Tester 1/);
    assert.equal(server.state.writes.length, 0, 'a hold must not count as a pick');
  });
  await test('hold a name, claim it on this device, then pick', app, crew(2), async ({ server, open }) => {
    const p = await open();
    await hold(p, '#chip-p_2');
    await p.click('.modal .save-mini >> text=Edit their picks');
    await p.click('#act-F-a2');
    await until(() => server.state.data.picks?.p_2?.includes('F-a2'), 'pick saved for person 2');
  });
  await test('fire badge at 5 people', app, { people: crew(5).people, picks: Object.fromEntries(crew(5).people.map((x, i) => [x.id, i < 4 ? ['F-a1', 'F-a2'] : ['F-a1']])) }, async ({ open }) => {
    const p = await open();
    assert.equal(await p.locator('#act-F-a1 .converge-badge').count(), 1);
    assert.equal(await p.locator('#act-F-a2 .converge-badge').count(), 0);
  });
  for (const n of [5, 6]) await test(`See more button with ${n} people`, app, crew(n), async ({ open }) => {
    assert.equal(await (await open()).locator('#people-toggle-btn').isVisible(), n > 5);
  });
  await test('search finds a band and jumps to it', app, null, async ({ open }) => {
    const p = await open();
    await p.click('#search-fab');
    await p.fill('#search-input', 'strokes');
    await p.click('.search-result');
    assert.match(await p.locator('.day-tab.active').innerText(), /SATURDAY/);
    await until(() => p.locator('#act-A-a7').evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'scrolled into view');
  });
  await test('genre chip dims other genres, second tap clears', app, null, async ({ open }) => {
    const p = await open();
    await p.click('.genre-chip >> text=Rap');
    assert.ok(!(await p.locator('#act-F-a5').getAttribute('class')).includes('dimmed'));
    assert.ok((await p.locator('#act-F-a7').getAttribute('class')).includes('dimmed'));
    await p.click('.genre-chip >> text=Rap');
    assert.equal(await p.locator('.act.dimmed').count(), 0);
  });
  await test('map zoom grows only the map', app, null, async ({ open }) => {
    const p = await open();
    await p.click('img[onclick="openMapModal()"]');
    const w = () => p.locator('#map-modal-img').evaluate(e => e.offsetWidth);
    const before = await w();
    await p.click('[onclick="zoomMapIn()"]');
    assert.ok(await w() > before);
    assert.equal(await p.evaluate(() => visualViewport.scale), 1);
  });
  await test('no sideways page scroll at phone width', app, crew(8), async ({ open }) => {
    const p = await open();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
}
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
