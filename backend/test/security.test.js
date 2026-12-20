import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

process.env.JWT_SECRET = 'x'.repeat(32);
const { validTelegramSecret } = await import('../src/routes/webhookRoutes.js');
const { rateLimit } = await import('../src/middleware/rateLimit.js');

test('server refuses to start without a strong JWT_SECRET', () => {
  const r = spawnSync(process.execPath, ['-e', "import('./src/config/env.js')"], {
    env: { PATH: process.env.PATH, JWT_SECRET: 'short' }, encoding: 'utf8',
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /JWT_SECRET must be set/);
});

test('telegram webhook secret is checked when configured', () => {
  assert.equal(validTelegramSecret('abc', 'abc'), true);
  assert.equal(validTelegramSecret('abd', 'abc'), false);
  assert.equal(validTelegramSecret(undefined, 'abc'), false);
  assert.equal(validTelegramSecret(undefined, undefined), true);
});

test('rate limit blocks after the limit', () => {
  const mw = rateLimit({ limit: 2, windowMs: 60000 });
  let status = 200, passed = 0;
  const res = { set() {}, status(s) { status = s; return { json() {} }; } };
  for (let i = 0; i < 3; i++) mw({ ip: '1.2.3.4' }, res, () => passed++);
  assert.equal(passed, 2);
  assert.equal(status, 429);
});
