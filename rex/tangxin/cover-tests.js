/* Offline, synthetic-only checks: node cover-tests.js. No media or guest data. */
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const C = require('./vendor/crypto-js.min.js');
let now = 1800000000000;
const context = { CryptoJS: C, Uint8Array, ArrayBuffer, Promise, setTimeout, clearTimeout,
  Date: class extends Date { static now() { return now; } } };
vm.createContext(context);
vm.runInContext('(function(){' + fs.readFileSync(__dirname + '/cover-core.js', 'utf8') + ';this.coverFactory=TxCoverCore;}).call(this)', context);
const factory = context.coverFactory;
let count = 0;
function ok(v) { assert.ok(v); count++; }
function bad(fn) { assert.throws(fn); count++; }
const samples = [
  ['image/jpeg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAADAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDxGiiitjI//9k='],
  ['image/png', 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGPkEpFjYGBgYmBgQFAABLQAQr8+USQAAAAASUVORK5CYII='],
  ['image/webp', 'UklGRi4AAABXRUJQVlA4ICIAAABwAQCdASoCAAMAAUAmJZQCdAFAAAD+/DeBV/fU6D4r4AAA'],
  ['image/webp', 'UklGRh4AAABXRUJQVlA4TBEAAAAvAYAAEAdQiirUo3+BiOh/AAA='],
  ['image/webp', 'UklGRlAAAABXRUJQVlA4WAoAAAAQAAAAAQAAAgAAQUxQSAcAAAAAf39/f39/AFZQOCAiAAAAcAEAnQEqAgADAAFAJiWUAnQBQAAA/vw3gVf31Og+K+AAAA==']
].map(([mime, s]) => [mime, Buffer.from(s, 'base64')]);
const memory = new Map(), prefs = {
  valueForKey(k) { ok(k === 'tx-rex-cover-key-v1'); return memory.get(k); },
  setValueForKey(v, k) { memory.set(k, v); return true; }
};
let calls = 0, mode = 'ok', current;
const key = '0123456789abcdef'; // Test-only, not an upstream key.
function enc(a, padding = C.pad.Pkcs7) {
  return Buffer.from(C.AES.encrypt(C.lib.WordArray.create(a), C.enc.Utf8.parse(key), { mode: C.mode.ECB, padding }).ciphertext.toString(), 'hex');
}
const core = factory.create({ prefs, timeoutMs: 8, fetch: async req => {
  calls++;
  ok(req.opts.redirection === false && req.opts['auto-cookie'] === false && req.opts['skip-cert-verify'] === false);
  ok(Object.keys(req.headers).length === 1 && req.method === 'GET');
  if (mode === 'timeout') return new Promise(() => {});
  if (mode === 'throw') throw Error('private upstream text must not escape');
  if (mode === 'redirect') return { statusCode: 302, bodyBytes: current };
  if (mode === 'final-url') return { statusCode: 200, url: 'http://127.0.0.1/', bodyBytes: current };
  if (mode === 'oversize') return { statusCode: 200, headers: { 'Content-Length': '99999999' }, bodyBytes: current };
  if (mode === 'text') return { statusCode: 200, body: 'not bytes' };
  return { statusCode: 200, bodyBytes: current };
} });
const origin = 'https://d22i72z1otaemb.cloudfront.net', path = '/synthetic/cover.bnc';
const source = origin + path;
function request(url) { return { method: 'GET', url }; }
(async function () {
  const ttl = 24 * 60 * 60 * 1000;
  for (const t of [undefined, null, 'invalid', String(now), true, [], {}, 0, -1, now + 1, now - ttl, now - ttl - 1]) {
    let saved = JSON.stringify({ v: 1, key, t }), writes = 0;
    const cached = factory.create({ prefs: {
      valueForKey() { return saved; },
      setValueForKey(value) { saved = value; writes++; return true; }
    } });
    ok(cached.hasKey() && !cached.isFresh());
    // Even an unchanged key must repair a legacy, invalid, future or expired timestamp.
    ok(cached.setSystem({ img_key: key }) && cached.isFresh());
    ok(JSON.parse(saved).t === now && JSON.parse(saved).key === key && writes === 1);
  }
  for (const t of [now, now - 1, now - ttl + 1]) {
    const saved = JSON.stringify({ v: 1, key, t });
    let writes = 0;
    const cached = factory.create({ prefs: {
      valueForKey() { return saved; },
      setValueForKey() { writes++; return true; }
    } });
    ok(cached.isFresh());
    ok(cached.setSystem({ img_key: key }) && writes === 0);
    now += ttl;
    ok(!cached.isFresh());
    now -= ttl;
  }
  ok(core.url(source) === '' && calls === 0 && !core.hasKey());
  ok(!core.setSystem({ img_key: 'bad' }));
  ok(core.setSystem({ img_key: key }) && core.hasKey());
  const url = core.url(source);
  ok(url.startsWith('https://txscript.pages.dev/tx-rex/v1/cover?t=') && calls === 0);
  for (const [mime, bytes] of samples) {
    const info = core.inspect(bytes);
    ok(info.mime === mime && info.width === 2 && info.height === 3);
    const encrypted = enc(bytes), out = core.decrypt(encrypted, key);
    ok(Buffer.from(out.bytes).equals(bytes));
    current = encrypted;
    const response = await core.handle(request(url));
    ok(response.status === 'HTTP/1.1 200 OK' && response.headers['Content-Type'] === mime);
    ok(response.bodyBytes instanceof ArrayBuffer && Buffer.from(response.bodyBytes).equals(bytes));
    ok(!('Content-Length' in response.headers) && !('Content-Encoding' in response.headers));
    bad(() => core.inspect(bytes.subarray(0, 20)));
  }
  for (const u of [
    '/relative.bnc', '//d22i72z1otaemb.cloudfront.net/a.bnc',
    'http://d22i72z1otaemb.cloudfront.net/a.bnc', 'https://127.0.0.1/a.bnc',
    'https://[::1]/a.bnc', 'https://localhost/a.bnc', 'https://2130706433/a.bnc',
    'https://0x7f000001/a.bnc', 'https://evil.cloudfront.net/a.bnc',
    'https://d22i72z1otaemb.cloudfront.net.evil/a.bnc',
    'https://user@d22i72z1otaemb.cloudfront.net/a.bnc', origin + ':443/a.bnc',
    origin + '/a/../b.bnc', origin + '//a.bnc', origin + '/%2e%2e/a.bnc',
    origin + '/a.bnc?q=x', origin + '/a.bnc#x', origin + '/a\\b.bnc',
    origin + '/a.html', origin + '/' + 'x'.repeat(513) + '.bnc'
  ]) ok(core.url(u) === '');
  const before = calls;
  for (const suffix of ['', '&url=https://127.0.0.1/', '#x', '&t=x', '=']) {
    const r = await core.handle(request(suffix ? url + suffix : url.split('?')[0]));
    ok(r.status.startsWith('HTTP/1.1 400'));
  }
  const arbitrary = Buffer.from('0:/../private.bnc').toString('base64url');
  ok((await core.handle(request(url.split('?')[0] + '?t=' + arbitrary))).status.includes('400'));
  ok((await core.handle({ method: 'POST', url })).status.includes('405'));
  ok(calls === before);
  for (const m of ['throw', 'redirect', 'final-url', 'oversize', 'text', 'timeout']) {
    mode = m;
    const r = await core.handle(request(url));
    ok(r.status.includes(m === 'timeout' ? '504' : '502') && r.body === '' && !r.bodyBytes);
  }
  mode = 'ok'; current = samples[1][1];
  const plain = await core.handle(request(core.url(origin + '/synthetic/cover.png')));
  ok(plain.headers['Content-Type'] === 'image/png');
  bad(() => core.decrypt(Buffer.alloc(16), key));
  bad(() => core.decrypt(Buffer.alloc(17), key));
  bad(() => core.decrypt(enc(samples[0][1]), 'fedcba9876543210'));
  bad(() => core.inspect(Buffer.from('<html>upstream error</html>')));
  bad(() => core.inspect(Buffer.alloc(3 * 1024 * 1024 + 1)));
  const giant = Buffer.from(samples[1][1]); giant.writeUInt32BE(100000, 16);
  bad(() => core.inspect(giant));
  const invalidPadding = Buffer.alloc(32, 0); invalidPadding[31] = 2;
  bad(() => core.decrypt(enc(invalidPadding, C.pad.NoPadding), key));
  const restarted = factory.create({ prefs, fetch() { throw Error('unexpected network'); } });
  ok(restarted.url(source) === url && calls > 0);
  console.log('PASS: ' + count + ' assertions; JPG, PNG, VP8, VP8L, VP8X; no network');
})().catch(() => { console.error('FAIL: cover adapter assertion'); process.exitCode = 1; });
