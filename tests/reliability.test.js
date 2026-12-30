"use strict";
const assert = require("node:assert/strict");
const { load } = require("./helpers/rex");
const tests = [];
const test = (name, run) => tests.push({ name, run });
const response = data => ({ statusCode: 200, data });
const title = "测试剧";
function clock() {
  let now = 1000000;
  return { Date: class extends Date { static now() { return now; } }, advance: ms => { now += ms; } };
}
const movieArgs = { seriesName: "测试电影", type: "movie" };
const sites = { defaultSites: "Test,https://api.invalid/vod" };
const cmsMovie = url => response({ pagecount: 1, list: [{ vod_name: movieArgs.seriesName,
  vod_play_from: "source", vod_play_url: "正片$" + url }] });

test("MacCMS expiry survives fresh JS contexts; legacy arrays are ignored", async () => {
  const time = clock(), store = {};
  let url = "https://cdn.invalid/old.m3u8", requests = 0;
  const transport = () => { requests++; return cmsMovie(url); };
  let e = load("lib/maccms.js", { store, Date: time.Date, transport });
  await e.module.Maccms.loadResources(movieArgs, sites);
  e = load("lib/maccms.js", { store, Date: time.Date, transport });
  await e.module.Maccms.loadResources(movieArgs, sites);
  assert.equal(requests, 1);
  time.advance(4 * 3600000); url = "https://cdn.invalid/new.m3u8";
  e = load("lib/maccms.js", { store, Date: time.Date, transport });
  assert.equal((await e.module.Maccms.loadResources(movieArgs, sites))[0].url, url);
  assert.equal(requests, 2);
  const key = Object.keys(store)[0]; store[key] = [{ url: "https://cdn.invalid/legacy.m3u8" }];
  await e.module.Maccms.loadResources(movieArgs, sites);
  assert.equal(requests, 3);
});

test("MacCMS changes to source, parser, or search depth invalidate cached resources", async () => {
  const e = load("lib/maccms.js", { transport: request => cmsMovie("https://cdn.invalid/" + (request.url.includes("a.invalid") ? "a" : "b") + ".m3u8") });
  await e.module.Maccms.loadResources({ ...movieArgs, sites: "A,https://a.invalid/vod" });
  assert.match((await e.module.Maccms.loadResources({ ...movieArgs, sites: "B,https://b.invalid/vod" }))[0].url, /b\.m3u8$/);
  await e.module.Maccms.loadResources({ ...movieArgs, sites: "B,https://b.invalid/vod", parseApi: "https://parser.invalid/" });
  await e.module.Maccms.loadResources({ ...movieArgs, sites: "B,https://b.invalid/vod", maxPages: "2" });
  assert.equal(e.calls.length, 4);
});

test("MacCMS explicit season beats full-title equality and search continues to the matching season", async () => {
  const e = load("lib/maccms.js", { transport: request => {
    const second = request.url.includes("pg=2");
    return response({ pagecount: 2, list: [{ vod_name: second ? title + "第二季" : title,
      vod_play_from: "source", vod_play_url: "第01集$https://cdn.invalid/season" + (second ? 2 : 1) + "/e1.m3u8" }] });
  } });
  const result = await e.module.Maccms.loadResources({ seriesName: title, type: "tv", season: 2, episode: 1, strictSeason: "on" }, sites);
  assert.equal(result.length, 1); assert.match(result[0].url, /season2/); assert.equal(e.calls.length, 2);
});

test("MacCMS cache is bounded and HTTP timeout is forwarded in seconds", async () => {
  const e = load("lib/maccms.js", { transport: request => {
    const query = decodeURIComponent(request.url.match(/wd=([^&]+)/)[1]);
    return response({ list: [{ vod_name: query, vod_play_url: "正片$https://cdn.invalid/video.m3u8" }] });
  } });
  for (let i = 0; i < 36; i++) await e.module.Maccms.loadResources({ seriesName: "电影编号" + i + "完", type: "movie" }, sites);
  assert.equal(Object.keys(e.store).length, 32);
  await e.module.Maccms.fetchPage({ value: "https://api.invalid/vod" }, title, 1, { timeout: 4000 });
  assert.equal(e.calls.at(-1).timeout, 4);
});

