import test from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../src/server.js';

test('API: valid, invalid and batch requests', async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const body = { settlement: '2026-12-05', maturity: '2031-12-05', couponRate: 0.08, frequency: 2, dayCount: '30/360', yield: 0.08 };
  const post = (b) => fetch(`${base}/api/price`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const ok = await post(body); assert.equal(ok.status, 200);
  assert.ok(Math.abs((await ok.json()).cleanPrice - 100) < 1e-9);
  assert.equal((await post({ ...body, frequency: 7 })).status, 400);
  const batch = await (await post([body, { ...body, maturity: '2020-01-01' }])).json();
  assert.ok(batch[0].cleanPrice && batch[1].error);
  assert.equal((await fetch(`${base}/api/price`)).status, 405);
  assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
  server.close();
});
