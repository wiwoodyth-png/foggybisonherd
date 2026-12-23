// Worker entry. Upload this module with worker.mjs, catalog.mjs and assets.generated.mjs.
import assets from './assets.generated.mjs';
import { api } from './worker.mjs';

const policy = [
  "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "script-src 'self'", "script-src-attr 'none'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self'", "font-src 'self'", "connect-src 'self'", "worker-src 'self'",
  "manifest-src 'self'", "form-action 'self'"
].join('; ');

function binaryBody(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const data = atob(text);
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
  return bytes;
}

function file(request, path) {
  const headers = {
    'Content-Security-Policy': policy,
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cache-Control': 'no-store'
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }
  const asset = Object.hasOwn(assets, path) && assets[path];
  if (!asset) return new Response(null, { status: 404, headers });
  headers['Content-Type'] = asset.type;
  headers['Cache-Control'] = 'no-cache';
  headers.ETag = asset.etag;
  if (request.headers.get('If-None-Match') === asset.etag) {
    return new Response(null, { status: 304, headers });
  }
  if (request.method === 'HEAD') return new Response(null, { headers });
  return new Response(asset.binary ? binaryBody(asset.body) : asset.body, { headers });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) return api(request, env);
    return file(request, path);
  }
};