function avPage() {
  const episodes = JSON.stringify([1, 2].map(n => ({ number: n, url: "https://embed.invalid/e/EP" + n }))).replaceAll('"', "&quot;");
  return '<h1 class="watch__title">TEST-001 — Fixture</h1><div class="watch__main" x-data="player(JSON.parse(\'' + episodes + '\'))"></div>';
}
function avTransport(request) {
  if (request.url.includes("/v/")) return response(avPage());
  if (request.url.includes("/stream?id=")) return response({ status: "ok", media: { stream: "https://cdn.invalid/" + request.url.split("id=")[1] + ".m3u8" } });
  throw new Error("Media should not be requested for optional metadata");
}
test("123AV selected detail and resource resolve only the requested episode", async () => {
  const e = load("rex/av123/av123-rex.js", { transport: avTransport });
  try {
    const detail = await e.module.loadDetail("av123:test-001:2");
    assert.equal(detail.id, "av123:test-001:2"); assert.match(detail.videoUrl, /EP2\.m3u8$/);
    assert.equal(detail.episodeItems[0].videoUrl, undefined); assert.match(detail.episodeItems[1].videoUrl, /EP2/);
    const result = await e.module.loadResource({ link: "av123:test-001:2" });
    assert.match(result[0].url, /EP2/);
    assert.equal(e.calls.filter(r => r.url.includes("/v/")).length, 1, "reuse stable episode metadata across detail/resource");
    assert.equal(e.calls.some(r => r.url.includes("id=EP1")), false);
    await assert.rejects(e.module.loadDetail("av123:test-001:3"), /没有第 3 集/);
  } finally { e.close(); }
});

test("123AV never substitutes a healthy first episode for a failed selected episode", async () => {
  const e = load("rex/av123/av123-rex.js", { transport: r => r.url.includes("id=EP2") ? { statusCode: 404, data: "not found" } : avTransport(r) });
  try {
    await assert.rejects(e.module.loadDetail("av123:test-001:2"), /播放线路已失效/);
    assert.equal(e.calls.some(r => r.url.includes("id=EP1")), false);
  } finally { e.close(); }
});

test("123AV returns the stream without fetching media playlists by default", async () => {
  const e = load("rex/av123/av123-rex.js", { transport: avTransport });
  try {
    assert.equal((await e.module.loadResource({ link: "av123:test-001" })).length, 1);
    assert.equal(e.calls.length, 2);
    assert.equal(e.calls.some(r => r.url.includes("cdn.invalid")), false);
  } finally { e.close(); }
});

test("MemoJav default playback skips duration downloads; opt-in uses a short request timeout", async () => {
  const e = load("rex/memojav/memojav-rex.js", { transport: r => r.url.includes("get_video_info")
    ? response({ success: true, type: "hls", url: "https://video.memojav.net/stream/TEST-001/master.m3u8" })
    : response("#EXTM3U\n#EXTINF:8,\na.m4s\n#EXT-X-ENDLIST") });
  assert.equal((await e.module.loadResource({ link: "mj:TEST-001" })).length, 1);
  assert.equal(e.calls.length, 1);
  const result = await e.module.loadResource({ link: "mj:TEST-001", probeDuration: "on" });
  assert.equal(result[0].description, "00:08"); assert.equal(e.calls.at(-1).timeout, 3);
});

test("MemoJav real HTTP 404 ends pagination/search; detail 404 remains an error", async () => {
  const e = load("rex/memojav/memojav-rex.js", { transport: () => ({ statusCode: 404, data: "not found" }) });
  assert.equal((await e.module.loadLatest({ page: "999" })).length, 0);
  assert.equal((await e.module.search({ keyword: "TEST-404" })).length, 0);
  await assert.rejects(e.module.loadDetail("mj:TEST-404"), /内容不存在/);
});

