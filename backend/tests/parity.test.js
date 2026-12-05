import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The frontend keeps a copy of the engine for its offline fallback. It must never drift.
const FRONT = new URL('../../frontend/src/', import.meta.url);
const BACK = new URL('../src/', import.meta.url);
test('frontend engine copy is identical to backend engine', { skip: !fs.existsSync(FRONT) }, () => {
  for (const f of ['engine/daycount.js', 'engine/schedule.js', 'engine/pricing.js', 'data/samples.js']) {
    assert.equal(fs.readFileSync(new URL(f, FRONT), 'utf8'), fs.readFileSync(new URL(f, BACK), 'utf8'), f);
  }
});
