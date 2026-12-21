/* 夜未央 · Rex 0.1.0
 * 直连 miniapp2.52ywy.com 公开接口；视频 r2 路径直接拼 s1.52ywy.com，不需要登录或账号池。
 */
var WidgetMetadata = {
  id: "hyj1817.yeweiyang.rex",
  title: "夜未央",
  version: "0.1.2",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "最新、热门、系列、搜索、详情与播放。直连站点公开接口，无需登录。",
  site: "https://www.52ywy.com/",
  detailCacheDuration: 0,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] }
  ],
  modules: [
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 0,
      params: [
        { name: "period", title: "周期", type: "enumeration", value: "week", enumOptions: [
          { title: "本周", value: "week" }, { title: "本月", value: "month" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "series", title: "系列", functionName: "loadSeries", type: "video", cacheDuration: 0,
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

function ywyErr(message) { return new Error("夜未央：" + message); }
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
function ywyHeaders() {
  return { "User-Agent": YWY_UA, "Referer": "https://www.52ywy.com/", "Accept": "application/json", "Accept-Encoding": "identity" };
}
async function ywyGet(path) {
  var response;
  try {
    response = await Widget.http.get(YWY_API + path, { headers: ywyHeaders(), timeout: 20000 });
  } catch (e) {
    throw ywyErr("网络请求失败，请检查网络或代理");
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
  return fileid ? YWY_IMG + encodeURIComponent(fileid) + ".tb.jpg" : "";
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
  var views = Number(raw.views);
  if (isFinite(views) && views > 0) item.subtitle = "播放 " + views;
  if (Number(raw.vip) === 1) item.subtitle = (item.subtitle ? item.subtitle + " · " : "") + "VIP";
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
async function ywyList(path) {
  var data = await ywyGet(path);
  var list = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : (data && Array.isArray(data.list) ? data.list : []));
  return ywyItems(list);
}
async function ywyListPages(makePath, page) {
  var pageNum = Number(ywyPage({ page: String(page == null ? "1" : page) }));
  if (!(pageNum >= 1)) pageNum = 1;
  var start = (pageNum - 1) * YWY_BATCH + 1;
  var jobs = [];
  for (var i = 0; i < YWY_BATCH; i++) {
    (function (p) {
      jobs.push(ywyGet(makePath(p)).then(function (data) {
        if (Array.isArray(data)) return data;
        if (data && Array.isArray(data.data)) return data.data;
        if (data && Array.isArray(data.list)) return data.list;
        return [];
      }).catch(function () { return []; }));
    })(start + i);
  }
  var results = await Promise.all(jobs), all = [];
  for (var j = 0; j < results.length; j++) {
    for (var k = 0; k < results[j].length; k++) all.push(results[j][k]);
  }
  return ywyItems(all);
}
async function loadLatest(params) {
  return await ywyListPages(function (p) { return "ywyminiappbot/getLatest?page=" + p; }, ywyPage(params));
}
async function loadHot(params) {
  var period = String((params && params.period) || "week");
  if (period !== "week" && period !== "month") period = "week";
  return await ywyListPages(function (p) { return "player/getTopVideos?period=" + period + "&page=" + p; }, ywyPage(params));
}
async function loadSeries(params) {
  return await ywyListPages(function (p) { return "ywyminiappbot/series?page=" + p; }, ywyPage(params));
}
async function search(params) {
  params = params || {};
  var keyword = ywyClean(params.keyword, 80);
  if (!keyword) return [];
  return await ywyListPages(function (p) {
    return "ywyminiappbot/search?caption=" + encodeURIComponent(keyword) + "&page=" + p;
  }, ywyPage(params));
}
async function ywyDetail(id) {
  var data = await ywyGet("ywyminiappbot/getVideoById?id=" + encodeURIComponent(id) + "&page=1");
  var item = Array.isArray(data) ? data[0] : data;
  if (item && typeof item === "object" && item.id) return item;
  data = await ywyGet("videoDetail/getVideo?id=" + encodeURIComponent(id));
  item = data && Array.isArray(data.data) ? data.data[0] : data;
  if (item && typeof item === "object" && item.id) return item;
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
    if (medias[i] && medias[i].fileid) backs.push(YWY_IMG + encodeURIComponent(medias[i].fileid) + ".jpg");
  }
  if (backs.length) item.backdropPaths = backs;
  var url = ywyStream(raw.r2);
  if (url) {
    item.videoUrl = url;
    item.customHeaders = ywyHeaders();
    item.episodeItems = [{
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: url, customHeaders: ywyHeaders()
    }];
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  var id = ywyParseLink(params.link) || ywyId(params.id);
  if (!id) throw ywyErr("没有有效的资源链接");
  var raw = await ywyDetail(id);
  var url = ywyStream(raw.r2);
  if (!url) throw ywyErr("当前内容没有可用播放地址");
  return [{ name: "线路一", url: url, customHeaders: ywyHeaders() }];
}