test("MemoJav reports parser drift and does not retry permanent stream failures", async () => {
  const e = load("rex/memojav/memojav-rex.js", { transport: () => response("<html><main>Changed layout</main></html>") });
  await assert.rejects(e.module.loadLatest({}), /站点可能改版/);
  const forbidden = load("rex/memojav/memojav-rex.js", { transport: () => ({ statusCode: 403, data: "forbidden" }) });
  await assert.rejects(forbidden.module.loadResource({ link: "mj:TEST-001" }), /HTTP 403/);
  assert.equal(forbidden.calls.length, 1);
});

test("Huanai snapshot refresh updates existing IDs and removes deleted IDs", async () => {
  const time = clock(); let version = "a", include = true;
  const e = load("rex/huanai/huanai-rex.js", { Date: time.Date, transport: request => response({ code: 0, data: request.url.endsWith("/common")
    ? { s3Url: "https://cdn.invalid", filmBTypes: [] }
    : { dailyUpdateVods: include ? [{ vodId: 101, vodName: "Fixture " + version, vodPic: "/vod/" + version.repeat(32) + "/c.dat", typeId: 6 }] : [], showcases: [] } }) });
  await e.module.loadLatest(); version = "b"; time.advance(3600000);
  assert.equal((await e.module.loadDetail("ha:101")).title, "Fixture b");
  include = false; time.advance(3600000);
  await assert.rejects(e.module.loadDetail("ha:101"), /详情为空/);
});

test("Yeweiyang never returns/caches another ID and can recover via a matching fallback", async () => {
  let fallbackMatches = false;
  const e = load("rex/yeweiyang/yeweiyang-rex.js", { transport: r => response({ id: fallbackMatches && r.url.includes("videoDetail") ? 101 : 202,
    caption: "Fixture", r2: "/test.m3u8" }) });
  await assert.rejects(e.module.loadDetail("ywy:101"), /编号或字段不符/);
  assert.equal(e.module.ywyReadCachedDetail("101"), null);
  fallbackMatches = true;
  assert.equal((await e.module.loadDetail("ywy:101")).id, "ywy:101");
  const count = e.calls.length; await e.module.loadResource({ link: "ywy:101" }); assert.equal(e.calls.length, count);
});

test("Yeweiyang malformed/business errors fail, genuine empty lists are accepted", async () => {
  let body = { code: 503, message: "Unavailable" };
  const e = load("rex/yeweiyang/yeweiyang-rex.js", { transport: () => response(body) });
  await assert.rejects(e.module.loadLatest({}), /503/);
  body = { unexpected: [] }; await assert.rejects(e.module.loadLatest({}), /格式不符/);
  body = []; assert.equal((await e.module.loadLatest({})).length, 0);
});

test("Zukong POST and GET fail over when a 200 response is HTML or malformed JSON shape", async () => {
  for (const method of ["post", "get"]) {
    const e = load("rex/zukong/zukong-rex.js", { transport: r => response(r.url.includes("apiv2.") ? "<html>Gateway</html>" : { Code: 200, Data: { list: [] } }) });
    if (method === "post") await e.module.zkPost("/getHotVideos", {}); else await e.module.zkGet("/test");
    assert.equal(e.calls.length, 2); assert.match(e.module.zkBaseList()[0], /svc\.grapefruitmac/);
  }
});

test("Zukong business denial is retained and not retried across hosts", async () => {
  const e = load("rex/zukong/zukong-rex.js", { transport: () => response({ Code: 403, Msg: "Denied", Data: null }) });
  assert.equal((await e.module.zkPost("/detail", {})).Code, 403); assert.equal(e.calls.length, 1);
});

