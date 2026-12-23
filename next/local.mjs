// Local only. A fresh temporary database is used for every start().
import { build } from './build.mjs';
import { makeDB } from './tests/d1.mjs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

build({ partial: true });
const { default: gateway } = await import('./gateway.mjs');

export async function start({ port = 0 } = {}) {
  const DB = makeDB();
  const server = createServer(async (req, res) => {
    try {
      const host = req.headers.host;
      const current = server.address().port;
      if (![ '127.0.0.1:' + current, 'localhost:' + current ].includes(host) || !req.url.startsWith('/')) {
        res.writeHead(400).end();
        return;
      }
      const init = { method: req.method, headers: req.headers };
      if (!['GET', 'HEAD'].includes(req.method)) {
        init.body = Readable.toWeb(req);
        init.duplex = 'half';
      }
      const request = new Request('http://' + host + req.url, init);
      const response = await gateway.fetch(request, { DB });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!res.headersSent) res.writeHead(500, { 'Cache-Control': 'no-store' });
      res.end();
    }
  });
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
  } catch (error) { DB.close(); throw error; }
  let closed = false;
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    async close() {
      if (closed) return;
      closed = true;
      await new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
      });
      DB.close();
    }
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await start({ port: Number(process.env.PORT || 8190) });
  console.log('Open ' + server.url + ' (temporary local database, resets on exit).');
  process.once('SIGINT', () => server.close());
  process.once('SIGTERM', () => server.close());
}
