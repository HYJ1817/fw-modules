/**
 * GetAV 单测：原生 JSON 接口映射、画质排序、线路去重、错误处理（不依赖外网）
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");

const MOVIE_LIST = {
  success: true,
  data: {
    total: 2,
    totalPages: 1,
    page: 1,
    limit: 30,
    movies: [
      {
        id: "NHDTA-731",
        title: "NHDTA-731 测试影片一",
        localImg: "/images/cover/NHDTA-731_61de830f0702.jpg",
        date: "2015-10-08T08:00:00+08:00",
        durationSeconds: 13182,
        durationFormatted: "03:39:42.000",
        views: 12345,
        rating: 4.3,
        subtitles: [{ filePath: "https://static.worldstatic.com/subtitles/NHDTA-731/zh.vtt" }],
        previewVideoUrl: "/sprites/videos/NHDTA-731_preview.mp4",
      },
      {
        id: "SSNI-888",
        title: "絶頂の向こう側",
        localImg: "https://static.worldstatic.com/images/cover/SSNI-888.jpg",
        date: "2026-01-02T00:00:00+08:00",
        videoLength: 3600,
        views: 0,
      },
    ],
  },
};

const MOVIE_DETAIL = {
  success: true,
  data: {
    id: "NHDTA-731",
    title: "NHDTA-731 测试影片一",
    localImg: "/images/cover/NHDTA-731_61de830f0702.jpg",
    date: "2015-10-08T08:00:00+08:00",
    plot: "剧情简介",
    description: "剧情简介",
    durationSeconds: 13182,
    durationFormatted: "03:39:42.000",
    rating: 4.3,
    views: 12345,
    stars: [{ name: "佳苗るか", shareName: "佳苗露加" }],
    genres: [{ id: "103", name: "校服" }, { id: "148", name: "中出" }],
    subtitles: [{ filePath: "https://static.worldstatic.com/subtitles/NHDTA-731/zh.vtt" }],
    videoSources: [
      { id: "a", source: "tiktok", type: "raw_720p", url: "https://static.worldstatic.com/cdn/a/index.txt?t=1" },
      { id: "b", source: "tiktok", type: "raw_1080p", url: "https://static.worldstatic.com/cdn/b/index.txt?t=1" },
      { id: "c", source: "tiktok", type: "uc-u_1080p", url: "https://static.worldstatic.com/cdn/c/index.txt?t=1" },
      { id: "d", source: "streamtape", type: "raw_1080p", url: "https://streamtape.com/e/xxx" },
      { id: "e", source: "tiktok", type: "raw_1080p", url: "https://static.worldstatic.com/cdn/b/index.txt?t=1" },
    ],
  },
};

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
          return { data: hit ? JSON.stringify(responses[hit]) : "", status: hit ? 200 : 404 };
        },
      },
      sharedCache: null,
      storage: null,
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "widgets/getav.js"), "utf8"), ctx, { filename: "getav.js" });
  ctx.__requested = requested;
  return ctx;
}

function testMetadata() {
  const w = load({});
  const meta = w.WidgetMetadata;
  assert.strictEqual(meta.id, "user.getav");
  assert.strictEqual(meta.version, "1.0.0");
  const stream = meta.modules.find((m) => m.id === "loadResource");
  assert.ok(stream && stream.type === "stream", "必须声明 loadResource/stream");
  const multi = meta.globalParams.find((p) => p.name === "multiSource");
  assert.ok(multi && multi.value === "enabled", "multiSource 必须有默认值");
  assert.ok(meta.modules.every((m) => m.type), "每个模块都要带 type");
  assert.ok(meta.modules.some((m) => m.id === "user.getav.subtitle"));
  assert.ok(meta.modules.some((m) => m.id === "user.getav.ai"));
}

async function testList() {
  const w = load({ "/api/movies": MOVIE_LIST });
  const items = await w.loadList({ category: "latest", page: "1" });
  assert.strictEqual(items.length, 2);
  assert.strictEqual(items[0].id, "NHDTA-731");
  assert.strictEqual(items[0].posterPath, "https://static.worldstatic.com/images/cover/NHDTA-731_61de830f0702.jpg");
  assert.strictEqual(items[0].durationText, "03:39:42");
  assert.ok(/2015-10-08/.test(items[0].description) && /1\.2万观看/.test(items[0].description), items[0].description);
  assert.strictEqual(items[0].rating, "4.3");
  assert.ok(/\/api\/movies\?.*category=latest/.test(w.__requested[0].url), w.__requested[0].url);
  assert.ok(/Referer/.test(JSON.stringify(w.__requested[0].headers)));
  assert.strictEqual(items[1].posterPath, "https://static.worldstatic.com/images/cover/SSNI-888.jpg");
  assert.strictEqual(items[1].durationText, "01:00:00");
}

async function testHotPeriod() {
  const w = load({ "/api/movies": MOVIE_LIST });
  await w.loadHot({ period: "weekly", page: "2" });
  const url = w.__requested[0].url;
  assert.ok(/sortBy=weekly/.test(url), url);
  assert.ok(/page=2/.test(url), url);
  assert.ok(/category=hot/.test(url), url);
  const w2 = load({ "/api/movies": MOVIE_LIST });
  await w2.loadHot({ period: "bogus", page: "1" });
  assert.ok(/sortBy=daily/.test(w2.__requested[0].url), "非法周期回退 daily");
}

async function testSearch() {
  const w = load({ "/api/search": MOVIE_LIST });
  const items = await w.searchVideos({ keyword: "SSNI-888", page: "1" });
  assert.strictEqual(items.length, 2);
  assert.ok(/q=SSNI-888/.test(w.__requested[0].url));
  const w2 = load({});
  const empty = await w2.searchVideos({ keyword: "   " });
  assert.ok(Array.isArray(empty) && empty.length === 0, "空关键词不发请求");
  assert.strictEqual(w2.__requested.length, 0);
}

async function testDetail() {
  const w = load({ "/api/movies/NHDTA-731": MOVIE_DETAIL });
  const detail = await w.loadDetail("https://getav.co/zh/videos/nhdta-731");
  assert.strictEqual(detail.type, "detail");
  assert.strictEqual(detail.videoUrl, "https://static.worldstatic.com/cdn/c/index.txt?t=1", "同分辨率下 AI 去码优先");
  assert.ok(/剧情简介/.test(detail.description));
  assert.ok(/佳苗露加/.test(detail.description));
  assert.ok(/校服/.test(detail.description));
  assert.deepStrictEqual(
    Array.from(detail.childItems, (c) => c.title),
    ["AI 去码 1080P", "原画 1080P", "原画 720P"],
    "去重后按分辨率排序"
  );
  assert.strictEqual(detail.customHeaders["User-Agent"].indexOf("Mozilla/5.0") , 0);
  assert.strictEqual(detail.customHeaders.Referer, "https://getav.co/zh");
}

async function testResource() {
  const w = load({ "/api/movies/NHDTA-731": MOVIE_DETAIL });
  const sources = await w.loadResource({ link: "https://getav.co/zh/videos/nhdta-731", multiSource: "enabled" });
  assert.strictEqual(sources.length, 3);
  assert.strictEqual(sources[0].name, "AI 去码 1080P");
  assert.strictEqual(sources[0].playerType, "app");
  assert.ok(sources[0].customHeaders["User-Agent"]);

  const w2 = load({ "/api/movies/NHDTA-731": MOVIE_DETAIL });
  const ranked = await w2.loadResource({ link: "https://getav.co/zh/videos/nhdta-731", quality: "720p" });
  assert.strictEqual(ranked[0].name, "原画 720P", "画质偏好应把 720P 提到第一");

  const w3 = load({ "/api/movies/NHDTA-731": MOVIE_DETAIL });
  const disabled = await w3.loadResource({ link: "x", multiSource: "disabled" });
  assert.ok(Array.isArray(disabled) && disabled.length === 0, "聚合关闭直接返回空");
}

async function testDirectUrl() {
  const w = load({});
  const detail = await w.loadDetail("https://static.worldstatic.com/cdn/a/index.txt?t=1");
  assert.strictEqual(detail.videoUrl, "https://static.worldstatic.com/cdn/a/index.txt?t=1");
  assert.strictEqual(detail.playerType, "app");
  const res = await w.loadResource({ link: "https://static.worldstatic.com/cdn/a/index.txt?t=1" });
  assert.strictEqual(res.length, 1);
  assert.strictEqual(res[0].url, "https://static.worldstatic.com/cdn/a/index.txt?t=1");
}

async function testErrors() {
  const w = load({});
  let error = null;
  try {
    await w.loadList({ category: "latest", page: "1" });
  } catch (e) {
    error = e;
  }
  assert.ok(error && /不存在/.test(error.message), "404 应转成可读错误");
  const w2 = load({ "/api/movies/NHDTA": { success: false, error: { message: "影片不存在" } } });
  let error2 = null;
  try {
    await w2.loadDetail("https://getav.co/zh/videos/nhdta");
  } catch (e) {
    error2 = e;
  }
  assert.ok(error2 && /影片不存在/.test(error2.message), "success:false 应转成可读错误");
}

(async () => {
  testMetadata();
  await testList();
  await testHotPeriod();
  await testSearch();
  await testDetail();
  await testResource();
  await testDirectUrl();
  await testErrors();
  console.log("getav tests passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
