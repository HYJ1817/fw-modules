'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'zukong-rex.js'), 'utf8');
const items = [{ id: 101, title: '测试条目', info: '&lt;p&gt;测试简介&lt;/p&gt;', thumbnail: 'https://img.invalid/a.jpg', gold: 0, play_time: '12:34' }];
let paid = false;
let failLoginRemaining = 0;
let failFirstHost = false;
const store = Object.create(null);
const calls = [];
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
  encodeURIComponent, decodeURIComponent, escape, unescape, TextDecoder, TextEncoder, Uint8Array,
  Widget: {
    storage: {
      get: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
      set: (k, v) => { store[k] = v; },
      remove: k => { delete store[k]; }
    },
    http: {
      async post(url) {
        calls.push(url);
        if (failFirstHost && url.includes('apiv2.bananami.xyz')) {
          failFirstHost = false;
          throw new Error('network error');
        }
        if (url.includes('/appInit/')) return { statusCode: 200, data: { Code: 200, Data: { user_id: 1, username: 'guest' } } };
        if (url.includes('/login/')) {
          if (failLoginRemaining > 0) { failLoginRemaining--; throw new Error('HTTP 502: bad gateway'); }
          return { statusCode: 200, data: { Code: 200, Data: { token: 'token', member_id: 1 } } };
        }
        if (url.includes('/detail/')) return { statusCode: 200, data: { Code: 200, Data: {
          price: 0, alreadyBuy: 0,
          videoInfo: { id: 101, title: '测试条目', info: '&lt;p&gt;测试简介&lt;/p&gt;', thumbnail: 'https://img.invalid/a.jpg', gold: paid ? 10 : 0, play_time: '01:30:30' }
        } } };
        if (url.includes('/searchVideo/')) return { statusCode: 200, data: { Code: 200, Data: { video: items } } };
        return { statusCode: 200, data: { Code: 200, Data: { list: items } } };
      },
      async get(url) { calls.push(url); return { statusCode: 200, data: { Code: 200, Data: { list: items } } }; }
    }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'zukong-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.zukong.rex');
  assert.equal(meta.version, '0.2.1');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);

  const hot = await sandbox.loadHot({ page: '1' });
  assert.equal(hot.length, 1);
  assert.equal(hot[0].title, '测试条目');
  assert.equal(hot[0].link, 'zk:101');
  assert.equal(hot[0].duration, 754);
  assert.equal(hot[0].description, '测试简介');
  assert.match(hot[0].posterPath, /^https:\/\/img\.invalid\//);

  // 登录瞬时失败（全部域名都失败）不能把空 token 缓存 20 分钟
  failLoginRemaining = 3;
  await assert.rejects(sandbox.loadResource({ link: 'zk:101' }), /登录失败/);
  failLoginRemaining = 0;
  const recovered = await sandbox.loadResource({ link: 'zk:101', playerType: 'app' });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].playerType, 'app');

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);
  assert.equal(search[0].description, '测试简介');

  // 分类 74 走真实分页 /getNewlyReleasedVideos；cid:1..6 走 getClassVideoData 真实分页
  await sandbox.loadCategory({ classId: '74', page: '2' });
  assert.ok(calls.some(u => u.includes('/getNewlyReleasedVideos/')));
  await sandbox.loadCategory({ classId: 'cid:1', page: '2' });
  assert.ok(calls.some(u => u.includes('/getClassVideoData/appkey/') && u.includes('/cid/1/type/1/page/2')));

  // 备用域名切换
  failFirstHost = true;
  const afterFailover = await sandbox.loadHot({ page: '1' });
  assert.equal(afterFailover.length, 1);
  assert.ok(calls.some(u => u.includes('svc.grapefruitmac.xyz')));

  const detail = await sandbox.loadDetail('zk:101');
  assert.equal(detail.title, '测试条目');
  assert.equal(detail.duration, undefined); // 01:30:30 假时长已过滤
  assert.equal(detail.description, '测试简介');
  assert.match(detail.videoUrl, /\/getVideoStream\/appkey\/.+\/stream\/index\.m3u8\?/);
  assert.equal(detail.episodeItems.length, 1);

  const resources = await sandbox.loadResource({ link: 'zk:101' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '线路一');
  assert.match(resources[0].url, /video_id=101/);
  assert.equal(resources[0].customHeaders.Referer, 'https://ios.zks03.cc/');

  // 聚合播放不得劫持 TMDB 数字 ID 或其他模块链接
  const beforeForeign = calls.length;
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: '550', type: 'movie', tmdbId: '550' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: 'ha:101', link: 'ha:101' }))), []);
  assert.equal(calls.length, beforeForeign);

  paid = true;
  const lockedDetail = await sandbox.loadDetail('zk:101');
  assert.match(lockedDetail.description, /金币 10/);
  await assert.rejects(sandbox.loadResource({ link: 'zk:101' }), /请先在官网解锁/);
  process.stdout.write('PASS zukong-rex offline tests\n');
})().catch(error => {
  try { fs.writeFileSync(path.join(__dirname, 'zukong-rex.test.err'), String(error && error.stack || error)); } catch (e) {}
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
