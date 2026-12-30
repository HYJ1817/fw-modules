'use strict';
/* 离线回归：mock Widget.http，不访问真实站点，不含真实内容。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, 'memojav-rex.js'), 'utf8');
const FIXED_NOW = 1766582400000; // 固定时间，用来核对播放签名
const HOST = 'https://memojav.org';

function card(code, alt, src, subtitle, title) {
  return `<a href="/video/${code}" class="video-item"><img class="video-poster" alt="${alt}" loading="lazy" ` +
    `referrerpolicy="no-referrer" src="${src}"><div class="video-metadata">${subtitle || code + ' • Studio'}</div>` +
    `<div class="video-title f16500">${title || '列表标题'}</div></a>`;
}

// 第一张是「alt 没有 POSTER 标记」的卡片，用来验证回退到 .video-title
const cards = [card('FALLBACK-1', 'no marker here',
  'https://pics.dmm.co.jp/mono/movie/adult/fallback/fallbackpl.jpg', 'FALLBACK-1 • Studio',
  '回退到标题节点')];
for (let i = 0; i < 19; i++) {
  const code = 'TEST-' + (100 + i);
  const src = i === 0
    ? 'https://pics.dmm.co.jp/mono/movie/adult/118test100/118test100ps.jpg'
    : 'https://pics.dmm.co.jp/digital/video/test' + (100 + i) + '/test' + (100 + i) + 'pl.jpg';
  cards.push(card(code, code + ' POSTER I&#39;m married &amp; lonely — Title ' + i, src,
    code + ' • Prestige • Actress X'));
}
const homeHtml = '<html><body><div id="relative-video">' + cards.join('') + '</div></body></html>';
const videoHtml = '<div id="relative-video">' + cards.slice(0, 3).join('') + '</div>';

const detailHtml = `<!DOCTYPE html><html><head>
<meta property="og:image" content="https://pics.dmm.co.jp/digital/video/pred00907/pred00907pl.jpg">
</head><body><h1 id="title" aria-label="title">PRED-907 | A captured investigator &amp; her ordeal</h1>
<p id="title-description" aria-label="description">第一段简介：设备与调查官的对抗。</p>
<section aria-label="details"><div class="details-block"><h2 class="heading-horizontal">ID</h2><p class="description-horizontal">PRED-907</p></div>
<div class="details-block"><h2 class="heading-horizontal">Release Date</h2><p class="description-horizontal">2026/11/13</p></div>
<div class="details-block"><h2 class="heading-horizontal">Resolution</h2><p class="description-horizontal">FHD 1080P</p></div></section>
<table class="details"><tr><th>Label:</th><td><a href="/label/elegance">Elegance</a></td></tr>
<tr><th>Series:</th><td>----</td></tr>
<tr><th>Director:</th><td>Dragon Nishikawa</td></tr>
<tr><th>Categories:</th><td class="flexw"><a href="/categories/big-tits">Big Tits</a><a href="/categories/hi-def">Hi-Def</a></td></tr>
<tr><th>Studio:</th><td>PREMIUM</td></tr>
<tr><th>Actress:</th><td>Satsuki Nanao</td></tr></table>
<iframe loading="lazy" src="/embed/PRED-907" frameborder="0"></iframe></body></html>`;

const m3u8 = '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:8\n' +
  '#EXTINF:8.341667,\nmaster0.m4s\n#EXTINF:8.341667,\nmaster1.m4s\n#EXTINF:5.000000,\nmaster2.m4s\n#EXT-X-ENDLIST\n';

const streamJson = 'for (;;);' + JSON.stringify({
  type: 'hls',
  url: encodeURIComponent('https://video10.memojav.net/stream/PRED-907/master.m3u8'),
  success: true
});

const calls = [];
const store = Object.create(null);
let mode = {};

function reset() {
  calls.length = 0;
  mode = {};
}

const sandbox = {
  console: { log() {} },
  Date: { now: () => FIXED_NOW },
  Math, JSON, Object, Array, String, Number, parseInt, parseFloat, isFinite, RegExp, Promise, Error,
  encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
  Widget: {
    storage: {
      get: key => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
      set: (key, value) => { store[key] = value; }
    },
    http: {
      async get(url) {
        calls.push(url);
        if (url.includes('/hls/get_video_info.php')) {
          if (mode.apiFail) throw new Error('HTTP 500: internal error');
          if (mode.apiDeleted) return { statusCode: 200, data: 'for (;;);{"type":"deleted","success":true}' };
          if (mode.apiEncoding) return { statusCode: 200, data: 'for (;;);{"type":"encoding","success":true}' };
          if (mode.apiReason) return { statusCode: 200, data: 'for (;;);{"success":false,"reason":"An error occurred. Please try again later"}' };
          if (mode.apiForeign) {
            return { statusCode: 200, data: 'for (;;);' + JSON.stringify({ type: 'hls', url: encodeURIComponent('https://evil.example.com/stream/PRED-907/master.m3u8'), success: true }) };
          }
          return { statusCode: 200, data: streamJson };
        }
        if (url.endsWith('.m3u8')) return { statusCode: 200, data: m3u8 };
        if (url === HOST + '/') return { statusCode: 200, data: homeHtml };
        if (url.indexOf(HOST + '/video/page-') === 0) return { statusCode: 200, data: videoHtml };
        if (url === HOST + '/video/') return { statusCode: 200, data: videoHtml };
        if (url.indexOf(HOST + '/best/') === 0) return { statusCode: 200, data: videoHtml };
        if (url.indexOf(HOST + '/categories/big-tits') === 0) return { statusCode: 200, data: videoHtml };
        if (url === HOST + '/video/PRED-907') {
          if (mode.detail404) return { statusCode: 404, data: 'not found' };
          return { statusCode: 200, data: detailHtml };
        }
        return { statusCode: 404, data: 'not found' };
      }
    }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'memojav-rex.js' });

function clearStreamCache() {
  vm.runInContext('mjStreamCache = {};', sandbox);
}

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.memojav.rex');
  assert.equal(meta.version, '0.1.1');
  assert.equal(meta.requiredVersion, '0.0.2');
  for (const mod of meta.modules) assert.equal(typeof sandbox[mod.functionName], 'function', mod.functionName);
  assert.equal(meta.search.functionName, 'search');
  assert.equal(typeof sandbox.search, 'function');
  assert.equal(meta.globalParams.find(p => p.name === 'multiSource').value, 'enabled');
  assert.ok(meta.globalParams.find(p => p.name === 'playerType'));
  assert.ok(meta.globalParams.find(p => p.name === 'coverStyle'));
  assert.equal(meta.modules.find(m => m.type === 'stream').id, 'loadResource');
  assert.ok(meta.modules.find(m => m.id === 'categories').params[0].enumOptions.length >= 30);

  // 首页：20 张里只取 15 条；标题剥掉「番号 POSTER」，实体解码；封面走代理裁剪
  reset();
  const home = await sandbox.loadHome({});
  assert.equal(home.length, 15);
  assert.equal(calls[0], HOST + '/');
  assert.equal(home[0].id, 'mj:FALLBACK-1');
  assert.equal(home[0].title, '回退到标题节点');
  assert.equal(home[1].id, 'mj:TEST-100');
  assert.equal(home[1].title, "I'm married & lonely — Title 0");
  assert.equal(home[1].subtitle, 'TEST-100 • Prestige • Actress X');
  assert.equal(home[1].posterPath,
    'https://i0.wp.com/pics.dmm.co.jp/mono/movie/adult/118test100/118test100pl.jpg?crop=400px,0,400px,538px&w=360&quality=82');
  assert.match(home[2].posterPath, /&w=360&quality=82$/);
  assert.equal(home[15], undefined);

  // 原图直连：不走 i0.wp.com，ps.jpg 换 pl.jpg
  const direct = await sandbox.loadHome({ coverStyle: 'direct' });
  assert.equal(direct[1].posterPath, 'https://pics.dmm.co.jp/mono/movie/adult/118test100/118test100pl.jpg');

  // 分页路径
  reset();
  await sandbox.loadLatest({ page: '2' });
  assert.equal(calls[0], HOST + '/video/page-2');
  reset();
  await sandbox.loadBest({ page: '3' });
  assert.equal(calls[0], HOST + '/best/page-3');
  reset();
  await sandbox.loadCategory({ category: 'big-tits', page: '2' });
  assert.equal(calls[0], HOST + '/categories/big-tits/page-2');
  reset();
  await sandbox.loadCategory({ category: 'big-tits' });
  assert.equal(calls[0], HOST + '/categories/big-tits/');
  await assert.rejects(() => sandbox.loadCategory({ category: '../etc' }), /分类无效/);

  // 搜索：只接受番号，统一大写去空格；404 视为空
  reset();
  const found = await sandbox.search({ keyword: ' pred-907 ', coverStyle: 'proxy' });
  assert.equal(calls[0], HOST + '/video/PRED-907');
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'mj:PRED-907');
  assert.equal(found[0].title, 'A captured investigator & her ordeal');
  assert.equal(found[0].subtitle, 'PRED-907 · PREMIUM · Satsuki Nanao');
  assert.match(found[0].posterPath, /&w=360&/);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.search({ keyword: '' }))), []);
  await assert.rejects(() => sandbox.search({ keyword: '巨乳' }), /只支持番号/);
  calls.length = 0;
  mode.detail404 = true;
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.search({ keyword: 'ZZZZ-9999' }))), []);
  mode = {};

  // 详情：标题去番号前缀、副标题、属性、简介、播放地址
  clearStreamCache();
  await sandbox.loadHome({ coverStyle: 'proxy' }); // 列表页把封面偏好写进 storage，详情入口只有 link
  reset();
  const detail = await sandbox.loadDetail('mj:PRED-907');
  assert.equal(detail.title, 'A captured investigator & her ordeal');
  assert.equal(detail.subtitle, 'PRED-907 · PREMIUM · Satsuki Nanao');
  assert.equal(detail.posterPath,
    'https://i0.wp.com/pics.dmm.co.jp/digital/video/pred00907/pred00907pl.jpg?crop=400px,0,400px,538px&w=600&quality=82');
  assert.match(detail.description, /第一段简介：设备与调查官的对抗。/);
  assert.match(detail.description, /女优：Satsuki Nanao/);
  assert.match(detail.description, /导演：Dragon Nishikawa/);
  assert.match(detail.description, /分类：Big Tits \/ Hi-Def/);
  assert.match(detail.description, /上架：2026\/11\/13/);
  assert.doesNotMatch(detail.description, /----/);
  assert.equal(detail.videoUrl, 'https://video10.memojav.net/stream/PRED-907/master.m3u8');
  assert.equal(detail.customHeaders.Referer, HOST + '/');
  assert.match(detail.customHeaders['User-Agent'], /Chrome/);
  assert.equal(detail.episodeItems.length, 1);
  assert.equal(detail.episodeItems[0].videoUrl, detail.videoUrl);
  assert.equal(detail.episodeItems[0].title, '正片');

  // 封面偏好继承：列表里选原图直连后，详情（只有 link）也走直连
  await sandbox.loadHome({ coverStyle: 'direct' });
  clearStreamCache();
  const directDetail = await sandbox.loadDetail('mj:PRED-907');
  assert.equal(directDetail.posterPath, 'https://pics.dmm.co.jp/digital/video/pred00907/pred00907pl.jpg');
  await sandbox.loadHome({ coverStyle: 'proxy' });

  // 详情：播放接口失败时仍能打开，只是没有 videoUrl
  clearStreamCache();
  mode.apiFail = true;
  const degraded = await sandbox.loadDetail('mj:PRED-907');
  assert.equal(degraded.videoUrl, undefined);
  assert.equal(degraded.episodeItems, undefined);
  mode = {};

  // 详情 404
  await assert.rejects(() => sandbox.loadDetail('mj:ZZZZ-9999'), /内容不存在或已下架/);
  mode = {};
  await assert.rejects(() => sandbox.loadDetail('PRED-907'), /无法识别的详情链接/);

  // 播放：签名按 btoa(毫秒时间戳) 末 12 位起取 10 位 + 加权和
  clearStreamCache();
  reset();
  const resources = await sandbox.loadResource({ link: 'mj:PRED-907' });
  assert.equal(resources.length, 1);
  assert.equal(resources[0].name, '正片（HLS）');
  assert.equal(resources[0].url, 'https://video10.memojav.net/stream/PRED-907/master.m3u8');
  assert.equal(resources[0].description, undefined, '默认直接返回线路，不下载媒体清单');
  assert.equal(calls.some(url => url.includes('/stream/')), false);
  const measured = await sandbox.loadResource({ link: 'mj:PRED-907', probeDuration: 'on' });
  assert.equal(measured[0].description, '00:22'); // 8.34 + 8.34 + 5 = 21.68s
  const apiCall = calls.find(url => url.includes('/hls/get_video_info.php'));
  assert.ok(apiCall, '应当请求播放接口');
  const expectedSig = Buffer.from(String(FIXED_NOW)).toString('base64').slice(-12, -2);
  let expectedSts = 1;
  for (let i = 0; i < expectedSig.length; i++) expectedSts += expectedSig.charCodeAt(i) * i * 1743;
  assert.equal(apiCall,
    HOST + '/hls/get_video_info.php?id=PRED-907&sig=' + encodeURIComponent(expectedSig) + '&sts=' + expectedSts);
  assert.equal(calls.filter(url => url.includes('get_video_info')).length, 1);

  // 命中解析缓存：同一部片不再请求播放接口，参数照样生效
  const again = await sandbox.loadResource({ link: 'mj:PRED-907', playerType: 'system' });
  assert.equal(again[0].playerType, 'system');
  assert.equal(calls.filter(url => url.includes('get_video_info')).length, 1);

  // 聚合开关与外来 ID
  reset();
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ link: 'mj:PRED-907', multiSource: 'disabled' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ id: '550', tmdbId: '550' }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.loadResource({ link: 'ha:101' }))), []);
  assert.equal(calls.length, 0);

  // 片源异常
  clearStreamCache();
  mode.apiDeleted = true;
  await assert.rejects(() => sandbox.loadResource({ link: 'mj:PRED-907' }), /已下架/);
  mode = {};

  clearStreamCache();
  mode.apiEncoding = true;
  await assert.rejects(() => sandbox.loadResource({ link: 'mj:PRED-907' }), /仍在转码/);
  mode = {};

  clearStreamCache();
  mode.apiForeign = true;
  await assert.rejects(() => sandbox.loadResource({ link: 'mj:PRED-907' }), /片源地址与预期不符/);
  mode = {};

  clearStreamCache();
  mode.apiReason = true;
  await assert.rejects(() => sandbox.loadResource({ link: 'mj:PRED-907' }), /源站暂时没有返回片源/);
  mode = {};

  console.log('memojav-rex.test.js 全部通过');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
