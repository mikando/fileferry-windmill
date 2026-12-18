import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { main as share } from '../f/fileferry/share_file.ts';
import { main as credits } from '../f/fileferry/get_credits.ts';

const connection = { token: 'fake-user-token' };
const base = 'https://demo.ephemeral-files.appcache.net/v1/files/';
const gateway = 'https://gateway.ephemeral-files.appcache.net/v1/files/';
const bytes = Buffer.from([0, 255, 31, 128, 64]);
const encoded = bytes.toString('base64');
const ticket = {
  objectId: 'opaque-id', satelliteToken: 'fake-satellite-token',
  satelliteUriToUploadParts: base + 'part', satelliteUriToCalculateHash: base + 'hash',
  satelliteUriToFinishUpload: base + 'finish',
};

function simulate(t, { invalidHash = false, reservation = ticket, link } = {}) {
  const parts = [];
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, init, body });
    const ok = fields => Response.json({ success: true, ...fields });
    switch (url) {
      case gateway + 'reserve': return ok(reservation);
      case base + 'part': parts.push(Buffer.from(body.data, 'base64')); return ok({});
      case base + 'hash': return ok({ hash: invalidHash ? 'wrong' :
        createHash('sha256').update(Buffer.concat(parts)).digest('hex') });
      case base + 'finish': return ok({ downloadUri: link ?? base + 'download?id=opaque-id' });
      default: throw new Error('Unexpected request');
    }
  });
  return { parts, calls };
}

test('binary input, branding, key isolation and minimal result', async t => {
  const { calls, parts } = simulate(t);
  const result = await share(connection, encoded, 'binary.bin', 1, false, '  ');
  assert.deepEqual(Buffer.concat(parts), bytes);
  assert.deepEqual(calls[0].body, { fileName: 'binary.bin', length: 5, daysToExpire: 1, whiteLabelId: 'FileFerry' });
  assert.deepEqual(result, { downloadUrl: base + 'download?id=opaque-id', fileName: 'binary.bin', fileSize: 5, keepForDays: 1 });
  calls.forEach(({ init }, i) => {
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers['X-Api-Key'], i ? ticket.satelliteToken : connection.token);
  });
});

test('unmodified bytes across Base64 chunk boundaries and optional fields', async t => {
  const { calls, parts } = simulate(t);
  const large = Buffer.alloc(7 * 1024 * 1024 + 7, 213);
  await share(connection, 'data:application/octet-stream;base64,' + large.toString('base64'),
    'report.bin', 365, true, 'demo-pass', 'https://example.org/logo.svg');
  assert.deepEqual(Buffer.concat(parts), large);
  assert.deepEqual(calls.slice(1, 4).map(c => c.body.offset), [0, 3145728, 6291456]);
  assert.equal(calls[0].body.whiteLabelId, undefined);
  assert.equal(calls[0].body.logoUri, 'https://example.org/logo.svg');
  assert.equal(calls[0].body.password, 'demo-pass');
  assert.equal(calls[0].body.daysToExpire, 365);
});

test('bad file, name, lifetime, secret reuse and invalid logo fail before reservation', async t => {
  const { calls } = simulate(t);
  for (const args of [['', 'a'], ['https://example.org/a', 'a'], ['AA=A', 'a'], [encoded, '../a'],
    [encoded, 'a', 0], [encoded, 'a', 366], [encoded, 'a', 1.2], [encoded, 'a', 1, false, connection.token],
    [encoded, 'a', 1, false, '', 'http://example.org/logo.svg']]) {
    await assert.rejects(share(connection, ...args));
  }
  assert.equal(calls.length, 0);
});

test('invalid destination and mismatched satellite endpoints stop at reservation', async t => {
  const reservation = { ...ticket, satelliteUriToUploadParts: 'https://example.org/v1/files/part' };
  const { calls } = simulate(t, { reservation });
  await assert.rejects(share(connection, encoded, 'a'), /destination/);
  Object.assign(reservation, ticket, { satelliteUriToFinishUpload: 'https://example.org/finish' });
  await assert.rejects(share(connection, encoded, 'a'), /Mismatched/);
  assert.equal(calls.length, 2);
});

test('digest mismatch prevents publication', async t => {
  const { calls } = simulate(t, { invalidHash: true });
  await assert.rejects(share(connection, encoded, 'a'), /SHA-256/);
  assert.equal(calls.at(-1).url, base + 'hash');
});

test('untrusted final link is rejected', async t => {
  simulate(t, { link: 'https://example.org/download' });
  await assert.rejects(share(connection, encoded, 'a'), /unexpected download/);
});

test('errors never echo response bodies, tokens or network diagnostics', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(connection.token, { status: 401 }));
  await assert.rejects(share(connection, encoded, 'a'), /^Error: File reservation denied\./);
  await assert.rejects(credits(connection), /^Error: FileFerry credit check failed \(HTTP 401\)/);
  mock.mock.mockImplementation(async () => { throw new Error(connection.token); });
  await assert.rejects(share(connection, encoded, 'a'), { message: 'File reservation failed. Check network access to FileFerry.' });
});

test('credits returns only verified nonnegative balances', async t => {
  const values = { remainingStorageByteDays: 42, remainingBandwidthBytes: 0 };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, ...values, private: 'hidden' }));
  assert.deepEqual(await credits(connection), values);
  values.remainingBandwidthBytes = -1;
  await assert.rejects(credits(connection), /balance/);
});
