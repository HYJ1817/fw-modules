'use strict';
/* 离线回归：mock Widget.http，不访问真实站点。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, 'newav-rex.js'), 'utf8');
const HOST = 'https://newav.co';
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

function video(slug, title, extra) {
  return Object.assign({
    id: 100, slug: slug, title: title, titleEn: '',
    cover: '/api/v1/laosiji/img?p=' + encodeURIComponent('/cover/' + slug + '.jpg'),
    durationSec: 3700, rating: 8.4, views: 12000, likes: 3,
    categoryCode: 'cat-7', categories: [{ code: 'cat-7', name: '巨乳' }],
    episodeCount: 1, tags: ['口交', '巨乳'], actorIds: [], actors: [], publishers: [],
    isVipOnly: false, publishedAt: '2026-12-29', status: 'published'
  }, extra || {});
}
const listJson = (items) => ({ items: items, total: 143651, page: 1, pageSize: 24 });
const detailJson = (slug, extra) => Object.assign(video(slug, '在夜行巴士上被灌入违法发情液体 八蜜凛 FNS-286', {
  description: '简介第一段。<b>加粗</b>',
  actors: [{ id: 9, name: '八蜜凛', nameEn: 'Rin Yachi' }],
  publishers: [{ id: 164, name: 'faleno' }],
  categories: [{ code: 'cat-7', name: '巨乳' }, { code: 'cat-10', name: '会员专享' }],
  tags: ['口交', '巨乳', '车震']
}), extra || {});
const playOk = (name) => ({
  url: '/api/v1/laosiji/hls?u=https%3A%2F%2Fcdn.example.net%2F' + name + '.m3u8',
  hlsReady: true, hasSource: true,
  lines: [{ from: '正片', episodes: [{ name: '1', url: '/api/v1/laosiji/hls?u=https%3A%2F%2Fcdn.example.net%2F' + name + '.m3u8' }] }],
  isPreview: false, allowedSec: 3700, needPaywall: false
});
const playPaywall = () => ({
  url: '/api/v1/laosiji/hls?u=https%3A%2F%2Fcdn.example.net%2Fpreview.m3u8',
  hlsReady: true, hasSource: true, lines: [], isPreview: true, allowedSec: 0, needPaywall: true
});
const playPreviewOnly = () => ({
  url: '/api/v1/laosiji/hls?u=https%3A%2F%2Fcdn.example.net%2Fpreview.m3u8',
  hlsReady: true, hasSource: true, lines: [], isPreview: true, allowedSec: 0, needPaywall: false
});

let calls = [];
let mode = {};
function reset() { calls = []; mode = {}; }

function json(status, data) { return { statusCode: status, data: JSON.stringify(data) }; }

/* 模拟站点：/auth/guest 发放 token；/vip/trial 每账号一次；/play-token 免费视频游客可播、会员视频需体验 VIP */
let authSeq = 0;
const trials = Object.create(null);
function body(options) {
  const url = options.url;
  const method = options.method || 'GET';
  const headers = options.headers || {};
  const auth = String(headers['Authorization'] || '');
  const token = auth.replace(/^Bearer\s+/i, '');
  const pathname = url.replace(HOST, '').split('?')[0];
  const query = url.indexOf('?') >= 0 ? url.slice(url.indexOf('?') + 1) : '';

  if (pathname === '/api/v1/auth/guest' && method === 'POST') {
    if (mode.guestFail) return json(500, { message: 'boom' });
    authSeq++;
    const aid = (JSON.parse(options.data || '{}').aid) || 'a0';
    const tok = 'tok-' + aid + '-' + authSeq;
    const now = Math.floor(Date.now() / 1000);
    return json(201, { token: tok, user: { id: authSeq, username: 'g_' + authSeq, isVip: false, points: 0 } });
  }
  if (pathname === '/api/v1/vip/trial' && method === 'POST') {
    if (!token || mode.tokenRejected) return json(401, { message: '登录已过期' });
    if (trials[token]) return json(400, { message: '体验 VIP 仅限领取一次' });
    if (mode.trialFail) return json(400, { message: '活动已结束' });
    trials[token] = true;
    return json(201, { ok: true, expireAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString() });
  }
  if (pathname === '/api/v1/vip/status') {
    if (!token || mode.tokenRejected) return json(401, { message: '登录已过期' });
    if (trials[token]) return json(200, { isVip: true, planName: '月卡', expireAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString() });
    return json(200, { isVip: false, planName: null, expireAt: null });
  }
  if (pathname === '/api/v1/videos' && method === 'GET') {
    if (mode.listFail) return json(503, { message: 'down' });
    if (mode.force404) return json(404, { message: 'not found' });
    if (query.indexOf('categoryCode=nope') >= 0) return json(200, listJson([]));
    return json(200, listJson([
      video('c-laosiji-480e7a0fa29c2e02', '在夜行巴士上被灌入违法发情液体 八蜜凛 FNS-286', { isVipOnly: true, categories: [{ code: 'cat-7', name: '巨乳' }, { code: 'cat-10', name: '会员专享' }] }),
      video('c-laosiji-4ce25a075b8fa51a', '看起来像 Sai Kyaa-tan 18岁 cosplayer'),
      video('c-laosiji-4ce25a075b8fa51a', '重复条目')
    ]));
  }
  if (pathname === '/api/v1/hot-picks') {
    return json(200, { days: [{ date: '2026-12-30', items: [
      video('c-laosiji-480e7a0fa29c2e02', '热榜第一条 FNS-286', { isVipOnly: true }),
      video('c-laosiji-039ad4a155aaa3a6', '热榜第二条', { isVipOnly: false })
    ] }] });
  }
  if (pathname === '/api/v1/search') {
    if (mode.searchFail) return json(400, { message: 'Bad Request' });
    if (decodeURIComponent(query).indexOf('q=zzqq') >= 0) return json(200, { items: [], total: 0, page: 1, pageSize: 24, actors: [], tags: [], articles: [] });
    return json(200, { items: [video('c-laosiji-480e7a0fa29c2e02', '巨乳 FNS-286', { isVipOnly: true })], total: 1, page: 1, pageSize: 24 });
  }
  if (pathname === '/api/v1/tags/by-name/%E5%B7%A8%E4%B9%B3') {
    return json(200, { id: 5, name: '巨乳', count: 45295, videos: [video('c-laosiji-480e7a0fa29c2e02', '巨乳标签条目 FNS-286')] });
  }
  if (pathname.indexOf('/api/v1/tags/by-name/') === 0) {
    return json(404, { message: '标签不存在' });
  }
  if (pathname === '/api/v1/actors/9') return json(200, { id: 9, name: '八蜜凛' });
  if (pathname === '/api/v1/videos/c-laosiji-4ce25a075b8fa51a') {
    return json(200, video('c-laosiji-4ce25a075b8fa51a', '免费视频 看起来像 Sai Kyaa-tan', { isVipOnly: false, durationSec: 0 }));
  }
  if (pathname === '/api/v1/videos/c-laosiji-4ce25a075b8fa51a/related') return json(200, []);
  if (pathname === '/api/v1/videos/c-laosiji-4ce25a075b8fa51a/play-token') {
    if (!token) return json(200, { url: '', hlsReady: false, hasSource: true, lines: [], isPreview: false, allowedSec: 0, needPaywall: false, needRegister: true });
    return json(200, playOk('free'));
  }
  if (pathname === '/api/v1/videos/c-laosiji-480e7a0fa29c2e02') {
    if (mode.detail404) return json(404, { message: '视频不存在或已下架' });
    return json(200, detailJson('c-laosiji-480e7a0fa29c2e02'));
  }
  if (pathname === '/api/v1/videos/c-laosiji-480e7a0fa29c2e02/related') {
    return json(200, [
      video('c-laosiji-480e7a0fa29c2e02', '自己'),
      video('c-laosiji-f2b3eb0f80a0db15', '相关一', { cover: 'https://cover.newav.me/x.jpg' })
    ]);
  }
  if (pathname === '/api/v1/videos/c-laosiji-480e7a0fa29c2e02/play-token') {
    if (mode.tokenRejected) return json(401, { message: '登录已过期' });
    if (!token) return json(200, { url: '', hlsReady: false, hasSource: true, lines: [], isPreview: false, allowedSec: 0, needPaywall: false, needRegister: true, guestLimit: 2 });
    if (trials[token]) return json(200, playOk('full'));
    return json(200, playPaywall());
  }
  if (pathname === '/api/v1/laosiji/hls') {
    return { statusCode: 200, data: '#EXTM3U\n#EXTINF:6.000000,\na.ts\n#EXTINF:4.000000,\nb.ts\n#EXT-X-ENDLIST\n' };
  }
  return json(404, { message: 'Cannot GET ' + pathname });
}

