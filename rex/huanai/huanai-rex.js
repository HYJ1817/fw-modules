/* 欢爱视频 · Rex 0.1.0
 * 直连站点 /api 公开接口；响应为 base64 位移编码，模块内解码。
 * 视频 CDN 由 vodPic 的 32 位 md5 推导，m3u8 公开，不需要登录或账号池。
 */
var WidgetMetadata = {
  id: "hyj1817.huanai.rex",
  title: "欢爱视频",
  version: "0.1.0",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "最新、推荐合集、分类、搜索、详情与播放。直连站点公开接口，无需登录。",
  site: "https://uiy9yoppnr.hokszt.com/index",
  detailCacheDuration: 0,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] }
  ],
  modules: [
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 0, params: [] },
    { id: "featured", title: "推荐合集", functionName: "loadFeatured", type: "video", cacheDuration: 0, params: [] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 0,
      params: [
        { name: "typeId", title: "类型", type: "enumeration", value: "6", enumOptions: [
          { title: "国产传媒", value: "6" }, { title: "日本有码", value: "1" }, { title: "中文字幕", value: "3" },
          { title: "黑料吃瓜", value: "5" }, { title: "日本无码", value: "2" }, { title: "欧美", value: "4" },
          { title: "动漫", value: "14" }, { title: "网黄", value: "17" }
        ] }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [{ name: "keyword", title: "关键词", type: "input" }] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "欢爱视频搜索", functionName: "search",
    params: [{ name: "keyword", title: "关键词", type: "input" }] }
};

var HA_HOST = "https://uiy9yoppnr.hokszt.com";
var HA_CDN_FALLBACK = "https://soost.hnxyjws.com";
var HA_UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
var HA_LINK = "ha:";
var HA_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var haCommonCache = null, haHomeCache = null, haHomeAt = 0, haRawMap = {};

