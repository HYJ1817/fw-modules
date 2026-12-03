/**
 * 51吃瓜 单测：元信息、链接编解码、列表/详情解析、播放取流（夹具 mock，不依赖外网）
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const jsdom = require("jsdom");
const JQ = fs.readFileSync(path.join(ROOT, "node_modules/jquery/dist/jquery.js"), "utf8");
function htmlLoad(h) {
  const d = new jsdom.JSDOM(String(h || "<html></html>"), { runScripts: "outside-only" });
  d.window.eval(JQ);
  return d.window.jQuery;
}

const LIST = `<html><body>
<a href="/archives/123456/"><div class="post-card" id="post-card-123456">
  <div class="blog-background" x-bg-loader-url="https://pic.example/a.jpeg"></div>
  <h2 class="post-card-title">测试条目一</h2>
  <span class="post-card-meta">瓜农 · 12-01</span>
</div></a>
<a href="/archives/123457/"><div class="post-card" id="post-card-123457">
  <div class="blog-background" x-bg-loader-url="https://pic.example/b.jpeg"></div>
  <h2 class="post-card-title">测试条目二</h2>
</div></a>
</body></html>` + " ".repeat(2400);

// 站点的 m3u8 在 JSON 里，斜杠是转义的
const DETAIL = `<html><body><h1>测试详情标题</h1>
<div class="blog-background" x-bg-loader-url="https://pic.example/c.jpeg"></div>
<div class="post-content">这里是简介</div>
<script>var cfg={"src":"https:\\/\\/hls.example.com\\/a\\/index.m3u8?auth_key=1-2-3","hd":"https:\\/\\/hls.example.com\\/b\\/hd.m3u8?auth_key=4-5-6"};</script>
</body></html>` + " ".repeat(2400);

const ONE = `<html><body><h1>单线路</h1>
<script>var cfg={"src":"https:\\/\\/hls.example.com\\/only\\/index.m3u8?auth_key=7-8-9"};</script>
</body></html>` + " ".repeat(2400);

function load(responses) {
  const requested = [];
  const ctx = {
    console: { log() {}, error() {} },
    Date, JSON, Math, Promise, String, Number, Object, Array, Error, RegExp, setTimeout, URL,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    Widget: {
      http: {
        get: async (url) => {
          requested.push(url);
          const hit = Object.keys(responses).find((k) => url.indexOf(k) >= 0);
          return { data: hit ? responses[hit] : "", status: hit ? 200 : 404 };
        },
      },
      html: { load: htmlLoad },
      sharedCache: null,
      storage: null,
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "widgets/gua51.js"), "utf8"), ctx, { filename: "gua51.js" });
  ctx.__requested = requested;
  return ctx;
}

function testMetadata() {
  const w = load({});
  const m = w.WidgetMetadata;
  assert.strictEqual(m.id, "hyj1817.gua51.home");
  assert.ok(m.icon && m.icon.startsWith("https://"));
  assert.ok(m.modules.every((x) => x.id && x.type), "每个模块都要有 id 与 type");
  assert.strictEqual(m.modules.filter((x) => x.type === "stream").length, 1);
  assert.ok(m.search && m.search.functionName === "search");
  assert.ok(m.globalParams.some((p) => p.name === "multiSource"), "播放源必须受聚合开关控制");
  assert.ok(m.globalParams.some((p) => p.name === "site"), "站点域名要可切换");
}

function testLinkCodec() {
  const w = load({});
  assert.strictEqual(w.guaMakeLink("123456"), "gua51:123456");
  assert.strictEqual(w.guaMakeLink("123456", 3), "gua51:123456-3");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.guaParseLink("gua51:123456-2"))), { id: "123456", ep: 2 });
  assert.strictEqual(w.guaParseLink(encodeURIComponent("gua51:123456-2")).ep, 2);
  assert.strictEqual(w.guaParseLink("huangguo:1:1"), null);
  assert.strictEqual(w.guaParseLink("gua51:abc"), null);
  assert.strictEqual(w.guaParseLink("gua51:notice"), null);
}

function testAes() {
  // 与 node:crypto 交叉校验纯 JS AES-128-CBC 实现
  const w = load({});
  const crypto = require("crypto");
  const plain = Buffer.from("0123456789abcdef0123456789abcdef", "utf8");
  const cipher = crypto.createCipheriv("aes-128-cbc", Buffer.from(w.GUA_IMG_KEY), Buffer.from(w.GUA_IMG_IV));
  cipher.setAutoPadding(false);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const out = w.guaAesCbcDecrypt(Array.from(encrypted), w.GUA_IMG_KEY, w.GUA_IMG_IV);
  assert.strictEqual(Buffer.from(out).toString("hex"), plain.toString("hex"), "AES 解密要与 node:crypto 一致");
  // base64 编码往返
  assert.strictEqual(Buffer.from(w.guaBase64(Array.from(plain)), "base64").toString("hex"), plain.toString("hex"));
}

function testCategoryMap() {
  const w = load({});
  assert.strictEqual(w.GUA_CATEGORIES["热门大瓜"], "rdsj");
  assert.strictEqual(Object.keys(w.GUA_CATEGORIES).length, 14);
}

async function testList() {
  const w = load({ "/": LIST, "/page/2/": LIST, "/category/rdsj/": LIST, "/search/": LIST });
  const items = await w.loadLatest({ page: "1" });
  assert.strictEqual(items.length, 2, "应解析出两条");
  assert.strictEqual(items[0].title, "测试条目一");
  assert.strictEqual(items[0].link, "gua51:123456");
  // 封面默认关闭：密文封面要解密，默认不显示，posterPath 应被清掉
  assert.strictEqual(items[0].posterPath, undefined, "默认关闭封面");
  const withCover = await w.loadLatest({ page: "1", cover: "first3" });
  assert.ok(withCover.length >= 2);

  const cat = await w.loadCategory({ category: "热门大瓜", page: "1" });
  assert.ok(cat.length >= 2);
  assert.ok(w.__requested.some((u) => /\/category\/rdsj\//.test(u)), "分类应映射到 slug rdsj");

  // 宿主传 slug 也要能用
  const cat2 = await w.loadCategory({ category: "rdsj", page: "1" });
  assert.ok(cat2.length >= 2);

  const found = await w.search({ keyword: "黑料", page: "1" });
  assert.ok(found.length >= 2);
  assert.ok(w.__requested.some((u) => /\/search\/%E9%BB%91%E6%96%99\//.test(u)), "搜索要 URL 编码");

  const paged = await w.loadLatest({ page: "2" });
  assert.ok(w.__requested.some((u) => /\/page\/2\//.test(u)), "第二页应走 /page/2/");
  assert.ok(paged.length >= 2);
}

async function testDetail() {
  const w = load({ "/archives/123456/": DETAIL });
  const d = await w.loadDetail("gua51:123456");
  assert.ok(d, "详情应返回对象");
  assert.strictEqual(d.title, "测试详情标题");
  assert.strictEqual(d.episodeItems.length, 2, "两条线路应成为两集");
  assert.strictEqual(d.episodeItems[0].link, "gua51:123456-1");
  assert.ok(/简介/.test(d.description));

  const single = load({ "/archives/123457/": ONE });
  const d2 = await single.loadDetail("gua51:123457");
  assert.strictEqual(d2.episodeItems.length, 1, "单线路只给一集");
  assert.strictEqual(d2.episodeItems[0].episodeName, "正片");
}

async function testResource() {
  const w = load({ "/archives/123456/": DETAIL });
  const sources = await w.loadResource({ link: "gua51:123456-2" });
  assert.strictEqual(sources.length, 2, "两条线路都要下发");
  assert.ok(/\/b\/hd\.m3u8/.test(sources[0].url), "ep=2 应取第二条线路");
  assert.strictEqual(sources[0].playerType, "app");
  assert.ok(sources[0].customHeaders.Referer, "要带 Referer");

  const off = await w.loadResource({ multiSource: "disabled", link: "gua51:123456-1" });
  assert.strictEqual(off.length, 0, "关闭聚合应直接返回空");

  const bad = await w.loadResource({ link: "gua51:notice" });
  assert.strictEqual(bad.length, 0);
}

async function testFailure() {
  const w = load({});
  const out = await w.loadLatest({ page: "1" });
  assert.ok(Array.isArray(out) && out.length === 1 && /51吃瓜/.test(out[0].title), "失败应给提示条目");
  assert.strictEqual(await w.loadDetail("bad-link"), null);
  assert.strictEqual((await w.search({ keyword: "  " })).length, 0);
}

(async () => {
  testMetadata();
  testLinkCodec();
  testAes();
  testCategoryMap();
  await testList();
  await testDetail();
  await testResource();
  await testFailure();
  console.log("gua51 tests passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
