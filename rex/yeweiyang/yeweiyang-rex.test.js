'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'yeweiyang-rex.js'), 'utf8');
const listItem = { id: 101, caption: '测试条目\n#标签', views: 10, duration: 120, vip: 1, r2: '/test.m3u8', medias: [{ fileid: 'abc' }, { fileid: 'def' }] };
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer,
  Widget: { http: { async get(url) {
    if (url.includes('/getVideoById')) return { statusCode: 200, data: { id: 101, caption: listItem.caption, duration: 120, views: 10, vip: 1, r2: '/test.m3u8', medias: listItem.medias } };
    if (url.includes('/search')) return { statusCode: 200, data: [listItem] };
    return { statusCode: 200, data: [listItem] };
  } } }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'yeweiyang-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.yeweiyang.rex');
  assert.equal(meta.version, '0.1.1');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);

  const latest = await sandbox.loadLatest({ page: '1' });
  assert.equal(latest.length, 1);
  assert.equal(latest[0].title, '测试条目');
  assert.equal(latest[0].link, 'ywy:101');
  assert.equal(latest[0].duration, 120);
  assert.match(latest[0].posterPath, /\/miniapp\/abc\.tb\.jpg$/);

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);

  const detail = await sandbox.loadDetail('ywy:101');
  assert.equal(detail.title, '测试条目');
  assert.equal(detail.videoUrl, 'https://s1.52ywy.com/test.m3u8');
  assert.equal(detail.backdropPaths.length, 2);
  assert.equal(detail.episodeItems.length, 1);

  const resources = await sandbox.loadResource({ link: 'ywy:101' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '线路一');
  assert.equal(resources[0].url, 'https://s1.52ywy.com/test.m3u8');

  process.stdout.write('PASS yeweiyang-rex offline tests\n');
})().catch(error => {
  try { fs.writeFileSync(path.join(__dirname, 'yeweiyang-rex.test.err'), String(error && error.stack || error)); } catch (e) {}
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
