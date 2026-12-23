// All users, codes and groups in this suite exist only in temporary local DBs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { api } from '../worker.mjs';
import { makeDB } from './d1.mjs';
import { FESTIVALS } from '../catalog.mjs';

const origin = 'https://festival.test';
const festival = 'ol26';
const profile = { name: 'Tester One', color: '#ea4567' };
const stateUrl = (group = '', event = festival) => 'state?festival=' + event + '&group=' + group;
const add = (group, act, on = true) => ({ festival, group, act, on });

function local(t) {
  const DB = makeDB();
  t.after(() => DB.close());
  const env = { DB };
  return { env, open: () => client((url, init) => api(new Request(url, init), env)) };
}
function client(send) {
  const c = { cookie: '', user: null };
  c.request = async (route, body, status = 200, headers = {}) => {
    const r = await send(origin + '/api/' + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: c.cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify({ user: c.user?.id, ...body })
    });
    const json = await r.json();
    assert.equal(r.status, status, route + ': ' + (json.error || 'unexpected success'));
    assert.match(r.headers.get('Cache-Control'), /no-store/);
    if (status !== 200) {
      assert.deepEqual(Object.keys(json), ['error']);
      assert.equal(typeof json.error, 'string');
      return json;
    }
    const cookie = r.headers.get('Set-Cookie');
    if (cookie) {
      assert.match(cookie, /^__Host-festival=/);
      for (const flag of ['Secure','HttpOnly','Path=/','SameSite=Lax']) assert(cookie.includes(flag));
      c.cookie = cookie.split(';')[0];
    }
    if (json.user) c.user = json.user;
    if (route === 'logout') c.user = null;
    return json;
  };
  c.read = (group = '', status = 200, event = festival) => c.request(stateUrl(group, event), undefined, status);
  c.register = (name = profile.name) => c.request('register', { ...profile, name });
  c.create = async (kind = 'friends') => (await c.request('create', { name: 'Our ' + kind, kind })).group;
  return c;
}

test('sign-in, multi-device access, rotation, logout and session expiry', async t => {
  const { open, env } = local(t);
  const a = open(), b = open();
  assert.deepEqual(await a.read(), { user: null, groups: [], group: null, people: [], picks: {} });
  const { user, code } = await a.register();
  assert.match(code, /^([A-Z0-9]{4}-){6}[A-Z0-9]{4}$/);
  assert.equal((await env.DB.prepare('SELECT code_hash FROM users').first()).code_hash.length, 64);
  assert.notEqual((await env.DB.prepare('SELECT token_hash FROM sessions').first()).token_hash, a.cookie.split('=')[1]);
  await b.request('login', { code: code.toLowerCase().replaceAll('-', ' ') });
  assert.deepEqual(b.user, user);
  await b.request('profile', { ...profile, name: 'New name' });
  assert.equal((await a.read()).user.name, 'New name');
  const oldCookie = a.cookie;
  const rotated = await a.request('rotate', {});
  assert.notEqual(rotated.code, code);
  assert.notEqual(a.cookie, oldCookie);
  assert.equal((await b.read()).user, null);
  await b.request('login', { code }, 401);
  await b.request('login', { code: rotated.code });
  const saved = b.cookie;
  await b.request('logout', {});
  b.cookie = saved;
  assert.equal((await b.read()).user, null);
  assert.equal((await a.read()).user.id, user.id);
  await env.DB.prepare('UPDATE sessions SET expires=unixepoch()-1').run();
  assert.equal((await a.read()).user, null);
  await a.request('profile', profile, 401);
});

test('a stale browser tab cannot save edits after switching accounts', async t => {
  const { open } = local(t);
  const a = open(), b = open();
  await a.register();
  await b.register('Tester Two');
  a.cookie = b.cookie;
  for (const [route, data] of [
    ['pick', add('', 'F-a1')], ['profile', profile], ['rotate', {}],
    ['create', { name: 'Group', kind: 'family' }], ['import', { group: '', festival, acts: ['F-a1'] }]
  ]) await a.request(route, data, 409);
  const state = await b.read();
  assert.deepEqual(state.groups, []);
  assert.deepEqual(state.picks[b.user.id], []);
  assert.equal(state.user.name, 'Tester Two');
});

