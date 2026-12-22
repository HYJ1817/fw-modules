'use strict';
/* Offline-only VM tests. Fictional IDs / .invalid URLs, no service credentials. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'tx-rex.js'), 'utf8');
const BASE = 'https://txscript.pages.dev/tx-rex/v1';
const fixture = {
  id: 'fixture_alpha', title: '离线测试条目', description: '测试简介', duration: 123,
  cover: 'https://encrypted.invalid/cover',
  streams: [
    { name: '线路甲', url: 'https://media.invalid/a.m3u8?sign=first', headers: { Referer: 'https://origin.invalid/' } },
    { name: '线路乙', url: 'https://media.invalid/b.m3u8', headers: { Referer: 'https://origin.invalid/', 'User-Agent': 'fixture-agent' } }
  ]
};
function json(value) { return JSON.parse(JSON.stringify(value)); }
function clone(value) { return json(value); }
function env(handler) {
  const calls = [];
  const sandbox = {
    Widget: { http: { async get(url, options) {
      calls.push({ url, options: clone(options) });
      const data = typeof handler === 'function' ? await handler(url, calls.length) : handler;
      return clone(data);
    } } },
    require: undefined, fetch: undefined, URL: undefined, URLSearchParams: undefined,
    Buffer: undefined, ArrayBuffer: undefined, Uint8Array: undefined, atob: undefined, btoa: undefined,
    setTimeout: undefined, console: { log() { throw Error('Unexpected logging'); } }
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { timeout: 1000, filename: 'tx-rex.js' });
  return { module: sandbox, calls };
}
function ok(data) { return { statusCode: 200, data: { ok: true, data } }; }
function searchOk(data) { return { statusCode: 200, data: { ok: true, data, searchMeta: {kind:'creator'} } }; }
function detail(data) { return env(ok(data || fixture)); }
async function officialContracts() {
  if (!process.argv.includes('--official-contracts')) return;
  // Pipe the unmodified official contracts.mjs on stdin; no downloaded files needed.
  const text = fs.readFileSync(0, 'utf8');
  const contract = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
  const e = env(url => url.endsWith('/health')
    ? { statusCode: 200, data: { ok: true, bridge: 'tx-rex-qx', version: '1.0.4' } }
    : url.endsWith('/nav') ? ok([{ id: '1', name: '精选' }])
    : url.includes('/detail?') ? ok(fixture) : url.includes('/search?') ? searchOk([{...fixture, creator:'创作者甲'}]) : ok([fixture]));
  await test('official Rex validateManifest: zero errors or warnings', async () => {
    assert.deepEqual(contract.validateManifest(json(e.module.WidgetMetadata)), []);
  });
  await test('official Rex validateResult: every entry plus detail and stream has zero issues', async () => {
    for (const entry of e.module.WidgetMetadata.modules) {
      const args = entry.type === 'stream' ? { link: 'txqx:fixture_alpha' } : { nav: '1', page: '2', keyword: '测试' };
      const raw = json(await e.module[entry.functionName](args));
      assert.deepEqual(contract.validateResult(raw, contract.resultKind(json(entry))), [], entry.functionName);
    }
    assert.deepEqual(contract.validateResult(json(await e.module.loadDetail('txqx:fixture_alpha')), 'detail'), []);
    assert.deepEqual(contract.validateResult(json(await e.module.search({ keyword: '测试' })), 'list'), []);
  });
}
let passed = 0;
async function test(name, callback) {
  await callback();
  passed++;
  process.stdout.write('PASS ' + name + '\n');
}
async function rejects(callback, pattern) { await assert.rejects(callback, pattern); }
async function main() {
  await test('metadata: official globals, strings, resource discovery and no caches', async () => {
    const { module: m } = env(ok([]));
    const meta = json(m.WidgetMetadata);
    assert.equal(meta.id, 'hyj1817.tx.qx.home');
    assert.equal(meta.title, '糖心 Vlog');
    assert.equal(meta.version, '1.0.4');
    assert.equal(meta.detailCacheDuration, 0);
    assert.equal(meta.requiredVersion, '0.0.2');
    for (const entry of meta.modules) {
      assert.equal(typeof m[entry.functionName], 'function');
      assert.equal(entry.cacheDuration, 0);
      for (const p of entry.params) {
        if ('value' in p) assert.equal(typeof p.value, 'string');
        for (const opt of p.enumOptions || []) assert.equal(typeof opt.value, 'string');
      }
    }
    assert.deepEqual(meta.modules.find(x => x.type === 'stream'), {
      id: 'loadResource', title: '糖心 QX 播放线路', functionName: 'loadResource', type: 'stream', cacheDuration: 0, params: []
    });
  });
  await test('featured: object JSON, stable txqx links, duration and no cover fetching', async () => {
    const e = env(ok([fixture]));
    const items = json(await e.module.loadFeatured({ page: '2' }));
    assert.equal(e.calls[0].url, BASE + '/list?nav=1&page=2');
    assert.equal(e.calls.length, 1);
    assert.deepEqual(items[0], { id: 'txqx:fixture_alpha', type: 'url', mediaType: 'tv', title: fixture.title,
      link: 'txqx:fixture_alpha', description: fixture.description, duration: 123 });
    assert.equal(e.calls[0].options.headers['Cache-Control'], 'no-cache, no-store');
  });
  await test('latest maps nav=2; invalid pages default to page 1', async () => {
    const e = env(ok([]));
    for (const page of ['0', '-2', '2junk', '1&nav=21', 'Infinity']) {
      assert.deepEqual(json(await e.module.loadLatest({ page })), []);
      assert.equal(e.calls.at(-1).url, BASE + '/list?nav=2&page=1');
    }
    await e.module.loadLatest({ page: '3' });
    assert.equal(e.calls.at(-1).url, BASE + '/list?nav=2&page=3');
  });
  await test('all eight category IDs, Chinese aliases and default', async () => {
    const e = env(ok([]));
    for (const [name, id] of Object.entries({ '精选': '1', '最新': '2', '原创': '4', '网黄': '7', '福利姬': '8', '典藏': '20', AV: '9', '国产': '21' })) {
      await e.module.loadCategory({ nav: id, page: '2' });
      assert.equal(e.calls.at(-1).url, BASE + '/list?nav=' + id + '&page=2');
      await e.module.loadCategory({ category: name });
      assert.equal(e.calls.at(-1).url, BASE + '/list?nav=' + id + '&page=1');
    }
    await e.module.loadCategory();
    assert.equal(e.calls.at(-1).url, BASE + '/list?nav=1&page=1');
    const before = e.calls.length;
    await rejects(() => e.module.loadCategory({ nav: '999' }), /未知分类/);
    assert.equal(e.calls.length, before);
  });
  await test('list: JSON string/BOM, duplicate removal, invalid records skipped', async () => {
    const e = env({ statusCode: 200, data: '\uFEFF' + JSON.stringify({ ok: true, data: [fixture, fixture, null, { id: '../bad', title: 'bad' }] }) });
    assert.equal((await e.module.loadFeatured()).length, 1);
    const numeric = env(ok([{ id: 42, title: '数字测试', duration: '23', cover: fixture.cover }]));
    const item = (await numeric.module.loadFeatured())[0];
    assert.equal(item.link, 'txqx:42');
    assert.equal(item.duration, 23);
    assert.ok(!('posterPath' in item));
    const hms = env(ok([{ id: 43, title: '时长测试', duration: '01:02:03' }]));
    assert.equal((await hms.module.loadFeatured())[0].duration, 3723);
  });
  await test('list: non-array and wholly invalid content fail helpfully', async () => {
    await rejects(() => env(ok({})).module.loadFeatured(), /列表响应格式/);
    await rejects(() => env(ok([{ title: 'missing id' }])).module.loadFeatured(), /没有有效条目/);
  });
  await test('detail: fixed string argument, real playback URL plus stable link and fresh calls', async () => {
    const e = detail();
    const a = json(await e.module.loadDetail('txqx:fixture_alpha'));
    const b = json(await e.module.loadDetail('txqx%3Afixture_alpha'));
    assert.equal(a.title, fixture.title);
    assert.equal(a.episodeItems.length, 1);
    assert.equal(a.episodeItems[0].link, 'txqx:fixture_alpha');
    assert.equal(a.episodeItems[0].title, '正片');
    assert.equal(a.episodeItems[0].videoUrl, fixture.streams[0].url);
    assert.equal(a.videoUrl, fixture.streams[0].url);
    assert.deepEqual(a.customHeaders, fixture.streams[0].headers);
    assert.ok(!('posterPath' in a));
    assert.deepEqual(a, b);
    assert.equal(e.calls.length, 2);
    assert.ok(e.calls.every(c => c.url === BASE + '/detail?id=fixture_alpha'));
  });
  await test('detail: app player preference reaches the item and episode without caching', async () => {
    const e = detail();
    const item = json(await e.module.loadDetail('txqx:fixture_alpha', { playerType: 'app' }));
    assert.equal(item.playerType, 'app');
    assert.equal(item.episodeItems[0].playerType, 'app');
    assert.equal(item.videoUrl, fixture.streams[0].url);
    assert.deepEqual(item.customHeaders, fixture.streams[0].headers);
    assert.equal(e.calls[0].url, BASE + '/detail?id=fixture_alpha');
    const defaultItem = json(await e.module.loadDetail('txqx:fixture_alpha'));
    assert.ok(!('playerType' in defaultItem));
    assert.ok(!('playerType' in defaultItem.episodeItems[0]));
    assert.equal(e.calls.length, 2);
  });
  await test('detail: system preference is allowed; optional or invalid params keep automatic playback', async () => {
    const e = detail();
    for (const playerType of ['system', 'SYSTEM', 'APP']) {
      const item = await e.module.loadDetail('txqx:fixture_alpha', { playerType });
      assert.equal(item.playerType, playerType.toLowerCase());
      assert.equal(item.episodeItems[0].playerType, playerType.toLowerCase());
    }
    const baseline = json(await e.module.loadDetail('txqx:fixture_alpha'));
    for (const params of [undefined, null, {}, false, 0, '', [], { playerType: 'auto' },
      { playerType: 'invalid' }, { playerType: null }, { playerType: 42 }]) {
      assert.deepEqual(json(await e.module.loadDetail('txqx:fixture_alpha', params)), baseline);
    }
  });
  await test('detail: cover opt-out is passed to the bridge and honored with player preference', async () => {
    const e = detail({ ...fixture, cover: BASE + '/cover?t=bW9ja190b2tlbg' });
    const item = await e.module.loadDetail('txqx:fixture_alpha', { playerType: 'app', showCovers: 'disabled' });
    assert.equal(e.calls[0].url, BASE + '/detail?id=fixture_alpha&covers=0');
    assert.ok(!('posterPath' in item));
    assert.equal(item.playerType, 'app');
    assert.equal(item.episodeItems[0].playerType, 'app');
  });
  await test('detail: invalid links fail before any network; diagnostic link has no media', async () => {
    const e = detail();
    for (const link of [undefined, null, {}, { link: 'txqx:fixture_alpha' }, 'https://foreign.invalid', 'txqx:../id', 'txqx:%0a']) {
      await rejects(() => e.module.loadDetail(link), /无法识别/);
    }
    assert.deepEqual(json(await e.module.loadDetail('txqx:notice')), []);
    assert.equal(e.calls.length, 0);
  });
  await test('detail: rejects mismatched IDs and absent streams shape', async () => {
    await rejects(() => detail({ ...fixture, id: 'other' }).module.loadDetail('txqx:fixture_alpha'), /详情响应格式/);
    await rejects(() => detail({ ...fixture, streams: null }).module.loadDetail('txqx:fixture_alpha'), /详情响应格式/);
  });
  await test('resources: all lines preserved with official customHeaders / Referer', async () => {
    const e = detail();
    const lines = json(await e.module.loadResource({ link: 'txqx:fixture_alpha' }));
    assert.deepEqual(lines, fixture.streams.map(s => ({ name: s.name, url: s.url, customHeaders: s.headers })));
    assert.equal(e.calls.length, 1);
    assert.equal(e.calls[0].url, BASE + '/detail?id=fixture_alpha&covers=0');
    const disabled = json(await e.module.loadResource({ link: 'txqx:fixture_alpha', multiSource: 'disabled' }));
    assert.deepEqual(disabled, []);
    assert.equal(e.calls.length, 1);
    const withPlayer = json(await e.module.loadResource({ link: 'txqx:fixture_alpha', playerType: 'app' }));
    assert.equal(withPlayer[0].playerType, 'app');
  });
  await test('resources: standalone host context id fallback; no other module ID hijack', async () => {
    const e = detail();
    assert.equal((await e.module.loadResource({ id: 'txqx:fixture_alpha' })).length, 2);
    await rejects(() => e.module.loadResource({ id: '42' }), /有效的 txqx/);
    await rejects(() => e.module.loadResource({ link: 'foreign:42' }), /有效的 txqx/);
    assert.equal(e.calls.length, 1);
  });
  await test('resources: repeated calls refresh signed URLs, never reuse global detail state', async () => {
    const e = env((url, n) => ok({ ...fixture, streams: [{ ...fixture.streams[0], url: 'https://media.invalid/a.m3u8?v=' + n }] }));
    await e.module.loadDetail('txqx:fixture_alpha');
    const a = await e.module.loadResource({ link: 'txqx:fixture_alpha' });
    const b = await e.module.loadResource({ link: 'txqx:fixture_alpha' });
    assert.match(a[0].url, /v=2$/);
    assert.match(b[0].url, /v=3$/);
    assert.equal(e.calls.length, 3);
  });
  await test('resources: filter unsafe URLs and CRLF headers; preserve valid extra headers', async () => {
    const f = clone(fixture);
    f.streams = [
      { name: '', url: 'javascript:bad', headers: {} },
      { name: '', url: 'https://media.invalid/ok.m3u8', headers: { Referer: 'https://origin.invalid/', 'X-Good': 'yes', 'X-Bad': 'a\r\nb', 'Bad Name': 'bad', Null: null } },
      { name: 'bad', url: 'https://user:password@media.invalid/stream' },
      { name: 'bad', url: 'https://media.invalid/a\nheader' }
    ];
    const lines = json(await detail(f).module.loadResource({ link: 'txqx:fixture_alpha' }));
    assert.equal(lines.length, 1);
    assert.equal(lines[0].name, '线路 2');
    assert.deepEqual(lines[0].customHeaders, { Referer: 'https://origin.invalid/', 'X-Good': 'yes' });
  });
  await test('resources: missing or wholly invalid lines produce actionable error', async () => {
    for (const streams of [[], [{ name: 'bad', url: 'data:bad' }]]) {
      await rejects(() => detail({ ...fixture, streams }).module.loadResource({ link: 'txqx:fixture_alpha' }), /暂无可播放线路/);
    }
  });
  await test('search: blank and overlong queries do not call upstream', async () => {
    const e = env(searchOk([]));
    await e.module.search({ keyword: '测试' });
    assert.deepEqual(json(await e.module.search({ keyword: '  ' })), []);
    await rejects(() => e.module.search({ keyword: '字'.repeat(81) }), /最多 80/);
    assert.equal(e.calls.length, 1);
  });
  await test('new categories map to namespaced IDs', async () => {
    const e = env(ok([]));
    await e.module.loadCategory({nav:'Vlog', page:2});
    await e.module.loadCategory({nav:'糖心原创专题'});
    assert.deepEqual(e.calls.map(x=>x.url), [BASE+'/list?nav=vlog-18&page=2', BASE+'/list?nav=block-1&page=1']);
  });
  await test('covers: only local bridge URL; opt-out preserves list', async () => {
    const cover=BASE+'/cover?t=bW9ja190b2tlbg';
    const e=env(ok([{...fixture, cover}]));
    assert.equal((await e.module.loadFeatured())[0].posterPath,cover);
    assert.equal((await e.module.loadFeatured({showCovers:'disabled'}))[0].posterPath,undefined);
    assert.match(e.calls[1].url,/covers=0$/);
    assert.equal((await detail({...fixture,cover}).module.loadDetail('txqx:fixture_alpha')).posterPath,cover);
  });
  await test('search: creator label, encoded q, page propagation and list mapping', async () => {
    const e = env(searchOk([{...fixture, creator:'创作者甲'}]));
    const list = await e.module.search({ experimentalSearch: 'enabled', keyword: '测试 & ?', page: '2' });
    assert.equal(e.calls[0].url, BASE + '/search?q=' + encodeURIComponent('测试 & ?') + '&page=2');
    assert.equal(list[0].link, 'txqx:fixture_alpha');
    assert.equal(list[0].subtitle, '创作者：创作者甲');
    await rejects(() => env(ok([fixture])).module.search({keyword:'测试'}), /更新 QX 桥接脚本到 1.0.2/);
  });
  await test('QX missing: raw HTML / empty / malformed envelopes explain rewrite and MITM', async () => {
    for (const data of ['<!doctype html><h1>404</h1>', '', null, {}, { ok: 'true' }, []]) {
      await rejects(() => env({ statusCode: 200, data }).module.loadFeatured(), /QX.*重写.*MITM/);
    }
  });
  await test('HTTP statusCode checked, including precedence over misleading status', async () => {
    for (const statusCode of [301, 401, 403, 404, 429, 500, 503]) {
      const e = env({ statusCode, status: 200, data: { ok: true, data: [fixture] } });
      await rejects(() => e.module.loadFeatured(), new RegExp('HTTP ' + statusCode + '.*QX.*MITM'));
    }
    const e = env({ statusCode: 200, status: 404, data: { ok: true, data: [] } });
    assert.deepEqual(json(await e.module.loadFeatured()), []);
  });
  await test('real Rex non-2xx throw / network error sanitized and friendly', async () => {
    for (const message of ['HTTP 404: <html>secret-body</html>', 'HTTP 502: secret-token', 'network secret-token']) {
      const e = env(() => { throw Error(message); });
      await assert.rejects(() => e.module.loadFeatured(), error => {
        assert.match(error.message, /QX.*重写.*MITM/);
        assert.ok(!error.message.includes('secret'));
        return true;
      });
    }
  });
  await test('bridge {ok:false,error}: safe message retained on each data endpoint', async () => {
    const e = env({ statusCode: 200, data: { ok: false, error: '会话暂不可用，请稍后重试' } });
    const calls = [
      () => e.module.loadFeatured(), () => e.module.loadDetail('txqx:fixture_alpha'),
      () => e.module.loadResource({ link: 'txqx:fixture_alpha' }),
      () => e.module.search({ experimentalSearch: 'enabled', keyword: '测试' })
    ];
    for (const fn of calls) await rejects(fn, /会话暂不可用，请稍后重试/);
  });
  await test('bridge diagnostic validates health identity/version and nav', async () => {
    const e = env(url => url.endsWith('/health')
      ? { statusCode: 200, data: { ok: true, bridge: 'tx-rex-qx', version: '1.0.4' } }
      : ok([{ id: 1, name: '精选' }, { id: '2', name: '最新' }]));
    const list = await e.module.loadBridgeStatus();
    assert.equal(list.length, 1);
    assert.match(list[0].description, /精选=1 \/ 最新=2/);
    assert.match(list[0].subtitle, /不代表.*真机/);
    assert.equal(e.calls[0].url, BASE + '/health');
    assert.equal(e.calls[1].url, BASE + '/nav');
    for (const version of ['0.1.0', '1.0.3', '1.0.5', null]) {
      await rejects(() => env({ statusCode: 200, data: { ok: true, bridge: 'tx-rex-qx', version } }).module.loadBridgeStatus(), /标识或协议版本不符/);
    }
    const bad = env({ statusCode: 200, data: { ok: true, bridge: 'wrong', version: '1.0.4' } });
    await rejects(() => bad.module.loadBridgeStatus(), /标识或协议版本不符/);
  });
  await test('runtime only uses Widget HTTP; no binary / Node / browser dependencies', async () => {
    assert.ok(!/\b(?:require|fetch|URLSearchParams|ArrayBuffer|Uint8Array|base64Data|module\.exports)\s*\(/.test(source));
    assert.ok(!/Widget\.(?:storage|sharedCache|html)/.test(source));
    const e = detail();
    await e.module.loadDetail('txqx:fixture_alpha');
    await e.module.loadResource({ link: 'txqx:fixture_alpha' });
    assert.ok(e.calls.every(c => c.url.startsWith(BASE)));
  });
  await officialContracts();
  process.stdout.write('\n' + passed + ' test groups passed; offline mocks only, not Rex/QX device acceptance.\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
