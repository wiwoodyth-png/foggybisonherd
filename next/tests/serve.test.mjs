import { test } from 'node:test';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { start } from '../local.mjs';
import { build } from '../build.mjs';

const file = name => fileURLToPath(new URL('../' + name, import.meta.url));
async function open(t) {
  const server = await start();
  t.after(server.close);
  return server.url;
}
const assets = {
  '/': 'text/html', '/index.html': 'text/html', '/app.mjs': 'text/javascript',
  '/catalog.mjs': 'text/javascript', '/style.css': 'text/css', '/sw.js': 'text/javascript',
  '/bison.svg': 'image/svg+xml', '/park.svg': 'image/svg+xml',
  '/manifest.webmanifest': 'application/manifest+json',
  '/map.jpg': 'image/jpeg', '/dm.woff2': 'font/woff2', '/anton.woff2': 'font/woff2',
  '/anton-LICENSE.txt': 'text/plain', '/dm-LICENSE.txt': 'text/plain'
};
const binaryFiles = {
  '/map.jpg': '../map.jpg',
  '/anton.woff2': 'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2',
  '/dm.woff2': 'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'
};
const modules = ['gateway.mjs', 'worker.mjs', 'catalog.mjs', 'assets.generated.mjs'];

test('complete Worker build contains only public routes with correct MIME types and binary bytes', async t => {
  const root = await open(t);
  assert.equal(build().count, Object.keys(assets).length - 1);
  for (const name of modules) assert(statSync(file(name)).size < 900000, name);
  for (const [route, type] of Object.entries(assets)) {
    const res = await fetch(root + route);
    assert.equal(res.status, 200, route);
    assert.equal(res.headers.get('content-type').split(';')[0], type);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert(bytes.length, route);
    if (binaryFiles[route]) assert.deepEqual(bytes, readFileSync(file(binaryFiles[route])));
    if (route.endsWith('LICENSE.txt')) assert.match(bytes.toString(), /OPEN FONT LICENSE/i);
    if (route === '/sw.js') assert(!bytes.toString().includes('__BUILD_HASH__'));
    if (route === '/') assert.deepEqual(bytes, readFileSync(file('index.html')));
  }
});

test('local server restricts files, methods, scripts, external connections and framing', async t => {
  const root = await open(t);
  const page = await fetch(root + '/?festival=ol26');
  const policy = page.headers.get('Content-Security-Policy');
  for (const rule of ["default-src 'none'", "script-src 'self'", "worker-src 'self'", "connect-src 'self'",
    "frame-ancestors 'none'", "img-src 'self'", "style-src 'self' 'unsafe-inline'"]) {
    assert(policy.split('; ').includes(rule), rule);
  }
  assert.equal(page.headers.get('Referrer-Policy'), 'same-origin');
  const etag = page.headers.get('ETag');
  assert(etag);
  assert.equal((await fetch(root, { headers: { 'If-None-Match': etag } })).status, 304);
  assert.equal((await fetch(root, { method: 'HEAD' })).status, 200);
  assert.equal((await fetch(root, { method: 'POST' })).status, 405);
  for (const path of ['/worker.mjs', '/gateway.mjs', '/schema.sql', '/tests/d1.mjs', '/.dev.vars',
    '/assets.generated.mjs', '/node_modules/', '/local.mjs', '/package-lock.json', '/unknown']) {
    assert.equal((await fetch(root + path)).status, 404, path);
  }
});

test('same-origin session works locally and API data is isolated from public caches and other server instances', async t => {
  const root = await open(t);
  const post = origin => fetch(root + '/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ name: 'Guest One', color: '#FBDA22' })
  });
  assert.equal((await post('https://other.test')).status, 403);
  const res = await post(root);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control'), /no-store/);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const { user } = await res.json();
  const read = async url => {
    const state = await fetch(url + '/api/state?festival=ol26', { headers: { cookie } });
    assert.match(state.headers.get('cache-control'), /no-store/);
    assert.equal(state.headers.get('access-control-allow-origin'), null);
    return (await state.json()).user;
  };
  assert.deepEqual(await read(root), user);
  assert.equal(await read(await open(t)), null);
});

test('the four upload modules run together in the local Cloudflare runtime', async t => {
  const { Miniflare, convertV4MiniflareOptions } = await import('miniflare');
  const sim = new Miniflare(convertV4MiniflareOptions({
    cf: false, name: 'festival-preview', compatibilityDate: '2026-12-01',
    d1Databases: ['DB'], modulesRoot: file(''),
    modules: modules.map(name => ({ type: 'ESModule', path: file(name) }))
  }));
  t.after(() => sim.dispose());
  const root = 'https://festival.test';
  const index = await sim.dispatchFetch(root);
  assert.equal(index.status, 200);
  assert.equal(await index.text(), readFileSync(file('index.html'), 'utf8'));
  for (const [route, source] of Object.entries(binaryFiles)) {
    const image = await sim.dispatchFetch(root + route);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), readFileSync(file(source)));
  }
  const state = await sim.dispatchFetch(root + '/api/state?festival=ol26');
  assert.equal(state.status, 200);
  assert.equal((await state.json()).user, null);
  const db = await sim.getD1Database('DB');
  const schema = readFileSync(file('schema.sql'), 'utf8').replace(/^--.*$/gm, '');
  await db.batch(schema.split(';').map(s => s.trim()).filter(Boolean).map(sql => db.prepare(sql)));
  const registration = await sim.dispatchFetch(root + '/api/register', {
    method: 'POST', headers: { Origin: root, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test profile', color: '#024681' })
  });
  assert.equal(registration.status, 200);
  const cookie = registration.headers.get('set-cookie').split(';')[0];
  const restored = await sim.dispatchFetch(root + '/api/state?festival=ol26', { headers: { cookie } });
  assert.deepEqual((await restored.json()).user, (await registration.json()).user);
  const denied = await sim.dispatchFetch(root + '/schema.sql');
  assert.equal(denied.status, 404);
});
