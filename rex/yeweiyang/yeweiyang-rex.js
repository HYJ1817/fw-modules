/* 夜未央 · Rex 0.2.1
 * 直连 miniapp2.52ywy.com 公开接口；视频 r2 路径直接拼 s1.52ywy.com，不需要登录或账号池。
 */
var WidgetMetadata = {
  id: "hyj1817.yeweiyang.rex",
  title: "夜未央",
  version: "0.2.1",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "最新、热门、系列、搜索、详情与播放。直连站点公开接口，无需登录。",
  site: "https://www.52ywy.com/",
  detailCacheDuration: 300,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto", enumOptions: [
      { title: "自动", value: "auto" }, { title: "系统播放器", value: "system" }, { title: "软件解码", value: "app" }
    ] }
  ],
  modules: [
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 300,
      params: [
        { name: "period", title: "周期", type: "enumeration", value: "week", enumOptions: [
          { title: "本周", value: "week" }, { title: "本月", value: "month" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "series", title: "系列", functionName: "loadSeries", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词", type: "input" },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "夜未央搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var YWY_API = "https://miniapp2.52ywy.com/";
var YWY_CDN = "https://s1.52ywy.com";
var YWY_IMG = "https://miniapp2.52ywy.com/miniapp/";
var YWY_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
var YWY_LINK = "ywy:";
var YWY_BATCH = 6;
var YWY_DETAIL_KEY = "ywy_detail_cache_v1";
var YWY_PREFS_KEY = "ywy_prefs_v1";
var YWY_DETAIL_TTL = 5 * 60 * 1000;
var YWY_DETAIL_MAX = 20;

function ywyErr(message) { return new Error("夜未央：" + message); }
function ywyStorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function ywyStorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function ywyReadJson(key) {
  var saved = ywyStorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : null;
}
function ywySavePrefs(params) {
  if (!params || typeof params !== "object") return;
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0) {
    ywyStorageSet(YWY_PREFS_KEY, { playerType: params.playerType });
  }
}
function ywyPlayerType(params) {
  var saved = ywyReadJson(YWY_PREFS_KEY);
  var value = String((params && params.playerType) || (saved && saved.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function ywyFormatDuration(sec) {
  var n = Math.floor(Number(sec));
  if (!isFinite(n) || n <= 0) return "";
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  function pad(v) { return v < 10 ? "0" + v : String(v); }
  return h > 0 ? (h + ":" + pad(m) + ":" + pad(s)) : (pad(m) + ":" + pad(s));
}
function ywyFormatViews(views) {
  var n = Number(views);
  if (!isFinite(n) || n <= 0) return "";
  if (n >= 10000) return "播放 " + (n / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  return "播放 " + Math.floor(n);
}
function ywyHttpErrCode(err) {
  var match = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return match ? match[1] : "";
}
function ywyClean(value, max) {
  var text = String(value == null ? "" : value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function ywyId(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var id = String(value).trim();
  return /^[0-9]{1,18}$/.test(id) ? id : "";
}
function ywyLink(id) { return YWY_LINK + id; }
function ywyParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^ywy%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf(YWY_LINK) === 0 ? ywyId(text.slice(YWY_LINK.length)) : "";
}
function ywyPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,6}$/.test(raw) ? raw : "1";
}
function ywyApiHeaders() {
  return { "User-Agent": YWY_UA, "Referer": "https://www.52ywy.com/", "Accept": "application/json", "Accept-Encoding": "identity" };
}
function ywyStreamHeaders() {
  return { "User-Agent": YWY_UA, "Referer": "https://www.52ywy.com/" };
}
async function ywyGet(path) {
  var response;
  try {
    if (typeof Widget.http.request === "function") {
      response = await Widget.http.request({ url: YWY_API + path, method: "GET", headers: ywyApiHeaders(), timeout: 20 });
    } else {
      response = await Widget.http.get(YWY_API + path, { headers: ywyApiHeaders() });
    }
  } catch (e) {
    var code = ywyHttpErrCode(e);
    throw ywyErr(code ? "接口返回 HTTP " + code : "网络请求失败，请检查网络或代理");
  }
  var status = Number(response && response.statusCode);
  if (status >= 400) throw ywyErr("接口返回 HTTP " + status);
  var data = response && response.data !== undefined ? response.data : response;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch (e) { throw ywyErr("响应不是 JSON"); }
  }
  return data;
}
function ywyPoster(raw) {
  var medias = raw && Array.isArray(raw.medias) ? raw.medias : [];
  if (!medias.length) return "";
  var fileid = medias[0] && medias[0].fileid;
  return (typeof fileid === "string" && fileid) ? (YWY_IMG + encodeURIComponent(fileid) + ".tb.jpg") : "";
}
function ywyItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = ywyId(raw.id);
  var caption = String(raw.caption == null ? "" : raw.caption);
  var title = ywyClean(caption.split("\n")[0], 160);
  if (!id || !title) return null;
  var item = { id: ywyLink(id), type: "url", mediaType: "tv", title: title, link: ywyLink(id) };
  var poster = ywyPoster(raw);
  if (poster) item.posterPath = poster;
  var desc = ywyClean(caption, 1200);
  if (desc && desc !== title) item.description = desc;
  var duration = Number(raw.duration);
  if (isFinite(duration) && duration > 0) item.duration = duration;
  var viewsText = ywyFormatViews(raw.views);
  if (viewsText) item.subtitle = viewsText;
  return item;
}
function ywyItems(list) {
  var out = [], seen = {}, i;
  if (!Array.isArray(list)) return out;
  for (i = 0; i < list.length; i++) {
    var item = ywyItem(list[i]);
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  return out;
}
function ywyExtractList(data) {
  if (data && !Array.isArray(data) && data.code != null && [0, 200].indexOf(Number(data.code)) < 0) {
    throw ywyErr("列表接口错误 " + ywyClean(data.code, 12));
  }
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.list)) return data.list;
  throw ywyErr("列表响应格式不符，站点可能改版");
}
async function ywyFetchSubPage(path) {
  try {
    return ywyExtractList(await ywyGet(path));
  } catch (e) {
    // 轻量重试一次，降低单子页抖动造成的缺条。
    return ywyExtractList(await ywyGet(path));
  }
}
async function ywyListPages(makePath, page) {
  var pageNum = Number(ywyPage({ page: String(page == null ? "1" : page) }));
  if (!(pageNum >= 1)) pageNum = 1;
  var start = (pageNum - 1) * YWY_BATCH + 1;
  var jobs = [], failed = 0, firstErr = null;
  for (var i = 0; i < YWY_BATCH; i++) {
    (function (p) {
      jobs.push(ywyFetchSubPage(makePath(p)).catch(function (err) {
        failed++;
        if (!firstErr) firstErr = err;
        return [];
      }));
    })(start + i);
  }
  var results = await Promise.all(jobs);
  if (failed === jobs.length && firstErr) throw firstErr;
  if (failed) {
    try { console.warn("YWY partial-list " + JSON.stringify({ failedPages: failed, requestedPages: jobs.length })); } catch (_) {}
  }
  var all = [];
  for (var j = 0; j < results.length; j++) {
    for (var k = 0; k < results[j].length; k++) all.push(results[j][k]);
  }
  return ywyItems(all);
}
async function loadLatest(params) {
  ywySavePrefs(params);
  return await ywyListPages(function (p) { return "ywyminiappbot/getLatest?page=" + p; }, ywyPage(params));
}
async function loadHot(params) {
  ywySavePrefs(params);
  var period = String((params && params.period) || "week");
  if (period !== "week" && period !== "month") period = "week";
  return await ywyListPages(function (p) { return "player/getTopVideos?period=" + period + "&page=" + p; }, ywyPage(params));
}
async function loadSeries(params) {
  ywySavePrefs(params);
  return await ywyListPages(function (p) { return "ywyminiappbot/series?page=" + p; }, ywyPage(params));
}
async function search(params) {
  params = params || {};
  ywySavePrefs(params);
  var keyword = ywyClean(params.keyword, 80);
  if (!keyword) return [];
  return await ywyListPages(function (p) {
    return "ywyminiappbot/search?caption=" + encodeURIComponent(keyword) + "&page=" + p;
  }, ywyPage(params));
}
function ywyReadCachedDetail(id) {
  var map = ywyReadJson(YWY_DETAIL_KEY);
  var entry = map && map[id];
  if (entry && entry.v && ywyId(entry.v.id) === id && ywyItem(entry.v) &&
      Number(entry.t) <= Date.now() && Date.now() - Number(entry.t || 0) < YWY_DETAIL_TTL) return entry.v;
  return null;
}
function ywyWriteCachedDetail(id, raw) {
  if (!id || !raw || ywyId(raw.id) !== id || !ywyItem(raw)) return;
  var map = ywyReadJson(YWY_DETAIL_KEY) || {};
  var keys = Object.keys(map), now = Date.now(), i;
  for (i = 0; i < keys.length; i++) {
    if (!map[keys[i]] || now - Number(map[keys[i]].t || 0) >= YWY_DETAIL_TTL) delete map[keys[i]];
  }
  keys = Object.keys(map);
  if (keys.length >= YWY_DETAIL_MAX) {
    keys.sort(function (a, b) { return Number(map[a].t || 0) - Number(map[b].t || 0); });
    while (keys.length >= YWY_DETAIL_MAX) { delete map[keys.shift()]; }
  }
  map[id] = { t: now, v: raw };
  ywyStorageSet(YWY_DETAIL_KEY, map);
}
async function ywyDetail(id) {
  var cached = ywyReadCachedDetail(id);
  if (cached) return cached;
  var firstErr = null, data = null, item = null;
  try {
    data = await ywyGet("ywyminiappbot/getVideoById?id=" + encodeURIComponent(id) + "&page=1");
    item = Array.isArray(data) ? data[0] : data;
    if (item && ywyId(item.id) === id && ywyItem(item)) {
      ywyWriteCachedDetail(id, item);
      return item;
    }
    firstErr = ywyErr("详情响应编号或字段不符");
  } catch (e) {
    firstErr = e;
  }
  try {
    data = await ywyGet("videoDetail/getVideo?id=" + encodeURIComponent(id));
    item = data && Array.isArray(data.data) ? data.data[0] : data;
    if (item && ywyId(item.id) === id && ywyItem(item)) {
      ywyWriteCachedDetail(id, item);
      return item;
    }
    if (!firstErr) firstErr = ywyErr("详情响应编号或字段不符");
  } catch (e2) {
    if (!firstErr) firstErr = e2;
  }
  if (firstErr) throw firstErr;
  throw ywyErr("详情为空");
}
function ywyStream(r2) {
  if (typeof r2 !== "string" || !r2) return "";
  if (/^https?:\/\//i.test(r2)) return r2;
  return YWY_CDN + (r2.charAt(0) === "/" ? r2 : "/" + r2);
}
async function loadDetail(link) {
  var id = ywyParseLink(link);
  if (!id) throw ywyErr("无法识别的详情链接");
  var raw = await ywyDetail(id);
  var item = ywyItem(raw);
  if (!item) throw ywyErr("详情缺少必要字段");
  var caption = String(raw.caption == null ? "" : raw.caption);
  var desc = ywyClean(caption + " " + (raw.content || ""), 2000);
  if (desc) item.description = desc;
  var medias = Array.isArray(raw.medias) ? raw.medias : [];
  var backs = [];
  for (var i = 0; i < medias.length && backs.length < 6; i++) {
    var fid = medias[i] && medias[i].fileid;
    if (typeof fid === "string" && fid) backs.push(YWY_IMG + encodeURIComponent(fid) + ".jpg");
  }
  if (backs.length) item.backdropPaths = backs;
  var url = ywyStream(raw.r2);
  if (url) {
    var pType = ywyPlayerType(null);
    item.videoUrl = url;
    item.customHeaders = ywyStreamHeaders();
    if (pType) item.playerType = pType;
    var ep = {
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: url, customHeaders: ywyStreamHeaders()
    };
    if (pType) ep.playerType = pType;
    item.episodeItems = [ep];
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  ywySavePrefs(params);
  // 严格要求 ywy: 前缀，避免聚合播放时误劫持 TMDB 或其他模块的数字 ID。
  var id = ywyParseLink(params.link) || ywyParseLink(params.id);
  if (!id) return [];
  var raw = await ywyDetail(id);
  var url = ywyStream(raw.r2);
  if (!url) throw ywyErr("当前内容没有可用播放地址");
  var entry = { name: "线路一", url: url, customHeaders: ywyStreamHeaders() };
  var durText = ywyFormatDuration(raw.duration);
  if (durText) entry.description = durText;
  var pType = ywyPlayerType(params);
  if (pType) entry.playerType = pType;
  return [entry];
}