test("Zukong auto mode remembers an unavailable optional bridge across contexts; explicit checks recover", async () => {
  const time = clock(), store = {}; let up = false;
  const transport = r => !up ? { statusCode: 404, data: "missing rewrite" } : response({ ok: true, data: r.url.includes("/health")
    ? { bridge: "zukong-rex-qx", version: "0.3.0", activeCandidates: 1 }
    : { locked: false, streamUrl: "https://cdn.invalid/pool.m3u8" } });
  function env() {
    const e = load("rex/zukong/zukong-rex.js", { Date: time.Date, store, transport });
    const info = { id: 101, title: "Fixture", gold: 0 };
    e.module.zkDetail = async () => ({ data: { videoInfo: info, price: 0, alreadyBuy: 0 }, info, auth: { uid: 1, token: "fixture" } });
    return e;
  }
  const first = env(); await first.module.loadResource({ link: "zk:101", accountMode: "auto" });
  assert.equal(first.calls.length, 1); assert.equal(first.calls[0].timeout, 5);
  const second = env(); await second.module.loadResource({ link: "zk:101", accountMode: "auto" });
  assert.equal(second.calls.length, 0);
  await assert.rejects(second.module.loadResource({ link: "zk:101", accountMode: "pool" }), /QX 桥接网络失败/);
  up = true; await second.module.loadBridgeStatus();
  assert.equal((await second.module.loadResource({ link: "zk:101", accountMode: "auto" }))[0].name, "号池播放");
});

test("MissAV rejects foreign/empty IDs and lookalike hosts without any network", async () => {
  const e = load("widgets/missav-resource.js");
  for (const args of [{}, { link: "" }, { id: "550", tmdbId: "550" }, { link: "https://other.invalid/video" },
    { link: "https://missav.fans.other.invalid/video" }, { link: "https://missav.fans@other.invalid/video" }]) {
    assert.equal((await e.module.loadResource(args)).length, 0);
  }
  assert.equal(e.calls.length, 0);
});

test("MissAV probe forwards 3.5 seconds and uses HEAD for MP4", async () => {
  const e = load("widgets/missav-resource.js", { transport: () => response("#EXTM3U\n") });
  assert.ok(await e.module.probe({ url: "https://cdn.invalid/a.m3u8", hls: true }, {}, 3500));
  assert.equal(e.calls[0].timeout, 3.5); assert.equal(e.calls[0].method, "GET");
  assert.ok(await e.module.probe({ url: "https://cdn.invalid/a.mp4", hls: false }, {}, 3500));
  assert.equal(e.calls[1].method, "HEAD");
});

test("MissAV mirror requests keep their own referer without changing the global origin", async () => {
  const e = load("widgets/missav-resource.js", { transport: () => response('<source src="https://cdn.invalid/a.m3u8">' + " ".repeat(600)) });
  const result = await e.module.loadResource({ link: "https://missav.ws/cn/test", probing: "off" });
  assert.equal(result[0].customHeaders.Referer, "https://missav.ws/cn");
  assert.equal(e.module.BASE, "https://missav.fans");
  assert.equal(e.module.makeUrl("https://mirror.invalid/cn/test", "https://mirror.invalid"), "https://mirror.invalid/cn/test");
});

test("WeBox adapters use request() with bounded seconds instead of dropped shortcut options", async () => {
  for (const [file, make, seconds] of [["widgets/girigiri.js", "ggCtx", 18], ["widgets/heitao.js", "hdCtx", 15], ["widgets/supjav-webox.js", "fwCtx", 18]]) {
    const e = load(file, { transport: () => response("fixture") });
    await e.module[make]({}).http.get("https://fixture.invalid/page");
    assert.equal(e.calls[0].timeout, seconds, file);
  }
});

test("WeBox POST adapters preserve the form body and headers with a 15 second request timeout", async () => {
  for (const [file, make] of [["widgets/av91.js", "avCtx"], ["widgets/dsp91.js", "dpCtx"]]) {
    const e = load(file, { transport: () => response("fixture") });
    await e.module[make]({}).http.post("https://fixture.invalid/api", { text: "key=value", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
    assert.equal(e.calls[0].method, "POST"); assert.equal(e.calls[0].data, "key=value"); assert.equal(e.calls[0].timeout, 15);
    assert.equal(e.calls[0].headers["Content-Type"], "application/x-www-form-urlencoded");
  }
});

(async () => {
  for (const { name, run } of tests) { await run(); console.log("PASS " + name); }
  console.log("Reliability: " + tests.length + " groups passed; mocked HTTP only");
})().catch(error => { console.error(error); process.exitCode = 1; });
