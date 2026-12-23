// All API handlers use the new D1 binding. They never read the old festival database.
import { FESTIVALS } from './catalog.mjs';

const ACTS = new Map(FESTIVALS.map(f => [f.id, new Set(f.days.flatMap(d => d.acts.map(a => a.id)))]));
const PRIVATE = 28, INVITE = 20;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const SESSION_SECONDS = 90 * 86400;
const INVITE_SECONDS = 7 * 86400;
const COOKIE = '__Host-festival';
const LIMIT = 16 * 1024;
const encoder = new TextEncoder();
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const random = n => crypto.getRandomValues(new Uint8Array(n));
const hash = async (kind, text) => hex(new Uint8Array(
  await crypto.subtle.digest('SHA-256', encoder.encode(kind + ':' + text))
));

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function check(condition, message, status = 400) {
  if (!condition) throw new Problem(status, message);
}
const signedIn = ok => check(ok, 'Sign in to continue.', 401);
const isOwner = ok => check(ok, 'Only the group owner can do that.', 403);
const isMember = ok => check(ok, 'This group is unavailable. Check your membership.', 403);
const groupId = id => {
  check(typeof id === 'string' && /^g_[a-f0-9]{32}$/.test(id), 'Select a valid group.');
  return id;
};
function festival(id) {
  check(ACTS.has(id), 'Choose a festival from the schedule.');
  return ACTS.get(id);
}
function label(value, max) {
  check(typeof value === 'string', 'Enter a name.');
  const clean = value.trim().normalize('NFC');
  check(clean.length && [...clean].length <= max && !/[\p{Cc}\p{Cs}\p{Bidi_Control}<>]/u.test(clean)
    && /[^\p{Cf}\p{Z}]/u.test(clean), `Use a name of 1 to ${max} characters without angle brackets or control characters.`);
  return clean;
}
function profile({ name, color }) {
  check(typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color), 'Choose a profile color.');
  return { name: label(name, 40), color };
}

// The account code, invitation and session are different secrets. Persist only
// domain-separated digests. Each base32 symbol contributes five random bits.
async function newCode(length) {
  const raw = Array.from(random(length), n => ALPHABET[n & 31]).join('');
  return { code: raw.match(/.{4}/g).join('-'), digest: await codeHash(raw, length) };
}
async function codeHash(value, length) {
  const code = typeof value === 'string' ? value.toUpperCase().replace(/[-\s]/g, '') : '';
  check(code.length === length && [...code].every(c => ALPHABET.includes(c)), length === PRIVATE
    ? 'Enter your private sign-in code.' : 'Enter a group invite code.');
  return hash(length === PRIVATE ? 'account' : 'invite', code);
}
function reply(data = { ok: true }, status = 200, cookie) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin'
  };
  if (cookie !== undefined) {
    headers['Set-Cookie'] = `${COOKIE}=${cookie}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${cookie ? SESSION_SECONDS : 0}`;
  }
  return Response.json(data, { status, headers });
}
async function readBody(request,limit=LIMIT) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  check(type === 'application/json', 'Send a JSON object.', 415);
  const reader = request.body?.getReader();
  check(reader, 'Missing request body.');
  const bytes = new Uint8Array(limit);
  let offset = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > limit) {
      await reader.cancel();
      throw new Problem(413, 'Request too large.');
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, offset))); }
  catch { throw new Problem(400, 'Invalid JSON.'); }
  check(data && typeof data === 'object' && !Array.isArray(data), 'Send a JSON object.');
  return data;
}

const ACTIVE = '(SELECT user_id FROM sessions WHERE token_hash = ? AND expires > unixepoch())';
const GROUP_FIELDS = 'c.id, c.name, c.kind, c.owner_id AS ownerId';
const EMPTY = { user: null, groups: [], group: null, people: [], picks: {} };

const custom=id=>typeof id==='string' && /^ev_[0-9a-f]{32}$/.test(id);
const visibleProgram=`(p.owner=me.id OR EXISTS (SELECT 1 FROM program_links l JOIN members m
 ON m.circle_id=l.circle WHERE l.program=p.id AND m.user_id=me.id))`;
