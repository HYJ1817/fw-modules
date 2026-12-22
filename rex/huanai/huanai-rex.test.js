'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'huanai-rex.js'), 'utf8');
const md5 = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const raw1 = { vodId: 101, vodName: '测试条目', vodPic: '/vod/' + md5 + '/c.dat', typeId: 6, vodDuration: '01:02:03', vodBlurb: 'CAWD-627 测试简介' };
const raw2 = { vodId: 102, vodName: '第二个条目', vodPic: '/vod/' + md5 + '/c.dat', typeId: 5, vodDuration: '12:34' };
function encode(obj) {
  const b64 = Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
  let s = '';
  for (const ch of b64) s += String.fromCharCode(ch.charCodeAt(0) + 8);
  return s;
}
const common = { code: 0, data: { s3Url: 'https://cdn.invalid', filmBTypes: [{ typeId: 6, typeName: '国产传媒' }, { typeId: 5, typeName: '黑料吃瓜' }] } };
const home = { code: 0, data: { dailyUpdateVods: [raw1], showcases: [{ name: '测试合集', vods: [raw2] }] } };
const store = Object.create(null);
let fetchCount = 0;
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, escape, unescape, TextDecoder, TextEncoder, Uint8Array,
  Widget: {
    storage: {
      get: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
      set: (k, v) => { store[k] = v; }
    },
    http: { async get(url) {
      fetchCount++;
      if (url.includes('/api/cache/common')) return { statusCode: 200, data: encode(common) };
      if (url.includes('/api/cache/film-b/index')) return { statusCode: 200, data: encode(home) };
      return { statusCode: 404, data: encode({ code: 404, data: null }) };
    } }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'huanai-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.huanai.rex');
  assert.equal(meta.version, '0.2.0');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);

  const latest = await sandbox.loadLatest();
  assert.equal(latest.length, 1);
  assert.equal(latest[0].title, '测试条目');
  assert.equal(latest[0].link, 'ha:101');
  assert.equal(latest[0].duration, 3723);
  assert.equal(latest[0].subtitle, '国产传媒');

  const featured = await sandbox.loadFeatured();
  assert.equal(featured.length, 2);
  assert.equal(featured[1].duration, 754);

  const cat = await sandbox.loadCategory({ typeId: '6' });
  assert.equal(cat.length, 1);
  assert.equal(cat[0].title, '测试条目');

  const search = await sandbox.search({ keyword: '第二个' });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'ha:102');

  // 搜索支持大小写不敏感匹配简介中的番号/标签
  const codeSearch = await sandbox.search({ keyword: 'cawd-627' });
  assert.equal(codeSearch.length, 1);
  assert.equal(codeSearch[0].id, 'ha:101');

  const detail = await sandbox.loadDetail('ha:101');
  assert.equal(detail.title, '测试条目');
  assert.equal(detail.videoUrl, 'https://cdn.invalid/vod/' + md5 + '/index.m3u8');
  assert.equal(detail.episodeItems.length, 1);
  assert.equal(detail.customHeaders['Vue-Path'], undefined);
  assert.equal(detail.customHeaders['Accept-Encoding'], undefined);
  assert.equal(detail.customHeaders.Accept, undefined);

  const resources = await sandbox.loadResource({ link: 'ha:101', playerType: 'system' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '线路一');
  assert.equal(resources[0].description, '1:02:03');
  assert.equal(resources[0].playerType, 'system');
  assert.equal(resources[0].customHeaders['Vue-Path'], undefined);
  assert.match(resources[0].url, /index\.m3u8$/);

  // 聚合播放不得劫持 TMDB 数字 ID 或其他模块链接
  const beforeForeign = fetchCount;
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: '550', type: 'movie', tmdbId: '550' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: 'ywy:101', link: 'ywy:101' }))), []);
  assert.equal(fetchCount, beforeForeign);
  assert.equal(fetchCount, 2);

  process.stdout.write('PASS huanai-rex offline tests\n');
})().catch(error => {
  try { fs.writeFileSync(path.join(__dirname, 'huanai-rex.test.err'), String(error && error.stack || error)); } catch (e) {}
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
