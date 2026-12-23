// The offline cache is public assets only. No account or API responses.
const version='herd-v2-__BUILD_HASH__';
const files=['/','/index.html','/app.mjs','/catalog.mjs','/style.css','/bison.svg','/park.svg','/map.jpg','/manifest.webmanifest','/anton.woff2','/dm.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('herd-v2-')&&k!==version)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!files.includes(url.pathname))return;
  e.respondWith(caches.open(version).then(c=>c.match(url.pathname)).then(r=>r||fetch(e.request)));
});