async function accessProgram(q,token,id,circle=''){
  if(!custom(id))return festival(id);
  const row=await q(`SELECT p.body FROM programs p JOIN users me ON me.id=${ACTIVE}
    WHERE p.id=? AND ${visibleProgram}
    AND (?='' OR EXISTS (SELECT 1 FROM program_links WHERE program=p.id AND circle=?))`,
    token,id,circle,circle).first();
  check(row,'Choose a festival available to this group.',409);
  return new Set(JSON.parse(row.body).days.flatMap(d=>d.acts.map(a=>a.id)));
}
function normalizeProgram(b,old){
  const name=label(b.name,48),city=label(b.city,48),venue=label(b.venue,64);
  const timezone=label(b.timezone,64);
  try{new Intl.DateTimeFormat('en',{timeZone:timezone})}catch{throw new Problem(400,'Choose a valid time zone.')}
  check(Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=400,'Enter 1 to 400 sets.');
  const previous=new Set(old?.days.flatMap(d=>d.acts.map(a=>a.id))||[]);
  const days=new Map();
  for(const row of b.rows){
    check(row&&typeof row==='object','Invalid set.');
    const {date,start,end}=row;
    check(typeof date==='string'&&/^20\d\d-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&
      new Date(date).toISOString().slice(0,10)===date,'Check each set date.');
    const artist=label(row.name,100),stage=label(row.stage,60),genre=label(row.genre||'Other',32);
    check(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&start<1440&&end>start&&end<=1800&&end-start<=720,'Check set times for '+artist+'.');
    if(!days.has(date))days.set(date,{date,name:new Date(date).toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),acts:[],stages:[]});
    const d=days.get(date);
    let s=d.stages.find(t=>t.name.toLowerCase()===stage.toLowerCase());
    if(!s){s={id:'s'+d.stages.length,name:stage};d.stages.push(s)}
    check(d.stages.length<=20&&days.size<=14,'Use up to 20 stages per day and 14 days.');
    const conflict=d.acts.find(a=>a.stage===s.id&&a.start<end&&a.end>start);
    check(!conflict,artist+' overlaps '+conflict?.name+' at '+stage+' on '+date+'.');
    if(row.id)check(previous.delete(row.id),'Unknown or duplicate set. Reopen the schedule.');
    d.acts.push({id:row.id||'a_'+hex(random(12)),name:artist,genre,stage:s.id,start,end});
  }
  const list=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
  for(const d of list)d.acts.sort((a,b)=>a.start-b.start);
  return {name,city,venue,timezone,year:Number(list[0].date.slice(0,4)),days:list};
}
async function publish(db,q,token,uid,b){
  const id=b.id||'ev_'+hex(random(16));
  check(custom(id),'Invalid festival.');
  const old=b.id?await q('SELECT body, version FROM programs WHERE id=? AND owner=?',id,uid).first():null;
  if(b.id){isOwner(old);check(old.version===b.version,'This schedule changed. Reopen the editor.',409)}
  const program=normalizeProgram(b,old?JSON.parse(old.body):null);
  check(Array.isArray(b.groups)&&b.groups.length<=30,'Choose up to 30 groups.');
  const links=[...new Set(b.groups.map(groupId))];
  const owned=await q("SELECT id FROM circles WHERE owner_id=? AND kind<>'private'",uid).all();
  isOwner(links.every(g=>owned.results.some(o=>o.id===g)));

  // An outdated save cannot change sharing unless its revision marker was written.
  const marker=crypto.randomUUID();
  const body=JSON.stringify({...program,marker});
  const values=[program.name,program.days[0].date,body];
  const steps=[old?q(`UPDATE programs SET version=version+1,title=?,first_date=?,body=?
    WHERE id=? AND version=? AND owner=${ACTIVE}`,...values,id,b.version,token):
    q(`INSERT INTO programs(id,version,title,first_date,body,owner)
    SELECT ?,1,?,?,?,id FROM users WHERE id=${ACTIVE} AND (SELECT count(*) FROM programs WHERE owner=?)<30`,
    id,...values,token,uid)];
  steps.push(q("DELETE FROM program_links WHERE program=? AND EXISTS(SELECT 1 FROM programs WHERE id=? AND json_extract(body,'$.marker')=?)",id,id,marker));
  if(links.length)steps.push(q(`INSERT INTO program_links(program,circle)
    SELECT p.id,c.id FROM programs p JOIN circles c ON c.owner_id=p.owner
    JOIN json_each(?) j ON j.value=c.id WHERE p.id=? AND json_extract(p.body,'$.marker')=?`,JSON.stringify(links),id,marker));
  const [saved]=await db.batch(steps);
  check(saved.meta.changes,'Schedule changed or the 30-festival limit was reached. Reopen the editor.',409);
  return reply({id});
}


