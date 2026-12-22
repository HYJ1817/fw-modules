/**
 * 糖心 Vlog 单测：索引解析、分类/博主筛选、搜索打分、详情与线路（不依赖外网）
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const jsdom = require(path.join(ROOT, "node_modules/jsdom"));
const JQ = fs.readFileSync(path.join(ROOT, "node_modules/jquery/dist/jquery.js"), "utf8");
function htmlLoad(h) {
  const d = new jsdom.JSDOM(String(h || "<html></html>"), { runScripts: "outside-only" });
  d.window.eval(JQ);
  return d.window.jQuery;
}

const INDEX = [
  ["aaaaaaaa", "【丝袜】测试作品一", "Nana", ["丝袜", "剧情"], "21:56", "m1", "简介一"],
  ["bbbbbbbb", "【调教】测试作品二", "桥本香菜", ["调教", "黑丝"], "18:00", "m2", "简介二"],
  ["cccccccc", "无标签作品", "Nana", [], "10:00", "m3", ""],
];

const DETAIL_HTML = `<html><body>
  <div class="video-meta">
    <h1>【丝袜】测试作品一</h1>
    <div class="row"><a href="/artists/nana">Nana 全部作品</a><time>2026-12-19</time>
      <span>21:56</span><span>1080P</span></div>
    <a class="tag-link">丝袜</a><a class="tag-link">剧情</a>
  </div>
  <video id="player" data-src="https://t.5gcdn.xyz/videos/m1/index.m3u8" poster="https://t.5gcdn.xyz/videos/m1/cover.jpg"></video>
  <div class="video-about"><p>这是一段简介</p></div>
</body></html>`;

function load(responses) {
  const requested = [];
  const ctx = {
    console: { log() {}, error() {}, warn() {} },
    Date, JSON, Math, Promise, String, Number, Object, Array, Error, RegExp, setTimeout, URL,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    Widget: {
      http: {
        get: async (url, options) => {
          requested.push({ url, headers: (options && options.headers) || {} });
          const hit = Object.keys(responses).find((key) => url.indexOf(key) >= 0);
          return { data: hit ? responses[hit] : "", status: hit ? 200 : 404 };
        },
      },
      html: { load: htmlLoad },
      sharedCache: null,
      storage: null,
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "widgets/tangxin.js"), "utf8"), ctx, { filename: "tangxin.js" });
  ctx.__requested = requested;
  return ctx;
}

function testMetadata() {
  const w = load({});
  const meta = w.WidgetMetadata;
  assert.strictEqual(meta.id, "hyj1817.tangxin.home");
  assert.strictEqual(meta.version, "1.1.0");
  const stream = meta.modules.find((m) => m.id === "loadResource");
  assert.ok(stream && stream.type === "stream", "必须声明 loadResource/stream");
  const multi = meta.globalParams.find((p) => p.name === "multiSource");
  assert.ok(multi && multi.value === "enabled", "multiSource 必须有默认值");
  assert.ok(meta.modules.every((m) => m.type), "每个模块都要带 type");
  assert.ok(meta.modules.some((m) => m.id === "artists"));
}

async function testLatest() {
  const w = load({ "/search-index.json": JSON.stringify(INDEX) });
  const items = await w.loadLatest({ page: "1" });
  assert.strictEqual(items.length, 3);
  assert.strictEqual(items[0].title, "【丝袜】测试作品一");
  assert.strictEqual(items[0].link, "tangxin:aaaaaaaa");
  assert.strictEqual(items[0].posterPath, "https://t.5gcdn.xyz/videos/m1/cover.jpg");
  assert.strictEqual(items[0].durationText, "21:56");
  assert.ok(/Nana/.test(items[0].description));
  assert.ok(/search-index\.json/.test(w.__requested[0].url));

  const noCover = load({ "/search-index.json": JSON.stringify(INDEX) });
  const bare = await noCover.loadLatest({ page: "1", cover: "off" });
  assert.strictEqual(bare[0].posterPath, undefined, "cover=off 不带封面");
}

async function testFilters() {
  const w = load({ "/search-index.json": JSON.stringify(INDEX) });
  const stockings = await w.loadCategory({ category: "tag:丝袜", page: "1" });
  assert.strictEqual(stockings.length, 1);
  assert.strictEqual(stockings[0].id, "tangxin:aaaaaaaa");
  const all = await w.loadCategory({ category: "all", page: "1" });
  assert.strictEqual(all.length, 3);
  const nana = await w.loadArtist({ artist: "Nana", page: "1" });
  assert.strictEqual(nana.length, 2);
}

async function testSearch() {
  const w = load({ "/search-index.json": JSON.stringify(INDEX) });
  const hit = await w.searchVideos({ keyword: "丝袜", page: "1" });
  assert.strictEqual(hit.length, 1, "标签命中");
  const byArtist = await w.searchVideos({ keyword: "nana", page: "1" });
  assert.strictEqual(byArtist.length, 2, "博主命中");
  const none = await w.searchVideos({ keyword: "不存在的词", page: "1" });
  assert.ok(Array.isArray(none) && none.length === 0);
  const empty = await w.searchVideos({ keyword: "  ", page: "1" });
  assert.ok(Array.isArray(empty) && empty.length === 0);
}

async function testDetailAndResource() {
  const w = load({
    "/search-index.json": JSON.stringify(INDEX),
    "/videos/aaaaaaaa/": DETAIL_HTML,
  });
  const detail = await w.loadDetail("tangxin:aaaaaaaa");
  assert.strictEqual(detail.type, "detail");
  assert.strictEqual(detail.videoUrl, "https://t.5gcdn.xyz/videos/m1/index.m3u8");
  assert.ok(/博主：Nana/.test(detail.description));
  assert.ok(/1080P/.test(detail.description));
  assert.strictEqual(detail.customHeaders.Referer, "https://tangxinvlog.pro/");
  assert.ok(/Chrome/.test(detail.customHeaders["User-Agent"]));

  const sources = await w.loadResource({ link: "tangxin:aaaaaaaa" });
  assert.strictEqual(sources.length, 1);
  assert.strictEqual(sources[0].url, "https://t.5gcdn.xyz/videos/m1/index.m3u8");
  assert.strictEqual(sources[0].playerType, "app");

  const w2 = load({ "/search-index.json": JSON.stringify(INDEX) });
  const disabled = await w2.loadResource({ link: "tangxin:aaaaaaaa", multiSource: "disabled" });
  assert.ok(Array.isArray(disabled) && disabled.length === 0, "聚合关闭返回空");
  const foreign = await w2.loadResource({ id: "1396", type: "tv", tmdbId: "1396" });
  assert.ok(Array.isArray(foreign) && foreign.length === 0, "不得劫持 TMDB ID");
  assert.strictEqual(w2.__requested.length, 0);
}

async function testFallbacks() {
  // 详情页取不到时用索引 + 推导线路
  const w = load({ "/search-index.json": JSON.stringify(INDEX) });
  const detail = await w.loadDetail("tangxin:bbbbbbbb");
  assert.strictEqual(detail.videoUrl, "https://t.5gcdn.xyz/videos/m2/index.m3u8");
  const direct = await w.loadDetail("https://t.5gcdn.xyz/videos/m1/index.m3u8");
  assert.strictEqual(direct.videoUrl, "https://t.5gcdn.xyz/videos/m1/index.m3u8");
  let error = null;
  try {
    await w.loadDetail("tangxin:");
  } catch (e) {
    error = e;
  }
  assert.ok(error && /编号/.test(error.message));
}

(async () => {
  testMetadata();
  await testLatest();
  await testFilters();
  await testSearch();
  await testDetailAndResource();
  await testFallbacks();
  console.log("tangxin tests passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
