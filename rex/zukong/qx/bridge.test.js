'use strict';
/* 离线回归：mock QX 全局（$request/$done/$prefs/$task.fetch），不访问真实站点。
 * 模板里的 __POOL_JSON__ 用假号池替换；真实号池不进入仓库。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const template = fs.readFileSync(path.join(__dirname, 'zukong-rex-bridge.template.js'), 'utf8');
const PREFIX = 'https://txscript.pages.dev/zukong-rex/v1/';
const NOW = Math.floor(Date.now() / 1000);

async function run({ url, method = 'GET', pool, price = 0, bought = 0, badUids = [], bases = null }) {
  const source = template.replace('__POOL_JSON__', JSON.stringify(pool));
  const prefs = Object.create(null);
  const fetched = [];
  let resolveDone;
  const done = new Promise(r => { resolveDone = r; });
  const sandbox = {
    console: { log() {} }, Date, Math, JSON, Object, Array, String, Number, parseInt, isFinite, RegExp, Promise, Error,
    encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
    $request: { url, method },
    $prefs: {
      valueForKey: key => (Object.prototype.hasOwnProperty.call(prefs, key) ? prefs[key] : null),
      setValueForKey: (value, key) => { prefs[key] = value; return true; }
    },
    $task: {
      async fetch(req) {
        fetched.push(req);
        const body = String(req.body || '');
        const uid = (/userId=(\d+)/.exec(body) || [])[1] || '';
        if (badUids.indexOf(uid) >= 0) {
          return { statusCode: 200, body: JSON.stringify({ Code: 401, Msg: '账号失效' }) };
        }
        const statusCode = bases && bases[req.url.split('/appapi')[0]] === false ? 503 : 200;
        if (statusCode === 503) return { statusCode, body: '' };
        return {
          statusCode: 200,
          body: JSON.stringify({
            Code: 200,
            Data: {
              price,
              alreadyBuy: bought,
              videoInfo: { id: 101, title: '池内条目', info: '简介', thumbnail: 'https://img.invalid/p.jpg', gold: price }
            }
          })
        };
      }
    },
    $done: obj => resolveDone(obj)
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'zukong-rex-bridge.template.js' });
  const result = await done;
  return { result, prefs, fetched, body: JSON.parse(result.body) };
}

(async () => {
  const pool = [[111, NOW + 86400], [222, NOW + 172800]];

  // 健康检查
  let out = await run({ url: PREFIX + 'health', pool });
  assert.equal(out.body.ok, true);
  assert.equal(out.body.data.bridge, 'zukong-rex-qx');
  assert.equal(out.body.data.version, '0.3.0');
  assert.equal(out.body.data.activeCandidates, 2);

  // 详情：免费片，直接给出池内账号的播放地址
  out = await run({ url: PREFIX + 'detail?id=101', pool });
  assert.equal(out.body.ok, true);
  assert.equal(out.body.data.locked, false);
  assert.equal(out.body.data.detail.videoInfo.title, '池内条目');
  assert.match(out.body.data.streamUrl, /^https:\/\/[^/]+\/appapi\/getVideoStream\/appkey\/.+\/stream\/index\.m3u8\?/);
  assert.match(out.body.data.streamUrl, /uid=111/);

  // 播放：同一部片复用已选账号
  out = await run({ url: PREFIX + 'play?id=101', pool });
  assert.equal(out.body.ok, true);
  assert.equal(out.body.data.locked, false);
  assert.match(out.body.data.streamUrl, /video_id=101/);

  // 需要购买且未买：如实返回锁定
  out = await run({ url: PREFIX + 'play?id=101', pool, price: 10 });
  assert.equal(out.body.data.locked, true);
  assert.equal(out.body.data.streamUrl, '');
  out = await run({ url: PREFIX + 'detail?id=101', pool, price: 10 });
  assert.equal(out.body.data.locked, true);

  // 已购买：正常给流
  out = await run({ url: PREFIX + 'play?id=101', pool, price: 10, bought: 1 });
  assert.equal(out.body.data.locked, false);
  assert.match(out.body.data.streamUrl, /uid=111/);

  // 第一个 UID 失效：跳过并标记，改用第二个
  out = await run({ url: PREFIX + 'play?id=101', pool, badUids: ['111'] });
  assert.equal(out.body.ok, true);
  assert.match(out.body.data.streamUrl, /uid=222/);
  const state = JSON.parse(out.prefs['zukong-rex-qx-pool-v1']);
  assert.ok(state.bad['111'] > Date.now(), '失效 UID 应进入冷却');

  // 号池全部过期：健康检查报 0 个可用，详情直接给出明确错误
  out = await run({ url: PREFIX + 'health', pool: [[111, NOW - 10]] });
  assert.equal(out.body.ok, true);
  assert.equal(out.body.data.activeCandidates, 0);
  out = await run({ url: PREFIX + 'detail?id=101', pool: [[111, NOW - 10]] });
  assert.equal(out.body.ok, false);
  assert.match(out.body.error, /没有未过期/);

  // 上游 503 时换下一个域名
  const primary = 'https://apiv2.bananami.xyz';
  out = await run({ url: PREFIX + 'detail?id=101', pool, bases: { [primary]: false } });
  assert.equal(out.body.ok, true);
  assert.ok(out.fetched.length >= 2);
  assert.ok(!out.fetched[0].url.startsWith(primary) || out.fetched.length > 1);

  // 路径与请求方法校验
  out = await run({ url: PREFIX + 'list', pool });
  assert.equal(out.body.ok, false);
  assert.match(out.body.error, /不支持的操作/);
  out = await run({ url: PREFIX + 'health', pool, method: 'POST' });
  assert.equal(out.body.ok, false);
  assert.match(out.body.error, /仅接受 GET/);
  out = await run({ url: 'https://example.com/other', pool });
  assert.equal(out.body.ok, false);
  assert.match(out.body.error, /入口路径不匹配/);

  process.stdout.write('PASS zukong-rex bridge tests\n');
})().catch(error => {
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exit(1);
});