async function state(url, db, q, token) {
  const event = url.searchParams.get('festival');
  if(!custom(event))festival(event);
  const group = url.searchParams.get('group') || '';
  if (group) groupId(group);
  if (!token) {
    signedIn(!group);
    return reply(EMPTY);
  }
  // Read the roster, membership, and selections in a single D1 snapshot.
  const [account, circles, rows, programs] = await db.batch([
    q(`SELECT id,name,color FROM users WHERE id=${ACTIVE}`, token),
    q(`SELECT ${GROUP_FIELDS} FROM circles c JOIN members m ON m.circle_id=c.id
       WHERE m.user_id=${ACTIVE} AND c.kind<>'private' ORDER BY c.created,c.id`, token),
    q(`SELECT u.id,u.name,u.color,p.act FROM members me
       JOIN members m ON m.circle_id=me.circle_id JOIN users u ON u.id=m.user_id
       LEFT JOIN picks p ON p.circle_id=m.circle_id AND p.user_id=m.user_id AND p.festival=?
       WHERE me.user_id=${ACTIVE} AND me.circle_id=COALESCE(NULLIF(?,''),me.user_id)
       ORDER BY m.joined,u.id,p.act`, event, token, group),
    q(`SELECT p.id,p.title,p.version,p.first_date AS date,p.owner=me.id AS mine,
       CASE WHEN p.id=? AND p.version<>? THEN p.body END AS body,
       (SELECT json_group_array(l.circle) FROM program_links l JOIN members m ON m.circle_id=l.circle
        WHERE l.program=p.id AND m.user_id=me.id) AS links
       FROM programs p JOIN users me ON me.id=${ACTIVE} WHERE ${visibleProgram} ORDER BY p.first_date DESC`,
       event, Number(url.searchParams.get('version'))||0,token)
  ]);
  const user = account.results[0];
  if (!user) {
    signedIn(!group);
    return reply(EMPTY);
  }
  const groups = circles.results;
  const selected = groups.find(g => g.id === group) || null;
  if (group) isMember(selected);
  const people = [], picks = {};
  for (const { id, name, color, act } of rows.results) {
    if (!picks[id]) { people.push({ id, name, color }); picks[id] = []; }
    if (act !== null) picks[id].push(act);
  }
  const available=programs.results.map(r=>({...r,links:JSON.parse(r.links)}));
  const active=available.find(r=>r.id===event&&(!group||r.links.includes(group)));
  if(custom(event)&&!active)return reply({unavailable:true});
  const program=active?.body?JSON.parse(active.body):null;
  return reply({ user, groups, group: selected, people, picks,program,
    events:available.map(({body,...summary})=>summary) });
}

// Each row is a count for one set inside one group. Members who appear in
// multiple groups are never presented as distinct people in a total.
async function compare(url,db,q,token) {
  const event = url.searchParams.get('festival');
  await accessProgram(q,token,event);
  const shared=custom(event)?" AND EXISTS(SELECT 1 FROM program_links l WHERE l.circle=c.id AND l.program=?)":"";
  const filter=custom(event)?[event]:[];
  const [account,groups,counts] = await db.batch([
    q(`SELECT id FROM users WHERE id=${ACTIVE}`, token),
    q(`SELECT c.id, c.name, COUNT(m.user_id) AS size FROM members me
       JOIN circles c ON c.id=me.circle_id AND c.kind<>'private'
       JOIN members m ON m.circle_id=c.id
       WHERE me.user_id=${ACTIVE}${shared} GROUP BY c.id ORDER BY c.name,c.id`,token,...filter),
    q(`SELECT c.id, p.act, COUNT(*) AS going FROM members me
       JOIN circles c ON c.id=me.circle_id AND c.kind<>'private'
       JOIN picks p ON p.circle_id=c.id AND p.festival=?
       WHERE me.user_id=${ACTIVE}${shared} GROUP BY c.id,p.act`,event,token,...filter)
  ]);
  signedIn(account.results.length);
  return reply({account:account.results[0].id,groups:groups.results,counts:counts.results});
}


async function signIn(action, body, db, q, previous) {
  const create = action === 'register';
  const { code, digest } = create ? await newCode(PRIVATE) : { digest: await codeHash(body.code, PRIVATE) };
  const secret = hex(random(32));
  const token = await hash('session', secret);
  const steps = [];
  if (create) {
    const { name, color } = profile(body);
    const id = 'u_' + hex(random(16));
    steps.push(
      q('INSERT INTO users(id,name,color,code_hash) VALUES(?,?,?,?)', id, name, color, digest),
      q("INSERT INTO circles(id,name,kind,owner_id,created) VALUES(?,'Personal','private',?,unixepoch())", id, id),
      q('INSERT INTO members(circle_id,user_id,joined) VALUES(?,?,unixepoch())', id, id)
    );
  }
  steps.push(
    q('INSERT INTO sessions(token_hash,user_id,expires) SELECT ?,id,unixepoch()+? FROM users WHERE code_hash=?',
      token, SESSION_SECONDS, digest),
    q('DELETE FROM sessions WHERE token_hash=? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=?)', previous, token),
    q('DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE expires<=unixepoch() LIMIT 100)'),
    q(`SELECT id,name,color FROM users WHERE id=${ACTIVE}`, token)
  );
  const results = await db.batch(steps);
  const user = results.at(-1).results[0];
  check(user, 'Sign-in code not recognized.', 401);
  return reply({ user, code }, 200, secret);
}

