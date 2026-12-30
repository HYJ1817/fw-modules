'use strict';
/* 离线回归：mock Widget.http / Widget.html（jsdom + jQuery），不访问真实站点。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', '..');
const jsdom = require(path.join(ROOT, 'node_modules/jsdom'));
const JQ = fs.readFileSync(path.join(ROOT, 'node_modules/jquery/dist/jquery.js'), 'utf8');

function htmlLoad(h) {
  const d = new jsdom.JSDOM(String(h || '<html></html>'), { runScripts: 'outside-only' });
  d.window.eval(JQ);
  return d.window.jQuery;
}

const source = fs.readFileSync(path.join(__dirname, 'av123-rex.js'), 'utf8');
const HOST = 'https://123av.com';

function card(slug, title, dur, poster) {
  return `<div class="card" x-data="save({ type: 'title', id: 1 })"><div class="card__poster"><a class="card__cover" href="/cn/v/${slug}">` +
    `<img class="card__img" src="${poster || 'https://icdn.123av.me/img2/s360/aa/' + slug + '/cover.jpg?6b34'}" alt="" loading="lazy">` +
    `<div class="card__shade"></div><span class="card__dur">${dur}</span></a></div>` +
    `<div class="card__body"><h3 class="card__title"><a class="card__link" href="/cn/v/${slug}">${title}</a></h3>` +
    `<div class="card__meta"><span>1 分钟前</span><span class="dot"></span><span class="card__views">10</span></div></div></div>`;
}

const listHtml = `<html><body><div class="grid">` +
  card('mida-880', 'MIDA-880 — 标题甲 &amp; 测试', '1:57:50') +
  card('fc2-ppv-5029921', 'FC2-PPV-5029921 — 标题乙', '56:48') +
  card('mida-880', 'MIDA-880 — 重复卡片', '1:57:50') +
  `</div><div class="pager"><a class="pager__nav" href="${HOST}/cn/new?page=2" rel="next">2</a></div></body></html>`;

const emptyHtml = `<html><body><main><div class="pagehead"><h1 class="pagehead__title">Search: zzz</h1><div class="pagehead__count">0个视频</div></div>` +
  `<div class="empty">没有符合这些筛选条件的视频。</div></main></body></html>`;

const homeHtml = `<html><body><section class="section"><div class="featured-swiper"><div class="featured" x-data="save({ type: 'title', id: 1 })">` +
  `<div class="featured__poster"><img class="featured__img" src="https://icdn.123av.me/img2/s500/34/fc2-ppv-5029921/cover.jpg?6b34"><span class="featured__dur">56:48</span></div>` +
  `<a class="card__link featured__link" href="/cn/v/fc2-ppv-5029921"><h2 class="featured__title">FC2-PPV-5029921</h2></a></div></div></section>` +
  `<section class="section"><div class="section__head"><h2 class="section__title"><i></i>新发布</h2></div><div class="grid">` +
  card('manx-043', 'MANX-043 — 首页卡片', '2:35:18') + `</div></section>` +
  `<section class="rec section"><template><div class="card"><a class="card__cover" href="/cn/v/template-only"><img class="card__img" src="x"></a></div></template></section></body></html>`;

const playerAttr = `x-data="player(JSON.parse('[{\\u0022number\\u0022:1,\\u0022name\\u0022:\\u00221\\u0022,\\u0022url\\u0022:\\u0022https:\\\\\\/\\\\\\/sadie-shop.site\\\\\\/e\\\\\\/1RWNVL?poster=https%3A%2F%2Ficdn.123av.me%2Fimg2%2Fs500%2F8a%2Fmida-880%2Fcover.jpg%3F6b348b5e\\u0022},{\\u0022number\\u0022:2,\\u0022name\\u0022:\\u00222\\u0022,\\u0022url\\u0022:\\u0022https:\\\\\\/\\\\\\/sadie-shop.site\\\\\\/e\\\\\\/ABC123\\u0022}]'), 1174750, 'mida-880', 'https:\\/\\/rec2.123av.com', 'e8bcc533')"`;

const detailHtml = `<html><body><div class="watch__main" ${playerAttr}>` +
  `<div class="player" style="background-image:url('https://icdn.123av.me/img2/s500/8a/mida-880/cover.jpg?6b348b5e')"></div></div>` +
  `<h1 class="watch__title">MIDA-880 — 详情标题 &amp; 更多</h1>` +
  `<section class="watch__block"><div class="watch__desc"><p class="watch__desc-text">简介第一段。</p></div>` +
  `<dl class="watch__info"><div class="watch__info-row"><dt>代码</dt><dd>MIDA-880</dd></div>` +
  `<div class="watch__info-row"><dt>类型</dt><dd><a href="/cn/censored">有码</a></dd></div>` +
  `<div class="watch__info-row"><dt>发布日期</dt><dd>2026-12-29</dd></div>` +
  `<div class="watch__info-row"><dt>时长</dt><dd>1:57:50</dd></div>` +
  `<div class="watch__info-row"><dt>演员</dt><dd class="chips"><a class="chip" href="/cn/actresses/a">演员甲</a></dd></div>` +
  `<div class="watch__info-row"><dt>类别</dt><dd class="chips"><a class="chip" href="/cn/genres/solowork">Solowork</a><a class="chip" href="/cn/genres/creampie">中出</a></dd></div>` +
  `</dl></section>` +
  `<aside class="watch-side"><ul class="watch-side__list"><li><a class="vside" href="/cn/v/mizd-572">` +
  `<span class="vside__thumb" style="background-image:url('https://icdn.123av.me/img2/s360/4f/mizd-572/cover.jpg')"><span class="vside__dur">3:39:10</span></span>` +
  `<span class="vside__body"><span class="vside__title">MIZD-572 — 相关视频</span></span></a></li>` +
  `<li><a class="vside" href="/cn/v/mida-880"><span class="vside__thumb"></span><span class="vside__body"><span class="vside__title">MIDA-880 — 自己</span></span></a></li>` +
  `</ul></aside></body></html>`;

const singleDetailHtml = `<html><body><div class="watch__main" x-data="player(JSON.parse('[{\\u0022number\\u0022:1,\\u0022name\\u0022:\\u00221\\u0022,\\u0022url\\u0022:\\u0022https:\\\\\\/\\\\\\/sadie-shop.site\\\\\\/e\\\\\\/1RWNVL\\u0022}]'), 1, 'x')">` +
  `<div class="player" style="background-image:url('https://icdn.123av.me/img2/s500/8a/x/cover.jpg')"></div></div>` +
  `<h1 class="watch__title">FC2-PPV-1 — 单线路</h1></body></html>`;

const masterM3u8 = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2816000,RESOLUTION=1280x720\nqc/v.m3u8\n';
const variantM3u8 = '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:3.000000,\na.css\n#EXTINF:2.500000,\nb.css\n#EXT-X-ENDLIST\n';

const calls = [];
let mode = {};
function reset() { calls.length = 0; mode = {}; }

function body(url) {
  if (url === HOST + '/cn') return { statusCode: 200, data: homeHtml };
  if (url.indexOf(HOST + '/cn/new') === 0 || url.indexOf(HOST + '/cn/hot') === 0 || url.indexOf(HOST + '/cn/all') === 0 ||
      url.indexOf(HOST + '/cn/censored') === 0 || url.indexOf(HOST + '/cn/uncensored') === 0 || url.indexOf(HOST + '/cn/makers/fc2') === 0) {
    return { statusCode: 200, data: listHtml };
  }
  if (url.indexOf(HOST + '/cn/search') === 0) return { statusCode: 200, data: mode.empty ? emptyHtml : listHtml };
  if (url === HOST + '/cn/v/mida-880') return { statusCode: 200, data: detailHtml };
  if (url === HOST + '/cn/v/fc2-ppv-1') return { statusCode: 200, data: singleDetailHtml };
  if (url === HOST + '/en/new') return { statusCode: 200, data: listHtml };
  if (url.indexOf('sadie-shop.site/stream') > 0) {
    if (url.indexOf('id=ABC123') > 0) return { statusCode: 404, data: 'not found' };
    return { statusCode: 200, data: { status: 'ok', media: { stream: 'https://806l.aubrey-store.site/oo5/abc/video.m3u8' } } };
  }
  if (url.indexOf('aubrey-store.site') > 0) {
    if (url.indexOf('/qc/v.m3u8') > 0) return { statusCode: 200, data: variantM3u8 };
    return { statusCode: 200, data: masterM3u8 };
  }
  return { statusCode: 404, data: 'not found' };
}

const store = Object.create(null);
const sandbox = {
  console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, parseFloat, isFinite, RegExp, Promise, Error,
  encodeURIComponent, decodeURIComponent, setTimeout,
  Widget: {
    storage: {
      get: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      set: (k, v) => { store[k] = v; }
    },
    http: {
      async get(url, options) {
        calls.push({ url, headers: (options && options.headers) || {} });
        return body(url);
      },
      async request(options) {
        calls.push({ url: options.url, headers: options.headers || {} });
        return body(options.url);
      }
    },
    html: { load: htmlLoad }
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'av123-rex.js' });

(async () => {
  const meta = sandbox.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.av123.rex');
  assert.equal(meta.version, '0.1.1');
  assert.equal(meta.requiredVersion, '0.0.2');
  for (const m of meta.modules) assert.equal(typeof sandbox[m.functionName], 'function', m.functionName);
  assert.equal(meta.search.functionName, 'search');
  assert.equal(meta.globalParams.find(p => p.name === 'multiSource').value, 'enabled');

  // 首页：精选 + 卡片，忽略 template 占位
  reset();
  const home = await sandbox.loadHome({});
  assert.equal(home.length, 2);
  // 精选在前，普通卡片在后
  assert.equal(home[0].id, 'av123:fc2-ppv-5029921');
  assert.equal(home[0].title, 'FC2-PPV-5029921');
  assert.equal(home[0].subtitle, '56:48 · 精选');
  assert.equal(home[0].duration, 3408);
  assert.equal(home[1].id, 'av123:manx-043');
  assert.equal(home[1].title, '首页卡片');
  assert.equal(home[1].subtitle, 'MANX-043 · 2:35:18');
  assert.equal(home[1].duration, 9318);

  // 列表：去重、标题拆分、分页参数
  reset();
  const latest = await sandbox.loadLatest({ page: '2' });
  assert.equal(latest.length, 2);
  assert.equal(latest[0].title, '标题甲 & 测试');
  assert.ok(calls[0].url.endsWith('/cn/new?page=2'));
  assert.equal(calls[0].headers['Accept-Language'], 'zh-CN,zh;q=0.9,en;q=0.6');

  // 分类筛选参数
  reset();
  await sandbox.loadCategory({ category: 'censored', year: '2025', actress: 'single', sort: 'views', page: '3' });
  assert.ok(calls[0].url.startsWith(HOST + '/cn/censored?'));
  assert.ok(calls[0].url.includes('year=2025'));
  assert.ok(calls[0].url.includes('actress=single'));
  assert.ok(calls[0].url.includes('sort=views'));
  assert.ok(calls[0].url.includes('page=3'));
  reset();
  await sandbox.loadTrending({ period: 'week' });
  assert.ok(calls[0].url.endsWith('/cn/all?sort=week'));
  reset();
  await assert.rejects(sandbox.loadCategory({ category: 'nope' }), /分类无效/);

  // 搜索
  reset();
  const found = await sandbox.search({ keyword: 'MIDA' });
  assert.equal(found.length, 2);
  assert.ok(calls[0].url.includes('/cn/search?keyword=MIDA'));
  reset();
  mode.empty = true;
  const none = await sandbox.search({ keyword: 'zzz' });
  assert.equal(none.length, 0);
  reset();
  assert.equal((await sandbox.search({ keyword: '' })).length, 0);
  assert.equal(calls.length, 0);

  // 语言与站点设置
  reset();
  await sandbox.loadLatest({ lang: 'en', page: '1' });
  assert.ok(calls[0].url.startsWith(HOST + '/en/new'));
  await sandbox.loadLatest({ lang: 'cn' });

  // 详情
  reset();
  const detail = await sandbox.loadDetail('av123:mida-880');
  assert.equal(detail.title, '详情标题 & 更多');
  assert.equal(detail.subtitle, 'MIDA-880 · 2026-12-29 · 1:57:50 · 共 2 集');
  assert.equal(detail.posterPath, 'https://icdn.123av.me/img2/s500/8a/mida-880/cover.jpg?6b348b5e');
  assert.ok(detail.description.startsWith('简介第一段。'));
  assert.ok(detail.description.includes('演员：演员甲'));
  assert.equal(detail.genreTitle, 'Solowork / 中出');
  assert.equal(detail.releaseDate, '2026-12-29');
  assert.equal(detail.duration, 7070);
  assert.equal(detail.durationText, '1:57:50');
  assert.equal(detail.episodeItems.length, 2);
  assert.equal(detail.episodeItems[0].videoUrl, 'https://806l.aubrey-store.site/oo5/abc/video.m3u8');
  assert.deepEqual(JSON.parse(JSON.stringify(detail.customHeaders)), {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    'Referer': 'https://sadie-shop.site/'
  });
  assert.equal(detail.relatedItems.length, 1);
  assert.equal(detail.relatedItems[0].id, 'av123:mizd-572');

  // 单线路：只有「正片」
  const single = await sandbox.loadDetail('av123:fc2-ppv-1');
  assert.equal(single.episodeItems.length, 1);
  assert.equal(single.episodeItems[0].title, '正片');

  // 播放线路
  reset();
  const res = await sandbox.loadResource({ link: 'av123:mida-880', playerType: 'app' });
  assert.equal(res.length, 1);
  assert.equal(res[0].name, '第 1 集（HLS）');
  assert.equal(res[0].url, 'https://806l.aubrey-store.site/oo5/abc/video.m3u8');
  assert.equal(res[0].playerType, 'app');
  assert.equal(res[0].description, undefined, '默认不请求媒体清单补时长');
  assert.equal(calls.some(c => c.url.includes('aubrey-store.site')), false);
  const withDuration = await sandbox.loadResource({ link: 'av123:mida-880', probeDuration: 'on' });
  assert.equal(withDuration[0].description, '00:06');
  assert.equal(res[0].customHeaders.Referer, 'https://sadie-shop.site/');
  // 第 2 集取流 404 → 明确报错
  await assert.rejects(sandbox.loadResource({ link: 'av123:mida-880:2' }), /播放线路已失效/);
  // 越界集数
  await assert.rejects(sandbox.loadResource({ link: 'av123:fc2-ppv-1:3' }), /没有第 3 集/);
  // 非本模块 ID 不劫持
  assert.equal((await sandbox.loadResource({ id: '550', link: 'tmdb:550' })).length, 0);
  assert.equal((await sandbox.loadResource({ link: 'av123:mida-880', multiSource: 'disabled' })).length, 0);
  // 无效链接
  await assert.rejects(sandbox.loadDetail('av123:bad slug'), /无法识别的详情链接/);
  await assert.rejects(sandbox.loadDetail('av123:missing-404'), /影片不存在/);

  console.log('av123-rex.test.js: all assertions passed');
})().catch(e => { console.error(e); process.exit(1); });