test('same-origin and JSON checks, size limit, input validation and optional throttling', async t => {
  const { open, env } = local(t);
  const a = open();
  await a.request('register', profile, 403, { Origin: 'https://other.test' });
  await a.request('register', profile, 403, { Origin: '' });
  await a.request('register', profile, 415, { 'Content-Type': 'text/plain' });
  await a.request('register', { ...profile, name: 'X'.repeat(17000) }, 413);
  for (const data of [{ name: '' }, { name: 'X'.repeat(41) }, { name: '<test>' }, { color: 'yellow' }]) {
    await a.request('register', { ...profile, ...data }, 400);
  }
  await a.request('pick', add('', 'F-a1'), 401);
  await a.register();
  await a.request('pick', add('', 'F-a1', 'true'), 400);
  await a.request('pick', add('', 'bad-act'), 400);
  await a.request('pick', { ...add('', 'F-a1'), festival: 'bad-event' }, 400);
  await a.request('import', { group: '', festival, acts: ['F-a1', 'no'] }, 400);
  assert.deepEqual((await a.read()).picks[a.user.id], []);
  env.LIMITER = { limit: async ({ key }) => { assert.equal(key.length, 64); return { success: false }; } };
  for (const route of ['register','login','join']) await a.request(route, profile, 429);
});

test('personal, family and friends selections remain separate, retries and imports are additive', async t => {
  const { open } = local(t);
  const a = open(), b = open(), outsider = open();
  await a.register();
  await b.register('Tester Two');
  const family = await a.create('family'), friends = await a.create('friends');
  const group = family.id;
  await outsider.read(group, 401);
  await b.read(group, 403);
  await b.request('pick', add(group, 'F-a1'), 403);
  await b.request('import', { group, festival, acts: ['F-a1'] }, 403);
  await b.request('invite', { group }, 403);
  await b.request('pick', add(a.user.id, 'F-a1'), 400);
  const { code } = await a.request('invite', { group });
  assert.deepEqual((await b.request('join', { code })).group, family);
  await b.request('join', { code });
  assert.equal((await b.read()).groups.length, 1);
  await Promise.all([
    a.request('pick', add('', 'F-a1')), a.request('pick', add(friends.id, 'F-a2')),
    a.request('pick', add(group, 'F-a3')), a.request('pick', add(group, 'F-a4')),
    b.request('pick', add(group, 'F-a5')), b.request('pick', add(group, 'F-a5'))
  ]);
  await a.request('import', { group, festival, acts: ['F-a3', 'F-a6', 'F-a6'] });
  const state = await b.read(group);
  assert.equal(state.people.length, 2);
  assert.deepEqual(state.picks[a.user.id], ['F-a3', 'F-a4', 'F-a6']);
  assert.deepEqual(state.picks[b.user.id], ['F-a5']);
  await b.request('pick', add(group, 'F-a3', false));
  await b.request('pick', add(group, 'F-a5', false));
  await b.request('pick', add(group, 'F-a5', false));
  assert.deepEqual((await a.read(group)).picks[a.user.id], ['F-a3', 'F-a4', 'F-a6']);
  assert.deepEqual((await a.read(group)).picks[b.user.id], []);
  assert.deepEqual((await a.read()).picks, { [a.user.id]: ['F-a1'] });
  assert.deepEqual((await a.read(friends.id)).picks, { [a.user.id]: ['F-a2'] });
  await b.read(friends.id, 403);
});