async function route(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const post = request.method === 'POST';
  check(post || request.method === 'GET', 'Method not allowed.', 405);
  check((!post && !origin) || origin === url.origin, 'Open this app directly to continue.', 403);
  const action = url.pathname.match(/^\/api\/([a-z]+)$/)?.[1];
  check(action && (['state', 'compare'].includes(action)) !== post, 'Unknown API route.', 404);
  const db = env.DB;
  const q = (sql, ...args) => db.prepare(sql).bind(...args);
  const cookie = request.headers.get('Cookie')?.split(/;\s*/).find(v => v.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const token = cookie && /^[a-f0-9]{64}$/.test(cookie) ? await hash('session', cookie) : '';
  if (action === 'compare') return compare(url,db,q,token);
  if (!post) return state(url, db, q, token);
  if (env.LIMITER && ['register', 'login', 'join','publish'].includes(action)) {
    const key = await hash('rate', request.headers.get('CF-Connecting-IP') || 'local');
    const { success } = await env.LIMITER.limit({ key });
    check(success, 'Too many attempts. Wait a minute and try again.', 429);
  }
  const b = await readBody(request,action==='publish'?128*1024:LIMIT);
  if (action === 'register' || action === 'login') return signIn(action, b, db, q, token);
  if (action === 'logout') {
    if (token) await q('DELETE FROM sessions WHERE token_hash=?', token).run();
    return reply({ ok: true }, 200, '');
  }

  const actor = token && await q(`SELECT id FROM users WHERE id=${ACTIVE}`, token).first();
  signedIn(actor);
  const uid = actor.id;
  // Never trust a submitted account ID for authorization. It is a precondition
  // that prevents stale tabs or queued taps from editing a newly signed-in user.
  check(uid === b.user, 'Your signed-in account changed. Refresh before saving.', 409);

  if (action === 'publish') return publish(db,q,token,uid,b);
  if (action === 'rotate') {
    const { code, digest } = await newCode(PRIVATE);
    const secret = hex(random(32)), next = await hash('session', secret);
    const [change] = await db.batch([
      q(`UPDATE users SET code_hash=? WHERE id=${ACTIVE}`, digest, token),
      q('INSERT INTO sessions(token_hash,user_id,expires) SELECT ?,id,unixepoch()+? FROM users WHERE code_hash=?',
        next, SESSION_SECONDS, digest),
      q(`DELETE FROM sessions WHERE user_id=${ACTIVE} AND token_hash<>?`, next, next)
    ]);
    signedIn(change.meta.changes);
    return reply({ code }, 200, secret);
  }
  if (action === 'profile') {
    const { name, color } = profile(b);
    signedIn((await q(`UPDATE users SET name=?,color=? WHERE id=${ACTIVE}`, name, color, token).run()).meta.changes);
    return reply();
  }
  if (action === 'create') {
    check(['family','friends'].includes(b.kind), 'Choose Family or Friends.');
    const group = { id: 'g_' + hex(random(16)), name: label(b.name, 60), kind: b.kind, ownerId: uid };
    const [created] = await db.batch([
      q(`INSERT INTO circles(id,name,kind,owner_id,created) SELECT ?,?,?,id,unixepoch() FROM users WHERE id=${ACTIVE}`,
        group.id, group.name, group.kind, token),
      q('INSERT INTO members(circle_id,user_id,joined) SELECT id,owner_id,unixepoch() FROM circles WHERE id=?', group.id)
    ]);
    signedIn(created.meta.changes);
    return reply({ group });
  }
  if (action === 'join') {
    const digest = await codeHash(b.code, INVITE);
    const [, result] = await db.batch([
      q(`INSERT INTO members(circle_id,user_id,joined)
         SELECT c.id,u.id,unixepoch() FROM circles c JOIN users u ON u.id=${ACTIVE}
         WHERE c.invite_hash=? AND c.invite_expiry>unixepoch() AND c.kind<>'private'
         ON CONFLICT(circle_id,user_id) DO NOTHING`, token, digest),
      q(`SELECT ${GROUP_FIELDS} FROM circles c JOIN members m ON m.circle_id=c.id
         WHERE c.invite_hash=? AND c.invite_expiry>unixepoch() AND m.user_id=${ACTIVE}`, digest, token)
    ]);
    check(result.results.length, 'This invite is invalid or expired. Ask the owner for a new one.', 404);
    return reply({ group: result.results[0] });
  }
  if (action === 'pick' || action === 'import') {
    const allowed = await accessProgram(q,token,b.festival,b.group);
    const id = b.group === '' ? uid : groupId(b.group);
    const list = action === 'import' ? b.acts : [b.act];
    check(Array.isArray(list) && list.length <= allowed.size && list.every(a => allowed.has(a)),
      'Choose only sets listed for this festival.');
    check(action === 'import' || typeof b.on === 'boolean', 'Choose whether to add or remove a set.');
    // All picks are per-member, per-circle, per-festival and per-set. Neither a
    // retry nor an import can replace someone else's list or erase other sets.
    const access = q(`SELECT user_id FROM members WHERE circle_id=? AND user_id=${ACTIVE}`, id, token);
    const write = action === 'pick' && !b.on
      ? q(`DELETE FROM picks WHERE circle_id=? AND user_id=${ACTIVE} AND festival=? AND act=?`, id, token, b.festival, b.act)
      : q(`INSERT INTO picks(circle_id,user_id,festival,act)
           SELECT m.circle_id,m.user_id,?,a.value FROM members m CROSS JOIN json_each(?) a
           WHERE m.circle_id=? AND m.user_id=${ACTIVE}
           ON CONFLICT(circle_id,user_id,festival,act) DO NOTHING`, b.festival, JSON.stringify(list), id, token);
    const [member] = await db.batch([access, write]);
    isMember(member.results.length);
    return reply();
  }

  check(['invite','revoke','leave','remove','delete'].includes(action), 'Unknown API route.', 404);
  const group = groupId(b.group);
  const owned = `id=? AND owner_id=${ACTIVE} AND kind<>'private'`;
  if (action === 'invite' || action === 'revoke') {
    const issued = action === 'invite' ? await newCode(INVITE) : null;
    const expiry = issued ? Math.floor(Date.now()/1000) + INVITE_SECONDS : null;
    const result = await q(`UPDATE circles SET invite_hash=?,invite_expiry=? WHERE ${owned}`,
      issued?.digest ?? null, expiry, group, token).run();
    isOwner(result.meta.changes);
    return issued ? reply({ code: issued.code, expiresAt: new Date(expiry * 1000).toISOString() }) : reply();
  }
  if (action === 'leave') {
    const result = await q(`DELETE FROM members WHERE circle_id=? AND user_id=${ACTIVE}
      AND EXISTS(SELECT 1 FROM circles WHERE id=? AND owner_id<>? AND kind<>'private')`, group, token, group, uid).run();
    check(result.meta.changes, 'Only non-owner members can leave a group.', 403);
    return reply();
  }
  if (action === 'remove') {
    check(typeof b.member === 'string' && /^u_[a-f0-9]{32}$/.test(b.member) && b.member !== uid, 'Choose another group member.');
    // Revoke the outstanding shared link in the same transaction so it cannot
    // immediately restore the removed member's access.
    const [revoked, removed] = await db.batch([
      q(`UPDATE circles SET invite_hash=NULL,invite_expiry=NULL WHERE ${owned}
         AND EXISTS(SELECT 1 FROM members WHERE circle_id=? AND user_id=?)`, group, token, group, b.member),
      q(`DELETE FROM members WHERE circle_id=? AND user_id=? AND EXISTS(SELECT 1 FROM circles WHERE ${owned})`,
        group, b.member, group, token)
    ]);
    isOwner(revoked.meta.changes && removed.meta.changes);
    return reply();
  }
  check(typeof b.confirm === 'string' && b.confirm.length > 0, 'Type the group name to delete it.');
  const result = await q(`DELETE FROM circles WHERE ${owned} AND name=?`, group, token, b.confirm).run();
  check(result.meta.changes, 'Only the owner can delete a group by typing its exact name.', 403);
  return reply();
}

export async function api(request, env) {
  try { return await route(request, env); }
  catch (error) {
    if (error instanceof Problem) return reply({ error: error.message }, error.status);
    // Never echo SQL, credentials, request bodies or private names into logs.
    console.error(JSON.stringify({ event: 'festival_api_error', type: error?.name || 'UnexpectedError' }));
    return reply({ error: 'Could not reach your saved data. Please try again.' }, 503);
  }
}
