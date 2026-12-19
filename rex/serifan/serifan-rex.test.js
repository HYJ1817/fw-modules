'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'serifan-rex.js'), 'utf8');
const item = (id, title) => ({ id, title, desc: '测试简介', playTime: 120, payType: 2, price: 100 });
const fixtures = {
  '/api/app/login/guest': { code: 200, hash: false, data: { token: 'guest-token' } },
  '/api/app/media/video/list': { code: 200, hash: false, data: { mediaList: [item(101, '条目甲'), item(102, '条目乙')] } },
  '/api/app/search/details': { code: 200, hash: false, data: { mediaList: [item(103, '搜索结果')] } },
  '/api/app/media/play': { code: 200, hash: false, data: {
    mediaInfo: { id: 101, title: '条目甲', desc: '测试简介', playTime: 120, videoUrl: 'v3/test.m3u8' },
    lines: [{ id: 1, name: '线路一' }, { id: 2, name: '线路二' }, { id: 3, name: '海外线路' }]
  } }
};
const calls = [];
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, escape, unescape, TextDecoder, TextEncoder, Uint8Array,
  Widget: { http: { async post(url, body, options) {
    const p = new URL(url).pathname;
    calls.push({ p, body, headers: options && options.headers });
    return { statusCode: 200, data: fixtures[p] };
  } } }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'serifan-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.serifan.rex');
  assert.equal(meta.version, '0.1.0');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);
  assert.equal(meta.modules.filter(x => x.type === 'stream').length, 1);

  const latest = await sandbox.loadLatest({ page: '1' });
  assert.equal(latest.length, 2);
  assert.equal(latest[0].title, '条目甲');
  assert.equal(latest[0].link, 'slf:101');
  assert.equal(latest[0].duration, 120);

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'slf:103');

  const detail = await sandbox.loadDetail('slf:101');
  assert.equal(detail.title, '条目甲');
  assert.match(detail.videoUrl, /\/api\/app\/media\/h5\/m3u8\/v3\/test\.m3u8\?token=/);
  assert.match(detail.videoUrl, /&line=1$/);
  assert.equal(detail.episodeItems.length, 1);

  const resources = await sandbox.loadResource({ link: 'slf:101' });
  assert.equal(resources.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(resources.map(x => x.name))), ['线路一', '线路二', '海外线路']);
  assert.match(resources[2].url, /&line=3$/);

  const login = calls.find(x => x.p === '/api/app/login/guest');
  assert.ok(login.headers['x-api-key'].includes('sign='));
  const list = calls.find(x => x.p === '/api/app/media/video/list');
  const body = JSON.parse(list.body);
  assert.equal(body.mediaType, 1);
  assert.equal(body.pageNum, 1);

  const hmac = vm.runInContext("slfHmacSha1Hex('k','m')", sandbox);
  const crypto = require('node:crypto');
  assert.equal(hmac, crypto.createHmac('sha1', 'k').update('m').digest('hex'));
  process.stdout.write('PASS serifan-rex offline tests\n');
})().catch(error => { process.stderr.write(String(error && error.stack || error) + '\n'); process.exit(1); });