test('only owners can issue, replace and revoke expiring invites', async t => {
  const { open, env } = local(t);
  const a = open(), b = open();
  await a.register();
  await b.register('Tester Two');
  const { id: group } = await a.create();
  const { code, expiresAt } = await a.request('invite', { group });
  assert.equal(code.length, 24);
  assert(Math.abs(Date.parse(expiresAt) - Date.now() - 7 * 86400000) < 5000);
  const fresh = await a.request('invite', { group });
  await b.request('join', { code }, 404);
  await a.request('revoke', { group });
  await b.request('join', { code: fresh.code }, 404);
  const last = await a.request('invite', { group });
  await env.DB.prepare('UPDATE circles SET invite_expiry=unixepoch()-1 WHERE id=?').bind(group).run();
  await b.request('join', { code: last.code }, 404);
  assert.deepEqual((await b.read()).groups, []);
});

test('member removal, voluntary leave and explicit deletion cascade only in that group', async t => {
  const { open } = local(t);
  const a = open(), b = open();
  await a.register();
  await b.register('Tester Two');
  const { id: group, name } = await a.create();
  const { code } = await a.request('invite', { group });
  await b.request('join', { code });
  await a.request('leave', { group }, 403);
  await b.request('invite', { group }, 403);
  await b.request('revoke', { group }, 403);
  await b.request('remove', { group, member: a.user.id }, 403);
  await b.request('delete', { group, confirm: name }, 403);
  await a.request('delete', { group, confirm: 'Wrong' }, 403);
  await b.request('pick', add('', 'F-a7'));
  await b.request('pick', add(group, 'F-a5'));
  await a.request('remove', { group, member: b.user.id });
  await b.read(group, 403);
  await b.request('join', { code }, 404);
  await b.request('pick', add(group, 'F-a1'), 403);
  const fresh = await a.request('invite', { group });
  await b.request('join', { code: fresh.code });
  assert.deepEqual((await b.read(group)).picks[b.user.id], []);
  await b.request('pick', add(group, 'F-a5'));
  await b.request('leave', { group });
  assert.equal((await a.read(group)).people.length, 1);
  await b.request('join', { code: fresh.code });
  assert.deepEqual((await b.read(group)).picks[b.user.id], []);
  await a.request('delete', { group, confirm: name });
  await a.read(group, 403);
  assert.deepEqual((await b.read()).picks[b.user.id], ['F-a7']);
  assert.deepEqual((await b.read()).groups, []);
});

test('local Cloudflare Worker and D1 keep two festivals separate, even with matching act IDs', async t => {
  const { Miniflare, convertV4MiniflareOptions } = await import('miniflare');
  const path = name => fileURLToPath(new URL('../' + name, import.meta.url));
  // Extra catalog entry is confined to this simulated worker.
  const duplicate = { id: 'test-only', days: [{ acts: [{ id: 'F-a1' }] }] };
  const sim = new Miniflare(convertV4MiniflareOptions({
    cf: false, name: 'festival', d1Databases: ['DB'], compatibilityDate: '2026-12-01',
    modulesRoot: path(''),
    modules: [
      { type: 'ESModule', path: path('entry.test.mjs'), contents: "import {api} from './worker.mjs'; export default {fetch:api}" },
      { type: 'ESModule', path: path('worker.mjs') },
      { type: 'ESModule', path: path('catalog.mjs'), contents: 'export const FESTIVALS=' + JSON.stringify([...FESTIVALS, duplicate]) }
    ]
  }));
  t.after(() => sim.dispose());
  const db = await sim.getD1Database('DB');
  const schema = readFileSync(path('schema.sql'), 'utf8').replace(/^--.*$/gm, '');
  await db.batch(schema.split(';').map(s => s.trim()).filter(Boolean).map(sql => db.prepare(sql)));
  const a = client(sim.dispatchFetch), b = client(sim.dispatchFetch);
  await a.register();
  await b.register('Tester Two');
  const { id: group } = await a.create();
  const { code } = await a.request('invite', { group });
  await b.request('join', { code });
  await Promise.all([
    a.request('pick', add(group, 'F-a1')),
    b.request('import', { festival, group, acts: ['F-a1','F-a2'] })
  ]);
  const first = await a.read(group);
  assert.deepEqual(first.picks[a.user.id], ['F-a1']);
  assert.deepEqual(first.picks[b.user.id], ['F-a1','F-a2']);
  assert.deepEqual((await a.read(group, 200, duplicate.id)).picks[b.user.id], []);
  await b.request('pick', { ...add(group, 'F-a1'), festival: duplicate.id });
  await b.request('pick', add(group, 'F-a1', false));
  assert.deepEqual((await a.read(group, 200, duplicate.id)).picks[b.user.id], ['F-a1']);
  assert.deepEqual((await a.read(group)).picks[b.user.id], ['F-a2']);
  await a.request('remove', { group, member: b.user.id });
  await b.read(group, 403);
  const rotated = await a.request('rotate', {});
  await a.request('logout', {});
  await a.request('login', rotated);
  assert.deepEqual((await a.read(group)).picks[a.user.id], ['F-a1']);
});

