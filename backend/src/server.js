// Zero-dependency API server for Render. POST /api/price, GET /api/health.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { priceBond } from './engine/pricing.js';

const ORIGIN = process.env.CORS_ORIGIN || '*';
const CORS = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', ...CORS }); res.end(JSON.stringify(obj)); };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1e6) { reject(new Error('Body too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || 'null')); } catch { reject(new Error('Body is not valid JSON.')); } });
  });
}

export function handle(body) {
  if (Array.isArray(body)) {
    if (body.length > 1000) return [400, { error: 'Batch limit is 1000 bonds.' }];
    return [200, body.map((b) => { try { return priceBond(b, { curve: false }); } catch (e) { return { error: e.message }; } })];
  }
  try { return [200, priceBond(body)]; } catch (e) { return e.validation ? [400, { error: e.message }] : [500, { error: 'Pricing failed.' }]; }
}

export const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (pathname === '/') return send(res, 200, { service: 'yubi-bond-pricing', endpoints: ['POST /api/price', 'GET /api/health'] });
  if (pathname === '/api/health') return send(res, 200, { ok: true });
  if (pathname === '/api/price') {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    try { const [code, out] = handle(await readBody(req)); return send(res, code, out); } catch (e) { return send(res, 400, { error: e.message }); }
  }
  return send(res, 404, { error: 'Not found.' });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Listening on ${port}`));
}
