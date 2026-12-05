/* Offline regression: creator-search chain. Mocked upstream only, zero network.
 * Key derivation mirrors probe.py: HMAC-SHA256(key='e0202eee7ef7807f', msg=hex(requestId sans dashes)). */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const zlib = require('node:zlib'), crypto = require('node:crypto');

const src = fs.readFileSync(__dirname + '/tx-rex-bridge.js', 'utf8');
const PREFIX = 'https://txscript.pages.dev/tx-rex/v1/';
const WBASE = 'https://txscript.pages.dev/tx/txxkl7s60j.com/txapi';

function keyFor(rid) {
  return crypto.createHmac('sha256', Buffer.from('e0202eee7ef7807f')).update(Buffer.from(rid.replace(/-/g, ''), 'hex')).digest();
}
function unwrap(buf, rid) {
  const iv = buf.subarray(0, 16), d = crypto.createDecipheriv('aes-256-cbc', keyFor(rid), iv);
  const plain = Buffer.concat([d.update(buf.subarray(16)), d.final()]);
  return JSON.parse(zlib.gunzipSync(plain).toString('utf8'));
}
function resp(data, rid) {
  const body = zlib.gzipSync(Buffer.from(JSON.stringify({ status: 'y', data })));
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-256-cbc', keyFor(rid), iv);
  const ct = Buffer.concat([c.update(body), c.final()]);
  // 必须生成精确 ArrayBuffer:Buffer.concat 的 .buffer 是 8KB pool 共享内存,直接给会把池内垃圾也当成密文。
  const exact = Buffer.concat([iv, ct]);
  const ab = new ArrayBuffer(exact.length);
  new Uint8Array(ab).set(exact);
  return { statusCode: 200, bodyBytes: ab };
}

function runOne(path, apiResponses, seedPrefs) {
  const requests = [];
  const prefs = Object.assign({ 'tx-rex-qx-session-v1': JSON.stringify({ site: 'txxkl7s60j.com', device: 'd', session: 's', token: 'mock_tok', expires: Date.now() + 3600000 }) }, seedPrefs || {});
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('bridge did not respond for ' + path)), 5000);
    const ctx = {
      $request: { url: PREFIX + path, method: 'GET' },
      $prefs: { valueForKey: k => prefs[k] ?? null, setValueForKey: (v, k) => { prefs[k] = v; return true; } },
      $task: {
        fetch: async (o) => {
          const p = o.url.replace(WBASE, '');
          const rid = o.headers.requestId;
          const env = unwrap(Buffer.from(o.bodyBytes), rid);
          requests.push({ path: p, data: env.data });
          const builder = apiResponses[p];
          if (!builder) throw new Error('unexpected upstream ' + p);
          return resp(builder(env.data), rid);
        }
      },
      $done: (r) => {
        clearTimeout(timer);
        try {
          if (!r.body) return resolve({ result: null, requests, raw: r });
          resolve({ result: JSON.parse(r.body), requests, raw: r });
        } catch (e) { reject(e); }
      },
      setTimeout, clearTimeout, Uint8Array, ArrayBuffer, Promise, JSON, Math, Date, Object, Array, String, Number, Boolean, RegExp, Error, TypeError, encodeURIComponent, decodeURIComponent, isFinite, parseInt, parseFloat, console
    };
    try { vm.runInNewContext(src, ctx); } catch (e) { clearTimeout(timer); reject(e); }
  });
}

function creator(id, nick) {
  return { id, nickname: nick, headico: '', sign: 's', category: '', follow_total: '0', fans_total: '1k', movie_total: '3', post_total: '0', relation: '', online: 'y', is_up: 'y' };
}
function work(id) {
  return { id, name: '作品' + id, duration: '00:10:00', img: '/media4/cover/x.bnc', img_type: 'long', canvas: 'long', position: 'normal', type: 'video' };
}

const baseApi = {
  '/search/up': (data) => {
    if (!data.keywords || data.keywords === 'zzzz-none') return { data: [], total: '0', current_page: '1', last_page: '1' };
    return { data: [creator('author-fixture-a', '草莓测试创作者')], total: '1', current_page: '1', last_page: '1' };
  },
  '/search/movie': (data) => {
    return { data: [work('v1'), work('v2'), work('v3')], total: '3', current_page: '1', last_page: '1' };
  }
};

(async () => {
  // 1. 命中创作者 → 链式取作品
  const hit = await runOne('search?q=' + encodeURIComponent('草莓') + '&covers=0', baseApi);
  assert.equal(hit.result && hit.result.ok, true, 'got: ' + JSON.stringify(hit.raw && hit.raw.body).slice(0, 160));
  const paths = hit.requests.map(r => r.path);
  assert.equal(paths.filter(p => p === '/search/up').length, 1, 'up 查询一次,实际: ' + paths.join(','));
  assert.equal(paths.filter(p => p === '/search/movie').length, 1, '作品查询一次');
  assert.equal(hit.result.data.length, 3, '返回创作者的全部作品');
  assert.equal(hit.requests.find(r => r.path === '/search/up').data.keywords, '草莓', 'keywords 用复数字段');
  assert.equal(hit.requests.find(r => r.path === '/search/movie').data.home_id, 'author-fixture-a', '作品带创作者 home_id');
  assert.equal(hit.requests.find(r => r.path === '/search/movie').data.keyword, undefined, '不再传被服务端忽略的 keyword');
  assert.deepEqual(hit.result.searchMeta, {kind:'creator',hits:1,works:3});
  assert.equal(hit.result.data[0].creator, '草莓测试创作者', '作品标注创作者昵称');
  console.log('PASS creator hit chain: keywords→up→works, 3 items, meta+attribution correct');

  // 2. 无命中 → 空结果,不回退全站最新
  const miss = await runOne('search?q=' + encodeURIComponent('zzzz-none') + '&covers=0', baseApi);
  assert.equal(miss.result.ok, true);
  assert.equal(miss.result.data.length, 0, '无命中必须为空');
  assert.equal(miss.requests.filter(r => r.path === '/search/movie').length, 0, '无创作者时不再拉作品');
  console.log('PASS miss returns empty, zero fallback to latest feed');

  // 3. 多创作者合并 + 去重
  const multiApi = {
    '/search/up': () => ({ data: [creator('author-fixture-a', '草莓测试创作者'), creator('author-fixture-b', '另一位')], total: '2', last_page: '1', current_page: '1' }),
    '/search/movie': (data) => ({
      data: data.home_id === 'author-fixture-a' ? [work('a1'), work('shared')] : [work('b1'), work('shared')],
      total: 'x', current_page: '1', last_page: '1'
    })
  };
  const multi = await runOne('search?q=x&covers=0', multiApi);
  assert.equal(multi.result.data.length, 3, '合并后按 id 去重,得到: ' + multi.result.data.map(v => v.id).join(','));
  const homes = multi.requests.filter(r => r.path === '/search/movie').map(r => r.data.home_id).sort();
  assert.deepEqual(homes, ['author-fixture-a', 'author-fixture-b'], '每个命中创作者都拉作品');
  console.log('PASS multi-creator merge with cross-call dedup');

  console.log('ALL creator-search regressions passed (network: 0)');
})().catch(e => { console.error('FAIL:', e && e.message); process.exit(1); });