function haErr(message) { return new Error("欢爱视频：" + message); }
function haClean(value, max) {
  var text = String(value == null ? "" : value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function haId(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var id = String(value).trim();
  return /^[0-9]{1,18}$/.test(id) ? id : "";
}
function haLink(id) { return HA_LINK + id; }
function haParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^ha%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf(HA_LINK) === 0 ? haId(text.slice(HA_LINK.length)) : "";
}
function haB64ToBytes(text) {
  var out = [], i, v, buf = 0, bits = 0;
  for (i = 0; i < text.length; i++) {
    v = HA_B64.indexOf(text.charAt(i));
    if (v < 0) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return out;
}
function haUtf8(bytes) {
  if (typeof TextDecoder !== "undefined") {
    try { return new TextDecoder("utf-8").decode(new Uint8Array(bytes)); } catch (e) {}
  }
  var s = "", i;
  for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
}
function haDecode(text) {
  var t = String(text == null ? "" : text).trim();
  if (!t) throw haErr("空响应");
  if (t.charAt(0) === "{" || t.charAt(0) === "[") return JSON.parse(t);
  var s = "", i, c;
  for (i = 0; i < t.length; i++) {
    c = (t.charCodeAt(i) - 8 + 256) % 256;
    if (c < 128) s += String.fromCharCode(c);
  }
  return JSON.parse(haUtf8(haB64ToBytes(s)));
}
function haHeaders() {
  return {
    "User-Agent": HA_UA,
    "Vue-Path": "/index",
    "Accept": "application/json, text/plain, */*",
    "Accept-Encoding": "identity"
  };
}
async function haGet(path) {
  var response;
  try {
    response = await Widget.http.get(HA_HOST + path, { headers: haHeaders(), timeout: 20000 });
  } catch (e) {
    throw haErr("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && response.statusCode);
  if (status >= 400) throw haErr("接口返回 HTTP " + status);
  var data = response && response.data !== undefined ? response.data : response;
  if (typeof data === "string") {
    try { data = haDecode(data); } catch (e) { throw haErr("响应解码失败"); }
  }
  if (!data || typeof data !== "object") throw haErr("响应格式不符");
  return data;
}
async function haCommon() {
  if (haCommonCache) return haCommonCache;
  var r = await haGet("/api/cache/common");
  if (Number(r.code) !== 0 || !r.data) throw haErr("公共配置加载失败");
  haCommonCache = r.data;
  return haCommonCache;
}
async function haHome() {
  if (haHomeCache && Date.now() - haHomeAt < 5 * 60 * 1000) return haHomeCache;
  var r = await haGet("/api/cache/film-b/index");
  if (Number(r.code) !== 0 || !r.data) throw haErr("首页加载失败");
  haHomeCache = r.data;
  haHomeAt = Date.now();
  return haHomeCache;
}
function haTypeName(typeId) {
  var types = (haCommonCache && haCommonCache.filmBTypes) || [];
  for (var i = 0; i < types.length; i++) {
    if (String(types[i].typeId) === String(typeId)) return String(types[i].typeName || "");
  }
  return "";
}
function haItem(raw, cat) {
  if (!raw || typeof raw !== "object") return null;
  var id = haId(raw.vodId), title = haClean(raw.vodName, 180);
  if (!id || !title) return null;
  haRawMap[id] = raw;
  var item = { id: haLink(id), type: "url", mediaType: "tv", title: title, link: haLink(id) };
  var desc = haClean(raw.vodBlurb || raw.vodTag || "", 800);
  if (desc) item.description = desc;
  var duration = Number(raw.vodDuration);
  if (isFinite(duration) && duration > 0) item.duration = duration;
  var typeName = haTypeName(raw.typeId);
  var sub = typeName || "";
  if (cat) sub = (sub ? sub + " · " : "") + cat;
  if (sub) item.subtitle = sub;
  return item;
}
function haItems(list, cat) {
  var out = [], seen = {}, i;
  if (!Array.isArray(list)) return out;
  for (i = 0; i < list.length; i++) {
    var item = haItem(list[i], cat);
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  return out;
}
async function haAll() {
  await haCommon();
  var home = await haHome();
  var out = [], seen = {};
  var rows = [
    { list: home.dailyUpdateVods || [], cat: "" },
    { list: [], cat: "" }
  ];
  var daily = haItems(home.dailyUpdateVods || [], "");
  for (var i = 0; i < daily.length; i++) { if (!seen[daily[i].id]) { seen[daily[i].id] = true; out.push(daily[i]); } }
  var showcases = home.showcases || [];
  for (var j = 0; j < showcases.length; j++) {
    var cat = haClean(showcases[j].name, 40);
    var list = haItems(showcases[j].vods || [], cat);
    for (var k = 0; k < list.length; k++) {
      if (!seen[list[k].id]) { seen[list[k].id] = true; out.push(list[k]); }
    }
  }
  return out;
}
async function loadLatest() {
  await haCommon();
  var home = await haHome();
  return haItems(home.dailyUpdateVods || [], "");
}
async function loadFeatured() {
  return await haAll();
}
async function loadCategory(params) {
  var typeId = String((params && params.typeId) || "6");
  var all = await haAll();
  var out = [];
  for (var i = 0; i < all.length; i++) {
    var raw = haRawMap[haParseLink(all[i].id)];
    if (raw && String(raw.typeId) === typeId) out.push(all[i]);
  }
  return out;
}
async function search(params) {
  params = params || {};
  var keyword = haClean(params.keyword, 80);
  if (!keyword) return [];
  var all = await haAll(), out = [];
  for (var i = 0; i < all.length && out.length < 50; i++) {
    if (all[i].title.indexOf(keyword) >= 0) out.push(all[i]);
  }
  return out;
}
function haStream(raw) {
  var pic = String((raw && raw.vodPic) || "");
  var m = /\/vod\/([a-f0-9]{32})\//.exec(pic);
  if (!m) return "";
  var base = (haCommonCache && haCommonCache.s3Url) || HA_CDN_FALLBACK;
  var short = Number(raw.typeId) === 18 || Number(raw.typeId) === 19;
  return String(base).replace(/\/+$/, "") + "/vod/" + m[1] + "/" + (short ? "1/" : "") + "index.m3u8";
}
async function haDetail(id) {
  await haCommon();
  var raw = haRawMap[id];
  if (!raw) {
    await haAll();
    raw = haRawMap[id];
  }
  if (!raw) throw haErr("详情为空");
  return raw;
}
async function loadDetail(link) {
  var id = haParseLink(link);
  if (!id) throw haErr("无法识别的详情链接");
  var raw = await haDetail(id);
  var item = haItem(raw, "");
  if (!item) throw haErr("详情缺少必要字段");
  var url = haStream(raw);
  if (url) {
    item.videoUrl = url;
    item.customHeaders = haHeaders();
    item.episodeItems = [{
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: url, customHeaders: haHeaders()
    }];
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  var id = haParseLink(params.link) || haId(params.id);
  if (!id) throw haErr("没有有效的资源链接");
  var raw = await haDetail(id);
  var url = haStream(raw);
  if (!url) throw haErr("当前内容没有可用播放地址");
  return [{ name: "线路一", url: url, customHeaders: haHeaders() }];
}
