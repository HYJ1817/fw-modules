'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'zukong-rex.js'), 'utf8');
const items = [{ id: 101, title: '测试条目', info: '测试简介', thumbnail: 'https://img.invalid/a.jpg', gold: 0, play_time: '12:34' }];
let paid = false;
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, escape, unescape, TextDecoder, TextEncoder, Uint8Array,
  Widget: { http: {
    async post(url) {
      if (url.includes('/appInit/')) return { statusCode: 200, data: { Code: 200, Data: { user_id: 1, username: 'guest' } } };
      if (url.includes('/login/')) return { statusCode: 200, data: { Code: 200, Data: { token: 'token', member_id: 1 } } };
      if (url.includes('/detail/')) return { statusCode: 200, data: { Code: 200, Data: {
        price: paid ? 10 : 0, alreadyBuy: 0,
        videoInfo: { id: 101, title: '测试条目', info: '测试简介', thumbnail: 'https://img.invalid/a.jpg', gold: paid ? 10 : 0 }
      } } };
      if (url.includes('/searchVideo/')) return { statusCode: 200, data: { Code: 200, Data: { video: items } } };
      return { statusCode: 200, data: { Code: 200, Data: { list: items } } };
    },
    async get() { return { statusCode: 200, data: { Code: 200, Data: { list: items } } }; }
  } }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'zukong-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.zukong.rex');
  assert.equal(meta.version, '0.1.0');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);

  const hot = await sandbox.loadHot({ page: '1' });
  assert.equal(hot.length, 1);
  assert.equal(hot[0].title, '测试条目');
  assert.equal(hot[0].link, 'zk:101');
  assert.equal(hot[0].duration, 754);
  assert.match(hot[0].posterPath, /^https:\/\/img\.invalid\//);

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);

  const detail = await sandbox.loadDetail('zk:101');
  assert.equal(detail.title, '测试条目');
  assert.match(detail.videoUrl, /\/getVideoStream\/appkey\/.+\/stream\/index\.m3u8\?/);
  assert.equal(detail.episodeItems.length, 1);

  const resources = await sandbox.loadResource({ link: 'zk:101' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '线路一');
  assert.match(resources[0].url, /video_id=101/);
  assert.equal(resources[0].customHeaders.Referer, 'https://ios.zks03.cc/');

  paid = true;
  await assert.rejects(sandbox.loadResource({ link: 'zk:101' }), /请先在官网解锁/);
  process.stdout.write('PASS zukong-rex offline tests\n');
})().catch(error => {
  try { fs.writeFileSync(path.join(__dirname, 'zukong-rex.test.err'), String(error && error.stack || error)); } catch (e) {}
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
