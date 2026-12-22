'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'serifan-rex.js'), 'utf8');
const item = (id, title) => ({ id, title, desc: '测试简介', playTime: 120, payType: 2, price: 100, coverImg: 'v3/test.webp' });
const fixtures = {
  '/api/app/login/guest': { code: 200, hash: false, data: { token: 'guest-token' } },
  '/api/app/media/video/list': { code: 200, hash: false, data: { mediaList: [item(101, '条目甲'), item(102, '条目乙')] } },
  '/api/app/search/details': { code: 200, hash: false, data: { mediaList: [item(103, '搜索结果')] } },
  '/api/app/media/play': { code: 200, hash: false, data: {
    mediaInfo: { id: 101, title: '条目甲', desc: '测试简介', playTime: 120, videoUrl: 'v3/test.m3u8' },
    gather: { mediaList: [item(201, '合集条目一')] },
    lines: [{ id: 1, name: '线路一' }, { id: 2, name: '线路二' }, { id: 3, name: '海外线路' }]
  } },
  '/api/app/playlet/play': { code: 200, hash: false, data: {
    playlet: { id: 9001, title: '测试短剧', desc: '短剧简介', totalEpisode: 2, cover: 'v3/drama.webp' },
    playable: true,
    currentChapter: { id: 501, title: '测试短剧-第1集', currentEpisode: 1, mediaTime: 95, payType: 0, canWatch: true, isUnlocked: false, videoUrl: 'v3/ch1.m3u8' },
    chapters: [
      { id: 501, title: '测试短剧-第1集', currentEpisode: 1, mediaTime: 95, payType: 0, canWatch: true, isUnlocked: false, videoUrl: 'v3/ch1.m3u8' },
      { id: 502, title: '测试短剧-第2集', currentEpisode: 2, mediaTime: 110, payType: 2, canWatch: false, isUnlocked: false, videoUrl: 'v3/ch2.m3u8' }
    ]
  } }
};
const calls = [];
const store = Object.create(null);
const IMG_KEY = [50, 48, 49, 57, 121, 115, 97, 112, 112, 55, 53, 50, 55];
const encryptedCover = (() => {
  const b = new Uint8Array(200);
  const riff = [0x52, 0x49, 0x46, 0x46], webp = [0x57, 0x45, 0x42, 0x50];
  for (let i = 0; i < 4; i++) { b[i] = riff[i]; b[8 + i] = webp[i]; }
  for (let i = 12; i < b.length; i++) b[i] = i & 0xff;
  for (let i = 0; i < 100; i++) b[i] ^= IMG_KEY[i % IMG_KEY.length];
  return b;
})();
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
      async post(url, body, options) {
        const p = new URL(url).pathname;
        calls.push({ p, body, headers: options && options.headers });
        return { statusCode: 200, data: fixtures[p] };
      },
      async get(url) {
        return { statusCode: 200, data: Array.from(encryptedCover) };
      }
    }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'serifan-rex.js', timeout: 3000 });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.serifan.rex');
  assert.equal(meta.version, '0.2.1');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);
  assert.equal(meta.modules.filter(x => x.type === 'stream').length, 1);

  const latest = await sandbox.loadLatest({ page: '1' });
  assert.equal(latest.length, 2);
  assert.equal(latest[0].title, '条目甲');
  assert.equal(latest[0].link, 'slf:101');
  assert.equal(latest[0].duration, 120);
  assert.match(latest[0].posterPath, /^data:image\/webp;base64,/);

  const search = await sandbox.search({ keyword: '测试', page: '1' });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'slf:103');

  const detail = await sandbox.loadDetail('slf:101');
  assert.equal(detail.title, '条目甲');
  assert.match(detail.videoUrl, /\/api\/app\/media\/h5\/m3u8\/v3\/test\.m3u8\?token=/);
  assert.match(detail.videoUrl, /&line=1$/);
  assert.equal(detail.episodeItems.length, 1);
  assert.equal(detail.relatedItems.length, 1);
  assert.equal(detail.relatedItems[0].id, 'slf:201');

  const resources = await sandbox.loadResource({ link: 'slf:101', playerType: 'app' });
  assert.equal(resources.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(resources.map(x => x.name))), ['线路一', '线路二', '海外线路']);
  assert.match(resources[2].url, /&line=3$/);
  assert.equal(resources[0].description, '02:00');
  assert.equal(resources[0].playerType, 'app');

  // 聚合播放不得劫持 TMDB 数字 ID 或其他模块链接
  const beforeForeign = calls.length;
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: '550', type: 'movie', tmdbId: '550' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: 'ywy:24837', link: 'ywy:24837' }))), []);
  assert.equal(calls.length, beforeForeign);

  // 游客登录应跨调用复用（仅登录 1 次）
  assert.equal(calls.filter(x => x.p === '/api/app/login/guest').length, 1);

  // 短剧分类使用独立 playlet 前缀和 /api/app/playlet/play
  fixtures['/api/app/media/video/list'] = { code: 200, hash: false, data: { mediaList: [{ id: 9001, title: '测试短剧', episode: { id: 9001, count: 2 }, videoUrl: '', playTime: 0 }] } };
  const dramas = await sandbox.loadCategory({ mediaType: '8', sort: '1', page: '1', coverMode: 'off' });
  assert.equal(dramas[0].link, 'slf:playlet:9001');
  assert.equal(dramas[0].subtitle, '短剧 · 共 2 集');
  const dramaDetail = await sandbox.loadDetail('slf:playlet:9001');
  assert.equal(dramaDetail.episodeItems.length, 2);
  assert.match(dramaDetail.episodeItems[0].videoUrl, /v3\/ch1\.m3u8/);
  assert.equal(dramaDetail.episodeItems[1].videoUrl, undefined);
  assert.match(dramaDetail.episodeItems[1].title, /需解锁/);
  const ch1Res = await sandbox.loadResource({ link: 'slf:playlet:9001:501' });
  assert.equal(ch1Res.length, 1);
  assert.match(ch1Res[0].url, /v3\/ch1\.m3u8/);
  await assert.rejects(() => sandbox.loadResource({ link: 'slf:playlet:9001:502' }), /解锁/);

  // 指定第二集时只使用该集；currentChapter 的完整播放字段覆盖同 ID 的稀疏列表摘要。
  const playletPath = '/api/app/playlet/play';
  const originalPlayletFixture = fixtures[playletPath];
  fixtures[playletPath] = { code: 200, hash: false, data: {
    playlet: originalPlayletFixture.data.playlet,
    playable: true,
    currentChapter: {
      id: 502, title: '测试短剧-第2集', currentEpisode: 2, mediaTime: 110,
      payType: '0', canWatch: false, isUnlocked: false,
      videoUrl: 'v3/ch2-current.m3u8'
    },
    chapters: [
      { id: 501, title: '测试短剧-第1集', currentEpisode: 1, mediaTime: 95, payType: 0, canWatch: true, videoUrl: 'v3/ch1.m3u8' },
      { id: 502, title: '测试短剧-第2集（摘要）' }
    ]
  } };
  const ch2Detail = await sandbox.loadDetail('slf:playlet:9001:502');
  assert.match(ch2Detail.videoUrl, /v3\/ch2-current\.m3u8/);
  assert.doesNotMatch(ch2Detail.videoUrl, /v3\/ch1\.m3u8/);
  assert.match(ch2Detail.episodeItems[1].videoUrl, /v3\/ch2-current\.m3u8/);
  assert.equal(ch2Detail.episodeItems[1].duration, 110);
  const rootCurrentDetail = await sandbox.loadDetail('slf:playlet:9001');
  assert.match(rootCurrentDetail.videoUrl, /v3\/ch2-current\.m3u8/);
  assert.doesNotMatch(rootCurrentDetail.videoUrl, /v3\/ch1\.m3u8/);
  const ch2Resources = await sandbox.loadResource({ link: 'slf:playlet:9001:502' });
  assert.equal(ch2Resources.length, 1);
  assert.match(ch2Resources[0].url, /v3\/ch2-current\.m3u8/);
  await assert.rejects(
    () => sandbox.loadResource({ link: 'slf:playlet:9001:999' }),
    /未找到请求的短剧剧集：999/
  );

  // Root-series playback can use API currentChapter even when it is not repeated in chapters.
  fixtures[playletPath] = { code: 200, hash: false, data: {
    playlet: originalPlayletFixture.data.playlet,
    currentChapter: {
      id: 701, title: '接口当前集', currentEpisode: 7, mediaTime: 88,
      payType: 0, videoUrl: 'v3/current-only.m3u8'
    },
    chapters: [{ id: 501, title: '列表中的其他集', payType: 0, videoUrl: 'v3/ch1.m3u8' }]
  } };
  const currentOnlyDetail = await sandbox.loadDetail('slf:playlet:9001');
  assert.match(currentOnlyDetail.videoUrl, /v3\/current-only\.m3u8/);
  assert.doesNotMatch(currentOnlyDetail.videoUrl, /v3\/ch1\.m3u8/);
  const currentOnlyResources = await sandbox.loadResource({ link: 'slf:playlet:9001' });
  assert.equal(currentOnlyResources.length, 1);
  assert.match(currentOnlyResources[0].url, /v3\/current-only\.m3u8/);

  // payType 缺失且没有明确访问许可时，详情和资源都不得暴露播放地址。
  fixtures[playletPath] = { code: 200, hash: false, data: {
    playlet: originalPlayletFixture.data.playlet,
    playable: true,
    currentChapter: {
      id: 601, title: '测试短剧-未标明权限', currentEpisode: 1, mediaTime: 77,
      canWatch: false, isUnlocked: false, videoUrl: 'v3/ambiguous.m3u8'
    },
    chapters: [{ id: 601, title: '测试短剧-未标明权限' }]
  } };
  const ambiguousDetail = await sandbox.loadDetail('slf:playlet:9001');
  assert.equal(ambiguousDetail.videoUrl, undefined);
  assert.equal(ambiguousDetail.episodeItems[0].videoUrl, undefined);
  assert.match(ambiguousDetail.episodeItems[0].title, /需解锁/);
  await assert.rejects(() => sandbox.loadResource({ link: 'slf:playlet:9001:601' }), /解锁/);
  // Explicit null access status is still ambiguous and must not inherit a stale free-list value.
  fixtures[playletPath] = { code: 200, hash: false, data: {
    playlet: originalPlayletFixture.data.playlet,
    currentChapter: {
      id: 602, title: '测试短剧-空权限状态', currentEpisode: 2, mediaTime: 90,
      payType: null, canWatch: false, isUnlocked: false, videoUrl: 'v3/ambiguous-null.m3u8'
    },
    chapters: [{ id: 602, title: '列表旧的免费状态', payType: 0, videoUrl: 'v3/stale-free.m3u8' }]
  } };
  const nullPayDetail = await sandbox.loadDetail('slf:playlet:9001');
  assert.equal(nullPayDetail.videoUrl, undefined);
  assert.equal(nullPayDetail.episodeItems[0].videoUrl, undefined);
  await assert.rejects(() => sandbox.loadResource({ link: 'slf:playlet:9001:602' }), /解锁/);
  fixtures[playletPath] = originalPlayletFixture;

  // 模拟真实 Rex Widget.http.request：Range 探测超大图直接跳过、正常图用 base64Data 解密
  const reqCalls = [];
  const reqSandbox = {
    console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite,
    encodeURIComponent, decodeURIComponent, escape, unescape, TextDecoder, TextEncoder, Uint8Array,
    Widget: {
      storage: {
        get: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
        set: (k, v) => { store[k] = v; },
        remove: k => { delete store[k]; }
      },
      http: {
        async request(opts) {
          reqCalls.push(opts);
          if (opts.url.includes('big.webp')) {
            return { statusCode: 206, headers: { 'content-range': 'bytes 0-0/8580000' }, data: '' };
          }
          if (opts.url.includes('small.webp')) {
            if (opts.headers && opts.headers.Range) {
              return { statusCode: 206, headers: { 'content-range': 'bytes 0-0/200' }, data: '' };
            }
            return { statusCode: 200, headers: { 'content-length': '200' }, data: Buffer.from(encryptedCover).toString('base64') };
          }
          return { statusCode: 200, data: { code: 200, hash: false, data: { mediaList: [
            { id: 301, title: '大图', coverImg: 'v3/big.webp' },
            { id: 302, title: '小图', coverImg: 'v3/small.webp' }
          ] } } };
        }
      }
    }
  };
  reqSandbox.globalThis = reqSandbox;
  vm.createContext(reqSandbox);
  vm.runInContext(source, reqSandbox, { filename: 'serifan-rex.js', timeout: 3000 });
  const reqList = await reqSandbox.loadLatest({ page: '1', coverMode: 'first6' });
  assert.equal(reqList[0].posterPath, undefined);
  assert.match(reqList[1].posterPath, /^data:image\/webp;base64,/);
  assert.equal(reqCalls.filter(c => c.url.includes('big.webp')).length, 1);
  assert.equal(reqCalls.filter(c => c.url.includes('small.webp')).length, 2);
  assert.equal(reqCalls.find(c => c.url.includes('small.webp')).decodable, false);
  assert.equal(reqCalls.find(c => c.url.includes('small.webp')).base64Data, true);
  assert.equal(reqCalls.find(c => c.url.includes('small.webp')).timeout, 8);
  // 跨沙箱复用 storage 里的游客 token，不重新登录
  assert.equal(reqCalls.filter(c => c.url.includes('/api/app/login/guest')).length, 0);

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
