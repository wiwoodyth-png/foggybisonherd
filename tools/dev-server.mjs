// Local copy of the app with a fake, in-memory Firebase behind it.
// The page is served with FB_URL pointed at this server, so nothing you do
// here can touch the live database. No npm install needed: node tools/dev-server.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FB_URL_LINE = /const FB_URL = 'https:\/\/[^']+'/;

export async function startServer({ port = 0, app = '.', data = null } = {}) {
  const dir = path.join(ROOT, app);
  const state = { data, writes: [], failReads: false, failWrites: false, omitTag: false, conflicts: 0, rejected: 0 };
  let revision = 0;
  const tag = () => state.data===null ? '"null_etag"' : '"local-' + revision + '"';
  const streams = new Set();
  const event = (type, body) => `event: ${type}\ndata: ${JSON.stringify(body)}\n\n`;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname.endsWith('.json') && url.pathname.startsWith('/fake-firebase/')) {
      if (req.headers.accept === 'text/event-stream') {
        if (state.failReads) { res.writeHead(503).end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
        res.write(event('put', { path: '/', data: state.data }));
        streams.add(res);
        req.on('close', () => streams.delete(res));
        return;
      }
      if (req.method === 'PUT') {
        let body = '';
        for await (const chunk of req) body += chunk;
        if(state.failWrites){ res.writeHead(503).end(); return; }
        if(!req.headers['if-match']){ state.rejected++; res.writeHead(428).end(); return; }
        if(req.headers['if-match'] !== tag()){
          state.conflicts++;
          res.writeHead(412, {'Content-Type':'application/json', 'ETag':tag()}).end(JSON.stringify(state.data));
          return;
        }
        const value = JSON.parse(body);
        // Real Firebase drops empty arrays and objects, so copy that behavior.
        for (const id of Object.keys(value.picks || {})) if (!value.picks[id].length) delete value.picks[id];
        state.writes.push(value);
        setData(value);
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
        return;
      }
      if (state.failReads) { res.writeHead(503).end('unavailable'); return; }
      const headers = { 'Content-Type': 'application/json' };
      if(!state.omitTag && req.headers['x-firebase-etag']==='true') headers.ETag=tag();
      res.writeHead(200, headers).end(JSON.stringify(state.data));
      return;
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      const html = await readFile(path.join(dir, 'index.html'), 'utf8');
      if (!FB_URL_LINE.test(html)) {
        // Refuse to serve rather than risk pointing at the live database.
        res.writeHead(500).end('Could not find the FB_URL line, so the page was not served. Update FB_URL_LINE in tools/dev-server.mjs.');
        return;
      }
      const local = html.replace(FB_URL_LINE, `const FB_URL = 'http://localhost:${server.address().port}/fake-firebase'`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(local);
      return;
    }
    if (url.pathname === '/map.jpg') {
      res.writeHead(200, { 'Content-Type': 'image/jpeg' }).end(await readFile(path.join(dir, 'map.jpg')));
      return;
    }
    res.writeHead(404).end();
  });

  function setData(value) {
    revision++;
    state.data = value;
    for (const s of streams) s.write(event('put', { path: '/', data: value }));
  }

  await new Promise((ok, fail) => server.once('error', fail).listen(port, 'localhost', ok));
  return {
    url: `http://localhost:${server.address().port}/`,
    state,
    setData,
    close: () => { for (const s of streams) s.end(); server.closeAllConnections(); server.close(); },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--app');
  const s = await startServer({ port: Number(process.env.PORT) || 8080, app: i > 0 ? process.argv[i + 1] : '.' });
  console.log(`Open ${s.url} (fake database, resets when you stop this with Ctrl+C)`);
}
