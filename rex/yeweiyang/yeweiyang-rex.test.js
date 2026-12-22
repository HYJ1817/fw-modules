'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'yeweiyang-rex.js'), 'utf8');
const listItem = { id: 101, caption: '测试条目\n#标签', views: 10, duration: 120, vip: 1, r2: '/test.m3u8', medias: [{ fileid: 'abc' }, { fileid: 'def' }] };
const store = Object.create(null);
const calls = [];
let failAll = false;
let failPrimaryDetail = false;
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer,
  Widget: {
    storage: {
      get: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
      set: (k, v) => { store[k] = v; }
    },
    http: { async get(url) {
      calls.push(url);
      if (failAll) throw new Error('HTTP 503: service unavailable');
      if (url.includes('/getVideoById')) {
        if (failPrimaryDetail) throw new Error('HTTP 404: not found');
        return { statusCode: 200, data: { id: 101, caption: listItem.caption, duration: 120, views: 10, vip: 1, r2: '/test.m3u8', medias: listItem.medias } };
      }
      if (url.includes('/videoDetail/getVideo')) {
        return { statusCode: 200, data: { data: [{ id: 102, caption: '备选详情', duration: 90, views: 12000, r2: '/alt.m3u8', medias: listItem.medias }] } };
      }
      if (url.includes('/search')) return { statusCode: 200, data: [listItem] };
      return { statusCode: 200, data: [listItem] };
    } }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'yeweiyang-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.yeweiyang.rex');
  assert.equal(meta.version, '0.2.0');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);

  const latest = await sandbox.loadLatest({ page: '1' });
  assert.equal(latest.length, 1);
  assert.equal(latest[0].title, '测试条目');
  assert.equal(latest[0].link, 'ywy:101');
  assert.equal(latest[0].duration, 120);
  assert.equal(latest[0].subtitle, '播放 10'); // 不再展示伪 VIP 标记
  assert.match(latest[0].posterPath, /\/miniapp\/abc\.tb\.jpg$/);

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);

  const detail = await sandbox.loadDetail('ywy:101');
  assert.equal(detail.title, '测试条目');
  assert.equal(detail.videoUrl, 'https://s1.52ywy.com/test.m3u8');
  assert.equal(detail.backdropPaths.length, 2);
  assert.equal(detail.episodeItems.length, 1);
  assert.equal(detail.customHeaders.Accept, undefined);
  assert.equal(detail.customHeaders['Accept-Encoding'], undefined);

  const beforeRes = calls.length;
  const resources = await sandbox.loadResource({ link: 'ywy:101', playerType: 'system' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '线路一');
  assert.equal(resources[0].url, 'https://s1.52ywy.com/test.m3u8');
  assert.equal(resources[0].description, '02:00');
  assert.equal(resources[0].playerType, 'system');
  assert.equal(resources[0].customHeaders.Accept, undefined);
  // loadResource 命中详情缓存，不重复请求 getVideoById
  assert.equal(calls.length, beforeRes);

  // 聚合播放不得劫持 TMDB 数字 ID 或其他模块链接
  const beforeForeign = calls.length;
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: '550', type: 'movie', tmdbId: '550' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: 'ha:101', link: 'ha:101' }))), []);
  assert.equal(calls.length, beforeForeign);

  // 主详情接口报错时回退到 videoDetail/getVideo
  failPrimaryDetail = true;
  const alt = await sandbox.loadDetail('ywy:102');
  assert.equal(alt.videoUrl, 'https://s1.52ywy.com/alt.m3u8');
  assert.equal(alt.subtitle, '播放 1.2万');
  failPrimaryDetail = false;

  // 全部子页失败必须抛错（保留 HTTP 状态码），不能静默返回空数组
  failAll = true;
  await assert.rejects(() => sandbox.loadLatest({ page: '1' }), /HTTP 503/);
  failAll = false;

  process.stdout.write('PASS yeweiyang-rex offline tests\n');
})().catch(error => {
  try { fs.writeFileSync(path.join(__dirname, 'yeweiyang-rex.test.err'), String(error && error.stack || error)); } catch (e) {}
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