function newHost(store) {
  store = store || Object.create(null);
  return {
    store: store,
    Widget: {
      storage: {
        get: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
        set: (k, v) => { store[k] = v; }
      },
      http: {
        async request(options) {
          calls.push({ url: options.url, method: options.method || 'GET', headers: options.headers || {}, data: options.data, timeout: options.timeout });
          const res = body(options);
          if (res.statusCode >= 400) throw new Error('HTTP ' + res.statusCode + ': fixture response');
          return res;
        },
        async get(url, opts) { return await this.request({ url: url, method: 'GET', headers: opts && opts.headers }); },
        async post(url, data, opts) { return await this.request({ url: url, method: 'POST', headers: opts && opts.headers, data: data }); }
      }
    }
  };
}

function load(store) {
  const host = newHost(store);
  const sandbox = {
    console: { log() {}, warn() {}, error() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, parseFloat, isFinite, RegExp, Promise, Error,
    encodeURIComponent, decodeURIComponent, setTimeout,
    Widget: host.Widget
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'newav-rex.js' });
  return sandbox;
}

(async () => {
  reset();
  let m = load();
  const meta = m.WidgetMetadata;
  assert.equal(meta.id, 'hyj1817.newav.rex');
  assert.equal(meta.version, '0.1.0');
  assert.equal(meta.requiredVersion, '0.0.2');
  for (const mod of meta.modules) assert.equal(typeof m[mod.functionName], 'function', mod.functionName);
  assert.equal(meta.search.functionName, 'search');
  assert.equal(meta.globalParams.find(p => p.name === 'multiSource').value, 'enabled');
  assert.equal(meta.globalParams.find(p => p.name === 'vipTrial').value, 'enabled');

  // 首页：热榜 + 最热去重
  reset();
  calls = [];
  const home = await m.loadHome({});
  assert.equal(home[0].id, 'nav:c-laosiji-480e7a0fa29c2e02');
  assert.equal(home[0].title, '热榜第一条 FNS-286');
  assert.equal(home[0].subtitle, '1:01:40 · 评分 8.4 · VIP');
  assert.equal(home[0].posterPath, HOST + '/api/v1/laosiji/img?p=%2Fcover%2Fc-laosiji-480e7a0fa29c2e02.jpg&w=480&q=75');
  assert.ok(home.some(i => i.id === 'nav:c-laosiji-039ad4a155aaa3a6'));
  const hotCall = calls.find(c => c.url.includes('/api/v1/videos?'));
  assert.ok(hotCall.url.includes('sort=hot'));
  assert.equal(hotCall.headers['Accept-Encoding'], 'identity');
  assert.equal(hotCall.headers['Origin'], HOST);
  assert.equal(hotCall.timeout, 20);

  // 最新翻页、分类排序、热榜周期
  reset(); calls = [];
  const latest = await m.loadLatest({ page: '3' });
  assert.equal(latest.length, 2, '重复条目去重');
  assert.ok(calls[0].url.includes('/api/v1/videos?page=3&pageSize=24&sort=latest'));
  reset(); calls = [];
  await m.loadCategory({ category: 'cat-7', sort: 'hot', page: '2' });
  assert.equal(calls[0].url, HOST + '/api/v1/videos?page=2&pageSize=24&sort=hot&categoryCode=cat-7');
  reset(); calls = [];
  const today = await m.loadRanking({ period: 'today' });
  assert.equal(today.length, 2);
  assert.ok(calls[0].url.includes('/hot-picks?days=1&limit=30'));
  reset(); calls = [];
  await m.loadRanking({ period: 'week' });
  assert.ok(calls[0].url.includes('/hot-picks?days=7&limit=12'));
  reset(); calls = [];
  await assert.rejects(m.loadCategory({ category: 'bad code!' }), /分类无效/);
  assert.equal(calls.length, 0, '非法分类不发请求');

  // 标签
  reset(); calls = [];
  const tagged = await m.loadTag({ tag: '巨乳' });
  assert.equal(tagged.length, 1);
  assert.equal(tagged[0].title, '巨乳标签条目 FNS-286');
  assert.ok(calls[0].url.endsWith('/api/v1/tags/by-name/%E5%B7%A8%E4%B9%B3'));
  reset(); calls = [];
  await assert.rejects(m.loadTag({ tag: '不存在' }), /标签不存在/);

  // 搜索
  reset(); calls = [];
  const found = await m.search({ keyword: 'FNS-286' });
  assert.equal(found.length, 1);
  assert.ok(calls[0].url === HOST + '/api/v1/search?q=FNS-286&page=1&pageSize=24&sort=relevance');
  reset(); calls = [];
  await m.search({ keyword: 'FNS-286', sort: 'latest', page: '2' });
  assert.ok(calls[0].url.includes('sort=relevance'), '非法排序回落 relevance');
  assert.ok(calls[0].url.includes('page=2'));
  reset(); calls = [];
  assert.equal((await m.search({ keyword: '  ' })).length, 0);
  assert.equal(calls.length, 0, '空关键词不发请求');
  reset();
  const empty = await m.search({ keyword: 'zzqq' });
  assert.equal(empty.length, 0);

  // 封面宽度与偏好保存
  reset();
  const narrow = load();
  const withWidth = await narrow.loadLatest({ coverWidth: '360' });
  assert.ok(withWidth[0].posterPath.endsWith('&w=360&q=75'));
  reset(); calls = [];
  const rawCover = await narrow.loadLatest({ coverWidth: '0' });
  assert.equal(rawCover[0].posterPath, HOST + '/api/v1/laosiji/img?p=%2Fcover%2Fc-laosiji-480e7a0fa29c2e02.jpg');
  assert.equal(calls[0].url.includes('width'), false);

  // 详情：公开字段 + 相关 + 会员视频取流
  reset(); calls = [];
  const store = Object.create(null);
  m = load(store);
  const detail = await m.loadDetail('nav:c-laosiji-480e7a0fa29c2e02');
  assert.equal(detail.id, 'nav:c-laosiji-480e7a0fa29c2e02');
  assert.equal(detail.title, '在夜行巴士上被灌入违法发情液体 八蜜凛 FNS-286');
  assert.equal(detail.releaseDate, '2026-12-29');
  assert.equal(detail.duration, 3700);
  assert.equal(detail.durationText, '1:01:40');
  assert.ok(detail.subtitle.includes('VIP'));
  assert.ok(detail.description.startsWith('简介第一段。 加粗'), detail.description.slice(0, 30));
  assert.ok(detail.description.includes('演员：八蜜凛'));
  assert.ok(detail.description.includes('片商：faleno'));
  assert.ok(detail.description.includes('分类：巨乳 / 会员专享'));
  assert.ok(detail.description.includes('标签：口交 / 巨乳 / 车震'));
  assert.ok(detail.description.includes('播放：1.2万'));
  assert.equal(detail.genreTitle, '巨乳 / 会员专享');
  assert.equal(detail.relatedItems.length, 1);
  assert.equal(detail.relatedItems[0].id, 'nav:c-laosiji-f2b3eb0f80a0db15');
  assert.equal(detail.relatedItems[0].posterPath, 'https://cover.newav.me/x.jpg');
  assert.equal(detail.episodeItems.length, 1);
  assert.equal(detail.videoUrl, HOST + '/api/v1/laosiji/hls?u=https%3A%2F%2Fcdn.example.net%2Ffull.m3u8');
  assert.equal(detail.episodeItems[0].videoUrl, detail.videoUrl);
  assert.equal(detail.customHeaders.Referer, HOST + '/');
  assert.ok(detail.episodeItems[0].customHeaders['User-Agent'].includes('Android'));

  // 会员视频：游客领取体验 VIP 后拿到完整地址，同一账号只领一次
  const trialCalls = calls.filter(c => c.url.endsWith('/vip/trial'));
  assert.equal(trialCalls.length, 1);
  assert.equal(trialCalls[0].method, 'POST');
  const guestCalls = calls.filter(c => c.url.endsWith('/auth/guest'));
  assert.equal(guestCalls.length, 2, '游客会话一次 + 体验 VIP 新账号一次');
  assert.equal(JSON.parse(guestCalls[0].data).platform, 'web');
  assert.equal(JSON.parse(guestCalls[0].data).sourceKnown, true);

  // 详情与线路共享缓存：第二次不再请求详情
  reset();
  const res = await m.loadResource({ link: 'nav:c-laosiji-480e7a0fa29c2e02', playerType: 'app' });
  assert.equal(res.length, 1);
  assert.equal(res[0].name, '正片（HLS）');
  assert.equal(res[0].url, detail.videoUrl);
  assert.equal(res[0].playerType, 'app');
  assert.equal(res[0].description, '1:01:40', '单集用详情时长，不再探测 m3u8');
  assert.equal(calls.some(c => c.url.includes('/laosiji/hls')), false, '默认不探测媒体清单');
  assert.equal(calls.some(c => c.url.includes('/api/v1/videos/c-laosiji-480e7a0fa29c2e02?') || c.url.endsWith('/api/v1/videos/c-laosiji-480e7a0fa29c2e02')), false, '详情缓存复用');

  // 非本模块 ID 不劫持
  reset();
  assert.equal((await m.loadResource({ id: '550', link: 'tmdb:550' })).length, 0);
  assert.equal((await m.loadResource({ link: 'nav:c-laosiji-480e7a0fa29c2e02', multiSource: 'disabled' })).length, 0);

  // 详情：404 报错
  reset();
  await assert.rejects(m.loadDetail('nav:bad slug'), /无法识别的详情链接/);
  reset();
  await assert.rejects(m.loadDetail('nav:missing-404'), /视频不存在或已下架/);

  // 会员视频关闭体验 VIP：详情带提示，线路报错
  reset(); calls = [];
  m = load();
  await m.loadHome({ vipTrial: 'disabled' });
  reset(); calls = [];
  const disabled = await m.loadDetail('nav:c-laosiji-480e7a0fa29c2e02');
  assert.ok(disabled.description.includes('播放提示：该视频是会员专享，需在设置开启'));
  assert.equal(disabled.episodeItems, undefined);
  assert.equal(calls.some(c => c.url.endsWith('/vip/trial')), false);

  // 领不到体验 VIP：明确报错，不返回预览地址
  reset(); calls = [];
  mode.trialFail = true;
  await assert.rejects(m.loadResource({ link: 'nav:c-laosiji-480e7a0fa29c2e02', vipTrial: 'enabled' }), /体验 VIP/);
  // 站点故障：503 与改版返回可读错误
  reset(); mode = {}; mode.listFail = true;
  await assert.rejects(m.loadLatest({}), /拒绝访问|请求失败/);
  await assert.rejects(m.loadHot({}), /拒绝访问|请求失败/);
  reset(); mode = {};
  mode = { force404: true };
  await assert.rejects(m.loadHot({}), /列表不存在/, '列表 404 给出下架提示');

  // 免费视频：游客 token 直接可播，不触碰体验 VIP
  reset(); calls = []; mode = {};
  const freePlay = await m.loadResource({ link: 'nav:c-laosiji-4ce25a075b8fa51a' });
  assert.equal(freePlay.length, 1);
  assert.equal(calls.filter(c => c.url.includes('/play-token')).length, 1);
  assert.equal(calls.some(c => c.url.endsWith('/vip/trial')), false, '免费视频不领体验 VIP');
  assert.equal(calls.some(c => c.url.includes('/laosiji/hls')), false, '默认不探测媒体清单');

  // 开启探测时长：请求媒体清单，超时 3 秒
  reset(); calls = [];
  const probePlay = await m.loadResource({ link: 'nav:c-laosiji-4ce25a075b8fa51a', probeDuration: 'on' });
  assert.equal(probePlay[0].description, '00:10');
  const m3u8Call = calls.find(c => c.url.includes('/laosiji/hls'));
  assert.ok(m3u8Call, '探测媒体清单');
  assert.equal(m3u8Call.timeout, 3);

  // 游客 token 被服务端拒绝：换新账号重试一次
  reset(); calls = [];
  const store2 = Object.create(null);
  const host2 = newHost(store2);
  let rejectedOnce = false;
  host2.Widget.http.request = async function (options) {
    calls.push({ url: options.url, method: options.method || 'GET', headers: options.headers || {}, data: options.data });
    if (options.url.includes('/play-token') && !rejectedOnce && options.headers && options.headers['Authorization']) {
      rejectedOnce = true;
      throw new Error('HTTP 401: expired');
    }
    const res = body(options);
    if (res.statusCode >= 400) throw new Error('HTTP ' + res.statusCode + ': fixture response');
    return res;
  };
  const sandbox2 = {
    console: { log() {}, warn() {}, error() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, parseFloat, isFinite, RegExp, Promise, Error,
    encodeURIComponent, decodeURIComponent, setTimeout, Widget: host2.Widget
  };
  sandbox2.globalThis = sandbox2;
  vm.createContext(sandbox2);
  vm.runInContext(source, sandbox2, { filename: 'newav-rex.js' });
  const retried = await sandbox2.loadResource({ link: 'nav:c-laosiji-4ce25a075b8fa51a' });
  assert.equal(retried.length, 1);
  assert.ok(calls.filter(c => c.url.endsWith('/auth/guest')).length >= 2, 'token 被拒后重新登录');

  console.log('newav-rex.test.js: all assertions passed');
})().catch(e => { console.error(e); process.exit(1); });