test('comparison shows group counts only for current memberships, never private picks',async t=>{
  const {open}=local(t);
  const a=open(),b=open(),guest=open();
  const route='compare?festival='+festival;
  await guest.request(route,undefined,401);
  await a.register();await b.register('Tester Two');
  const first=await a.create('family'),second=await a.create('friends');
  const invite=await a.request('invite',{group:first.id});
  await b.request('join',invite);
  await a.request('pick',add('','F-a1'));
  await a.request('pick',add(first.id,'F-b2'));
  await b.request('pick',add(first.id,'F-b2'));
  await a.request('pick',add(second.id,'F-b2'));
  const both=await a.request(route);
  assert.equal(both.groups.length,2);
  assert.deepEqual(both.counts.map(c=>c.going).sort(),[1,2]);
  assert.deepEqual((await b.request(route)).counts,[{id:first.id,act:'F-b2',going:2}]);
  await b.request('leave',{group:first.id});
  assert.deepEqual((await b.request(route)).counts,[]);
  assert.equal((await a.request(route)).counts.find(c=>c.id===first.id).going,1);
});

test('owners create and share programs with separate private and group picks and version checks',async t=>{
 const {open}=local(t),a=open(),b=open(),c=open();
 await a.register();await b.register('Member');await c.register('Other');
 const g=await a.create(),h=await b.create();
 await b.request('join',await a.request('invite',{group:g.id}));
 const event={name:'Night Music',city:'San Francisco',venue:'Park',timezone:'America/Los_Angeles',groups:[g.id],rows:[{name:'Late Set',stage:'Fields',date:'2027-08-01',start:1380,end:1490}]};
 await a.request('publish',{...event,groups:[h.id]},403);
 await a.request('publish',{...event,rows:[...event.rows,...event.rows]},400);
 const {id}=await a.request('publish',event);
 const s=await b.read(g.id,200,id);
 assert.equal(s.program.days[0].acts[0].end,1490);
 const act=s.program.days[0].acts[0].id;
 assert.equal((await c.read('',200,id)).unavailable,true);
 await c.request('pick',{festival:id,act,group:'',on:true},409);
 await b.request('pick',{festival:id,act,group:h.id,on:true},409);
 await b.request('pick',{festival:id,act,group:g.id,on:true});
 assert.deepEqual((await b.read('',200,id)).picks[b.user.id],[]);
 const update={...event,id,version:1,rows:[{...event.rows[0],id:act,start:1370}]};
 await b.request('publish',update,403);
 await a.request('publish',update);
 await a.request('publish',update,409);
 assert.deepEqual((await a.read(g.id,200,id)).picks[b.user.id],[act]);
 await a.request('publish',{...update,version:2,groups:[]});
 assert.equal((await b.read('',200,id)).unavailable,true);
 await b.request('compare?festival='+id,undefined,409)
});
