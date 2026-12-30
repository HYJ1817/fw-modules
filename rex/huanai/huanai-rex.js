/* 欢爱视频 · Rex 0.2.1
 * 直连站点 /api 公开接口；响应为 base64 位移编码，模块内解码。
 * 公共配置与首页并发拉取并持久化至 Widget.storage；视频 CDN 由 vodPic 的 32 位 md5 推导。
 */
var WidgetMetadata = {
  id: "hyj1817.huanai.rex",
  title: "欢爱视频",
  version: "0.2.1",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "最新、推荐合集、分类、搜索、详情与播放。直连站点公开接口，无需登录。",
  site: "https://uiy9yoppnr.hokszt.com/index",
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
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 300, params: [] },
    { id: "featured", title: "推荐合集", functionName: "loadFeatured", type: "video", cacheDuration: 300, params: [] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 300,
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
var HA_COMMON_KEY = "ha_common_v1";
var HA_HOME_KEY = "ha_home_v1";
var HA_PREFS_KEY = "ha_prefs_v1";
var HA_COMMON_TTL = 6 * 60 * 60 * 1000;
var HA_HOME_TTL = 5 * 60 * 1000;
var haCommonCache = null, haCommonAt = 0, haCommonFlight = null;
var haHomeCache = null, haHomeAt = 0, haHomeFlight = null;
var haRawMap = {};

function haErr(message) { return new Error("欢爱视频：" + message); }
function haStorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function haStorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function haSavePrefs(params) {
  if (!params || typeof params !== "object") return;
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0) {
    haStorageSet(HA_PREFS_KEY, { playerType: params.playerType });
  }
}
function haPlayerType(params) {
  var saved = haStorageGet(HA_PREFS_KEY);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  var value = String((params && params.playerType) || (saved && saved.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function haDecodeEntities(text) {
  return String(text == null ? "" : text)
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}
function haClean(value, max) {
  var text = haDecodeEntities(String(value == null ? "" : value).replace(/<[^>]*>/g, " "));
  text = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function haDuration(value) {
  if (typeof value === "number" && isFinite(value) && value > 0) return Math.floor(value);
  var text = String(value == null ? "" : value).trim();
  if (!text) return 0;
  if (/^[0-9]{1,6}$/.test(text)) return Number(text);
  var parts = text.split(":"), total = 0, i;
  if (parts.length < 2 || parts.length > 3) return 0;
  for (i = 0; i < parts.length; i++) {
    if (!/^[0-9]{1,3}$/.test(parts[i])) return 0;
    total = total * 60 + Number(parts[i]);
  }
  return total;
}
function haFormatDuration(sec) {
  var n = Math.floor(Number(sec));
  if (!isFinite(n) || n <= 0) return "";
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  function pad(v) { return v < 10 ? "0" + v : String(v); }
  return h > 0 ? (h + ":" + pad(m) + ":" + pad(s)) : (pad(m) + ":" + pad(s));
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
function haApiHeaders() {
  return {
    "User-Agent": HA_UA,
    "Vue-Path": "/index",
    "Accept": "application/json, text/plain, */*",
    "Accept-Encoding": "identity"
  };
}
function haStreamHeaders() {
  return { "User-Agent": HA_UA };
}
function haHttpErrCode(err) {
  var match = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return match ? match[1] : "";
}
async function haGet(path) {
  var response;
  try {
    if (typeof Widget.http.request === "function") {
      response = await Widget.http.request({ url: HA_HOST + path, method: "GET", headers: haApiHeaders(), timeout: 20 });
    } else {
      response = await Widget.http.get(HA_HOST + path, { headers: haApiHeaders() });
    }
  } catch (e) {
    var code = haHttpErrCode(e);
    throw haErr(code ? "接口返回 HTTP " + code : "网络请求失败，请检查网络或代理");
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
function haReadCached(key, ttl) {
  var saved = haStorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  if (saved && typeof saved === "object" && saved.v && Number(saved.t) <= Date.now() && Date.now() - Number(saved.t || 0) < ttl) {
    return saved;
  }
  return null;
}
function haInstallHome(home, at) {
  if (!home || !Array.isArray(home.dailyUpdateVods) || !Array.isArray(home.showcases)) throw haErr("首页响应格式不符");
  // The raw lookup is an index of this snapshot, not a second permanent cache.
  var map = {}, groups = [home.dailyUpdateVods];
  for (var i = 0; i < home.showcases.length; i++) {
    if (home.showcases[i] && Array.isArray(home.showcases[i].vods)) groups.push(home.showcases[i].vods);
  }
  for (var j = 0; j < groups.length; j++) {
    for (var k = 0; k < groups[j].length; k++) {
      var raw = groups[j][k], id = raw && haId(raw.vodId);
      if (id && !Object.prototype.hasOwnProperty.call(map, id)) map[id] = raw;
    }
  }
  haRawMap = map;
  haHomeCache = home;
  haHomeAt = at;
  return home;
}
async function haCommon() {
  if (haCommonCache && Date.now() - haCommonAt < HA_COMMON_TTL) return haCommonCache;
  var saved = haReadCached(HA_COMMON_KEY, HA_COMMON_TTL);
  if (saved) { haCommonCache = saved.v; haCommonAt = Number(saved.t); return haCommonCache; }
  if (haCommonFlight) return await haCommonFlight;
  haCommonFlight = (async function () {
    var r = await haGet("/api/cache/common");
    if (Number(r.code) !== 0 || !r.data) throw haErr("公共配置加载失败");
    haCommonCache = r.data;
    haCommonAt = Date.now();
    haStorageSet(HA_COMMON_KEY, { t: haCommonAt, v: haCommonCache });
    return haCommonCache;
  })();
  try { return await haCommonFlight; } finally { haCommonFlight = null; }
}
async function haHome() {
  if (haHomeCache && haHomeAt <= Date.now() && Date.now() - haHomeAt < HA_HOME_TTL) return haHomeCache;
  var saved = haReadCached(HA_HOME_KEY, HA_HOME_TTL);
  if (saved) return haInstallHome(saved.v, Number(saved.t));
  if (haHomeFlight) return await haHomeFlight;
  haHomeFlight = (async function () {
    var r = await haGet("/api/cache/film-b/index");
    if (Number(r.code) !== 0 || !r.data) throw haErr("首页加载失败");
    haInstallHome(r.data, Date.now());
    haStorageSet(HA_HOME_KEY, { t: haHomeAt, v: haHomeCache });
    return haHomeCache;
  })();
  try { return await haHomeFlight; } finally { haHomeFlight = null; }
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
  var item = { id: haLink(id), type: "url", mediaType: "tv", title: title, link: haLink(id) };
  var desc = haClean(raw.vodBlurb || raw.vodTag || "", 800);
  if (desc) item.description = desc;
  var duration = haDuration(raw.vodDuration);
  if (duration > 0) item.duration = duration;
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
  var pair = await Promise.all([haCommon(), haHome()]);
  var home = pair[1];
  var out = [], seen = {};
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
async function loadLatest(params) {
  haSavePrefs(params);
  var pair = await Promise.all([haCommon(), haHome()]);
  return haItems(pair[1].dailyUpdateVods || [], "");
}
async function loadFeatured(params) {
  haSavePrefs(params);
  return await haAll();
}
async function loadCategory(params) {
  haSavePrefs(params);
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
  haSavePrefs(params);
  var keyword = haClean(params.keyword, 80).toLowerCase();
  if (!keyword) return [];
  var all = await haAll(), out = [];
  for (var i = 0; i < all.length && out.length < 50; i++) {
    var hay = (all[i].title + " " + (all[i].description || "") + " " + (all[i].subtitle || "")).toLowerCase();
    if (hay.indexOf(keyword) >= 0) out.push(all[i]);
  }
  return out;
}
function haStream(raw) {
  var pic = String((raw && raw.vodPic) || "");
  var m = /\/vod\/([a-f0-9]{32})\//.exec(pic);
  if (!m) return "";
  var base = (haCommonCache && typeof haCommonCache.s3Url === "string" && /^https?:\/\//i.test(haCommonCache.s3Url))
    ? haCommonCache.s3Url : HA_CDN_FALLBACK;
  var short = Number(raw.typeId) === 18 || Number(raw.typeId) === 19;
  return base.replace(/\/+$/, "") + "/vod/" + m[1] + "/" + (short ? "1/" : "") + "index.m3u8";
}
async function haDetail(id) {
  await Promise.all([haCommon(), haHome()]);
  var raw = haRawMap[id];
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
    var pType = haPlayerType(null);
    item.videoUrl = url;
    item.customHeaders = haStreamHeaders();
    if (pType) item.playerType = pType;
    var ep = {
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: url, customHeaders: haStreamHeaders()
    };
    if (pType) ep.playerType = pType;
    item.episodeItems = [ep];
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  haSavePrefs(params);
  // 严格要求 ha: 前缀，避免聚合播放时误劫持 TMDB 或其他模块的数字 ID。
  var id = haParseLink(params.link) || haParseLink(params.id);
  if (!id) return [];
  var raw = await haDetail(id);
  var url = haStream(raw);
  if (!url) throw haErr("当前内容没有可用播放地址");
  var entry = { name: "线路一", url: url, customHeaders: haStreamHeaders() };
  var durText = haFormatDuration(haDuration(raw.vodDuration));
  if (durText) entry.description = durText;
  var pType = haPlayerType(params);
  if (pType) entry.playerType = pType;
  return [entry];
}
