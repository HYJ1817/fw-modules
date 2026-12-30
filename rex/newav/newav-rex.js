/* NewAV · Rex 0.1.0
 * 站点 newav.co：列表、分类、标签、详情、相关与搜索都是公开 JSON 接口（/api/v1/...）。
 * 播放：GET /api/v1/videos/<slug>/play-token，需 Bearer token。
 *   - 免费视频：任意游客 token 可拿到完整播放地址。
 *   - 会员视频（isVipOnly 或分类含 cat-10）：游客 token 只返回 needPaywall 的预览地址，
 *     要先用 /vip/trial 领取站点的一次性体验 VIP（24 小时，每账号一次），做法同《NewAV 小助手》1.4.0。
 *   - 完整地址是站内 HLS 代理 /api/v1/laosiji/hls?u=<源 m3u8>，代理公开无需 token；
 *     清单里的分片地址带签名，直连源 CDN 会 403，所以统一走代理。
 * 封面 /api/v1/laosiji/img?p=... 是站内图片代理，可加 w / q 缩放。
 */
var WidgetMetadata = {
  id: "hyj1817.newav.rex",
  title: "NewAV",
  version: "0.1.0",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "首页、最新、最热、热榜、分类、标签、搜索、详情与 HLS 播放。直连站点公开接口，会员视频用游客体验 VIP 取流。",
  site: "https://newav.co/",
  detailCacheDuration: 300,
  globalParams: [
    { name: "coverWidth", title: "封面宽度", type: "enumeration", value: "480", enumOptions: [
      { title: "480（省流量）", value: "480" },
      { title: "360（更省）", value: "360" },
      { title: "720（更清晰）", value: "720" },
      { title: "原图", value: "0" }
    ] },
    { name: "vipTrial", title: "会员视频体验 VIP", type: "enumeration", value: "enabled", description: "关闭后会员视频只返回提示；开启时用游客账号领取站点的一次性体验 VIP（24 小时）", enumOptions: [
      { title: "启用", value: "enabled" },
      { title: "禁用", value: "disabled" }
    ] },
    { name: "probeDuration", title: "播放前补充时长", type: "enumeration", value: "off", description: "默认直接返回线路；开启时额外请求媒体清单，可能增加等待", enumOptions: [
      { title: "关闭", value: "off" },
      { title: "开启", value: "on" }
    ] },
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" },
      { title: "禁用", value: "disabled" }
    ] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto", enumOptions: [
      { title: "自动", value: "auto" },
      { title: "系统播放器", value: "system" },
      { title: "软件解码", value: "app" }
    ] }
  ],
  modules: [
    { id: "home", title: "首页", functionName: "loadHome", type: "video", cacheDuration: 300, params: [] },
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "hot", title: "最热", functionName: "loadHot", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "ranking", title: "热榜", functionName: "loadRanking", type: "video", cacheDuration: 300,
      params: [
        { name: "period", title: "周期", type: "enumeration", value: "week", enumOptions: [
          { title: "7 日热榜", value: "week" },
          { title: "今日热榜", value: "today" }
        ] }
      ] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 300,
      params: [
        { name: "category", title: "分类", type: "enumeration", value: "cat-7", enumOptions: [
          { title: "巨乳", value: "cat-7" },
          { title: "素人", value: "cat" },
          { title: "中出", value: "cat-8" },
          { title: "无码", value: "cat-5" },
          { title: "学生", value: "cat-9" },
          { title: "NTR", value: "ntr" },
          { title: "调教SM", value: "sm" },
          { title: "OL", value: "ol" },
          { title: "偶像", value: "cat-3" },
          { title: "多人", value: "cat-6" },
          { title: "睡奸", value: "cat-13" },
          { title: "痴女", value: "cat-2" },
          { title: "企划", value: "cat-1" },
          { title: "新番预告", value: "cat-4" },
          { title: "高清", value: "cat-12" },
          { title: "复仇", value: "cat-11" },
          { title: "会员专享", value: "cat-10" }
        ] },
        { name: "sort", title: "排序", type: "enumeration", value: "latest", enumOptions: [
          { title: "最新", value: "latest" },
          { title: "最热", value: "hot" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "tags", title: "标签", functionName: "loadTag", type: "video", cacheDuration: 300,
      params: [
        { name: "tag", title: "标签", type: "enumeration", value: "中文字幕", enumOptions: [
          { title: "中文字幕", value: "中文字幕" },
          { title: "日本", value: "日本" },
          { title: "巨乳", value: "巨乳" },
          { title: "中出内射", value: "中出内射" },
          { title: "素人", value: "素人" },
          { title: "人妻", value: "人妻" },
          { title: "口交", value: "口交" },
          { title: "无码", value: "无码" },
          { title: "上位骑乘", value: "上位骑乘" },
          { title: "后入", value: "后入" },
          { title: "学生", value: "学生" },
          { title: "寝取NTR", value: "寝取NTR" },
          { title: "3P", value: "3P" },
          { title: "熟女", value: "熟女" },
          { title: "制服", value: "制服" },
          { title: "乳交", value: "乳交" },
          { title: "SM", value: "SM" },
          { title: "美乳", value: "美乳" },
          { title: "OL", value: "OL" },
          { title: "颜射", value: "颜射" },
          { title: "潮吹放尿", value: "潮吹放尿" },
          { title: "自拍", value: "自拍" },
          { title: "欧美", value: "欧美" }
        ] }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词 / 番号", type: "input" },
        { name: "sort", title: "排序", type: "enumeration", value: "relevance", enumOptions: [
          { title: "相关度", value: "relevance" },
          { title: "最新", value: "new" },
          { title: "最热", value: "hot" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "NewAV 搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词 / 番号", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var NAV_SITE = "https://newav.co";
var NAV_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
var NAV_LINK = "nav:";
var NAV_PREFS_KEY = "hyj1817.newav.prefs";
var NAV_PAGE_SIZE = 24;
var NAV_RANK_LIMIT = 30;
var NAV_WEEK_LIMIT = 12;
var NAV_WEEK_CAP = 60;
var NAV_TAG_LIMIT = 48;
// 详情与线路共享的短时缓存：详情接口稳定，播放地址短时有效，分开处理
var NAV_DETAIL_KEY = "hyj1817.newav.details.v1";
var NAV_DETAIL_TTL = 5 * 60 * 1000;
var NAV_DETAIL_MAX = 24;
// 游客会话：token 是 7 天 JWT，这里按 5 天保守估计；体验 VIP 24 小时且每账号一次
var NAV_AUTH_KEY = "hyj1817.newav.auth.v1";
var NAV_TOKEN_TTL = 5 * 24 * 3600 * 1000;
var NAV_VIP_GUARD = 60 * 1000;
var navAuthFlight = null;

function navErr(message) { return new Error("NewAV：" + message); }
function navStorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function navStorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function navReadJson(key) {
  var saved = navStorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : null;
}
function navSavePrefs(params) {
  if (!params || typeof params !== "object") return;
  var saved = navReadJson(NAV_PREFS_KEY) || {};
  var changed = false;
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0 && saved.playerType !== params.playerType) {
    saved.playerType = params.playerType;
    changed = true;
  }
  if (typeof params.coverWidth === "string" && ["0", "360", "480", "720"].indexOf(params.coverWidth) >= 0 && saved.coverWidth !== params.coverWidth) {
    saved.coverWidth = params.coverWidth;
    changed = true;
  }
  if (typeof params.vipTrial === "string" && ["enabled", "disabled"].indexOf(params.vipTrial) >= 0 && saved.vipTrial !== params.vipTrial) {
    saved.vipTrial = params.vipTrial;
    changed = true;
  }
  if (changed) navStorageSet(NAV_PREFS_KEY, saved);
}
function navPref(params, name) {
  if (params && typeof params[name] === "string" && params[name]) return params[name];
  var saved = navReadJson(NAV_PREFS_KEY);
  return saved && typeof saved[name] === "string" ? saved[name] : "";
}
function navSwitch(params, name, allowed) {
  var value = String(navPref(params, name) || "").toLowerCase();
  return allowed.indexOf(value) >= 0 ? value : "";
}
function navPlayerType(params) {
  var value = navSwitch(params, "playerType", ["system", "app"]);
  return value;
}
function navCoverWidth(params) {
  var value = navSwitch(params, "coverWidth", ["0", "360", "480", "720"]);
  return value || "480";
}
function navTrialEnabled(params) {
  return navSwitch(params, "vipTrial", ["disabled"]) !== "disabled";
}
function navProbeOn(params) {
  return navSwitch(params, "probeDuration", ["on"]) === "on";
}
function navClean(value, max) {
  var text = String(value == null ? "" : value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function navFormatDuration(sec) {
  var n = Math.floor(Number(sec));
  if (!isFinite(n) || n <= 0) return "";
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  function pad(v) { return v < 10 ? "0" + v : String(v); }
  return h > 0 ? (h + ":" + pad(m) + ":" + pad(s)) : (pad(m) + ":" + pad(s));
}
function navFormatCount(value) {
  var n = Number(value);
  if (!isFinite(n) || n <= 0) return "";
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  return String(Math.floor(n));
}
function navPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,5}$/.test(raw) ? raw : "1";
}
function navSlug(value) {
  var slug = String(value == null ? "" : value).trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{2,79}$/.test(slug) ? slug : "";
}
function navLink(slug, episode) {
  var base = NAV_LINK + navSlug(slug);
  return episode ? base + ":" + String(episode) : base;
}
function navParseLink(value) {
  if (typeof value !== "string") return null;
  var text = value.trim();
  if (/^nav%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return null; }
  }
  if (text.indexOf(NAV_LINK) !== 0) return null;
  var parts = text.slice(NAV_LINK.length).split(":");
  var slug = navSlug(parts[0]);
  if (!slug) return null;
  var episode = 0;
  if (parts.length > 1) {
    if (parts.length > 2 || !/^[1-9][0-9]{0,3}$/.test(parts[1])) return null;
    episode = Number(parts[1]);
  }
  return { slug: slug, episode: episode };
}
function navHttpCode(err) {
  var m = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return m ? m[1] : "";
}
function navHeaders(extra) {
  var headers = {
    "User-Agent": NAV_UA,
    "Accept": "application/json, text/plain, */*",
    "Accept-Encoding": "identity",
    "Origin": NAV_SITE,
    "Referer": NAV_SITE + "/"
  };
  if (extra) {
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) headers[k] = extra[k];
  }
  return headers;
}
async function navRequest(method, path, options) {
  options = options || {};
  var url = /^https?:\/\//i.test(path) ? path : NAV_SITE + path;
  var headers = navHeaders(options.headers);
  var body = options.body;
  var response;
  try {
    if (typeof Widget.http.request === "function") {
      var init = { url: url, method: method, headers: headers, timeout: options.timeout || 20 };
      if (body !== undefined) init.data = body;
      response = await Widget.http.request(init);
    } else if (method === "POST" && typeof Widget.http.post === "function") {
      response = await Widget.http.post(url, body, { headers: headers });
    } else if (typeof Widget.http.get === "function") {
      response = await Widget.http.get(url, { headers: headers });
    } else {
      throw new Error("host has no http");
    }
  } catch (e) {
    var code = navHttpCode(e);
    if (code) return { status: Number(code), data: "" };
    throw navErr("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && (response.statusCode != null ? response.statusCode : (response.status != null ? response.status : 0)));
  var data = response && response.data !== undefined ? response.data : response;
  return { status: status || 0, data: data };
}
function navJson(res, notFound) {
  if (res.status === 404 || res.status === 410) throw navErr(notFound || "内容不存在或已下架");
  if (res.status === 429) throw navErr("请求过于频繁，请稍后重试");
  if (res.status === 403 || res.status === 503) {
    if (/Just a moment|Attention Required|cf-chl|challenge-platform/i.test(String(res.data == null ? "" : res.data))) {
      throw navErr("站点要求浏览器验证，请稍后重试");
    }
    throw navErr("站点拒绝访问（HTTP " + res.status + "）");
  }
  if (res.status && (res.status < 200 || res.status >= 300)) throw navErr("站点请求失败（HTTP " + res.status + "）");
  var data = res.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data.replace(/^\uFEFF/, "")); }
    catch (e) { throw navErr("站点返回格式不认识，可能改版或要求验证"); }
  }
  if (!data || typeof data !== "object") throw navErr("站点返回格式不认识，可能改版或要求验证");
  return data;
}
async function navApi(path, options) {
  options = options || {};
  var res = await navRequest("GET", "/api/v1" + path, options);
  return navJson(res, options.notFound);
}
async function navApiPost(path, payload, token, timeout) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  return await navRequest("POST", "/api/v1" + path, {
    headers: headers, body: JSON.stringify(payload || {}), timeout: timeout || 20
  });
}

// ---------------------------------------------------------------------------
// 站点数据映射
// ---------------------------------------------------------------------------

function navCoverUrl(raw, width) {
  var url = String(raw == null ? "" : raw).trim();
  if (!url || /[\r\n]/.test(url)) return "";
  if (url.charAt(0) === "/") url = NAV_SITE + url;
  if (!/^https:\/\//i.test(url) || url.length > 2048) return "";
  if (width && width !== "0" && url.indexOf(NAV_SITE + "/api/v1/laosiji/img") === 0) {
    url += (url.indexOf("?") >= 0 ? "&" : "?") + "w=" + width + "&q=75";
  }
  return url;
}
function navIsVip(raw) {
  if (!raw || typeof raw !== "object") return false;
  if (raw.isVipOnly === true) return true;
  var cats = raw.categories || [];
  for (var i = 0; i < cats.length; i++) if (cats[i] && cats[i].code === "cat-10") return true;
  return false;
}
function navItem(raw, width) {
  if (!raw || typeof raw !== "object") return null;
  var slug = navSlug(raw.slug);
  var title = navClean(raw.title, 300);
  if (!slug || !title) return null;
  var link = navLink(slug);
  var item = { id: link, type: "url", mediaType: "tv", title: title, link: link };
  var poster = navCoverUrl(raw.cover, width);
  if (poster) item.posterPath = poster;
  var sub = [];
  var duration = Number(raw.durationSec);
  if (isFinite(duration) && duration > 0) {
    item.duration = Math.floor(duration);
    sub.push(navFormatDuration(duration));
  }
  var rating = Number(raw.rating);
  if (isFinite(rating) && rating > 0) sub.push("评分 " + rating.toFixed(1));
  if (navIsVip(raw)) sub.push("VIP");
  if (sub.length) item.subtitle = sub.join(" · ").slice(0, 200);
  return item;
}
function navItems(list, width) {
  var out = [], seen = {}, i;
  if (!Array.isArray(list)) return out;
  for (i = 0; i < list.length; i++) {
    var item = navItem(list[i], width);
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  return out;
}
function navList(data, width) {
  if (!Array.isArray(data.items)) throw navErr("列表返回格式不认识，站点可能改版");
  return navItems(data.items, width);
}
function navNames(list, field, max) {
  var names = [];
  if (!Array.isArray(list)) return names;
  for (var i = 0; i < list.length; i++) {
    var raw = list[i];
    var name = navClean(raw && typeof raw === "object" ? raw[field] : raw, max || 60);
    if (name && names.indexOf(name) < 0) names.push(name);
  }
  return names;
}
function navRankItems(days) {
  var all = [];
  if (!Array.isArray(days)) return all;
  for (var d = 0; d < days.length; d++) {
    var day = days[d];
    if (day && Array.isArray(day.items)) all = all.concat(day.items);
  }
  return all;
}

// ---------------------------------------------------------------------------
// 列表与搜索
// ---------------------------------------------------------------------------

async function navVideos(params, options) {
  var width = navCoverWidth(params);
  var page = Number(navPage(params));
  var path = "/videos?page=" + page + "&pageSize=" + NAV_PAGE_SIZE;
  if (options.sort) path += "&sort=" + encodeURIComponent(options.sort);
  if (options.categoryCode) path += "&categoryCode=" + encodeURIComponent(options.categoryCode);
  var data = await navApi(path, { notFound: "列表不存在或已下架" });
  return navList(data, width);
}
async function loadHome(params) {
  navSavePrefs(params);
  var width = navCoverWidth(params);
  var pair = await Promise.all([
    navApi("/hot-picks?days=1&limit=" + NAV_RANK_LIMIT).catch(function () { return null; }),
    navApi("/videos?sort=hot&page=1&pageSize=" + NAV_PAGE_SIZE).catch(function () { return null; })
  ]);
  var picks = pair[0] ? navRankItems(pair[0].days) : [];
  var hot = pair[1] && Array.isArray(pair[1].items) ? pair[1].items : [];
  var out = [], seen = {};
  function push(item) {
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  var pickItems = navItems(picks, width);
  for (var i = 0; i < pickItems.length; i++) push(pickItems[i]);
  var hotItems = navItems(hot, width);
  for (var j = 0; j < hotItems.length; j++) push(hotItems[j]);
  if (!out.length) throw navErr("首页加载失败，站点可能改版或暂时不可用");
  return out;
}
async function loadLatest(params) {
  navSavePrefs(params);
  return await navVideos(params, { sort: "latest" });
}
async function loadHot(params) {
  navSavePrefs(params);
  return await navVideos(params, { sort: "hot" });
}
async function loadRanking(params) {
  params = params || {};
  navSavePrefs(params);
  var width = navCoverWidth(params);
  var today = String(params.period || "week") === "today";
  var path = today ? ("/hot-picks?days=1&limit=" + NAV_RANK_LIMIT) : ("/hot-picks?days=7&limit=" + NAV_WEEK_LIMIT);
  var data = await navApi(path, { notFound: "热榜不存在或已下架" });
  if (!data || !Array.isArray(data.days)) throw navErr("热榜返回格式不认识，站点可能改版");
  var out = navItems(navRankItems(data.days), width);
  if (!today && out.length > NAV_WEEK_CAP) out = out.slice(0, NAV_WEEK_CAP);
  if (!out.length) throw navErr("热榜暂无数据");
  return out;
}
async function loadCategory(params) {
  params = params || {};
  navSavePrefs(params);
  var category = String(params.category || "cat-7");
  if (!/^[a-z0-9-]{1,16}$/i.test(category)) throw navErr("分类无效，请重新选择");
  var sort = String(params.sort || "latest") === "hot" ? "hot" : "latest";
  return await navVideos(params, { sort: sort, categoryCode: category });
}
async function loadTag(params) {
  params = params || {};
  navSavePrefs(params);
  var width = navCoverWidth(params);
  var tag = navClean(params.tag, 40);
  if (!tag) throw navErr("标签无效，请重新选择");
  var data = await navApi("/tags/by-name/" + encodeURIComponent(tag), { notFound: "标签不存在或已下架" });
  if (!Array.isArray(data.videos)) throw navErr("标签返回格式不认识，站点可能改版");
  // 标签接口一次最多返回 200 条且不支持分页，只取前 NAV_TAG_LIMIT 条
  return navItems(data.videos.slice(0, NAV_TAG_LIMIT), width);
}
async function search(params) {
  params = params || {};
  navSavePrefs(params);
  var width = navCoverWidth(params);
  var keyword = navClean(params.keyword, 80);
  if (!keyword) return [];
  var sort = String(params.sort || "relevance");
  if (["relevance", "new", "hot"].indexOf(sort) < 0) sort = "relevance";
  var path = "/search?q=" + encodeURIComponent(keyword) + "&page=" + Number(navPage(params)) +
    "&pageSize=" + NAV_PAGE_SIZE + "&sort=" + sort;
  var data = await navApi(path, { notFound: "搜索失败" });
  if (!Array.isArray(data.items)) throw navErr("搜索返回格式不认识，站点可能改版");
  return navItems(data.items, width);
}

// ---------------------------------------------------------------------------
// 游客会话与体验 VIP（流程照《NewAV 小助手》1.4.0）
// ---------------------------------------------------------------------------

function navAuthState() {
  var saved = navReadJson(NAV_AUTH_KEY) || {};
  return {
    aid: typeof saved.aid === "string" && /^[a-z0-9]{8,32}$/.test(saved.aid) ? saved.aid : "",
    token: typeof saved.token === "string" ? saved.token : "",
    tokenExp: Number(saved.tokenExp) || 0,
    vipExp: Number(saved.vipExp) || 0
  };
}
// 新游客账号的匿名设备号：站点按 aid 识别设备，体验 VIP 每账号一次
function navNewAid() { return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
async function navLoginGuest(aid) {
  var res = await navApiPost("/auth/guest", { aid: aid, platform: "web", sourceKnown: true }, "", 20);
  var data = navJson(res, "游客登录失败");
  if (!data.token || typeof data.token !== "string" || data.token.length > 4096) throw navErr("游客账号没有返回 token");
  return data.token;
}
async function navVipStatus(token) {
  var res = await navRequest("GET", "/api/v1/vip/status", { headers: { "Authorization": "Bearer " + token } });
  if (res.status === 401 || res.status === 403) return null;
  var data = navJson(res, "VIP 状态查询失败");
  return data && data.isVip === true ? data : null;
}
async function navGuestSession(fresh) {
  var s = navAuthState(), now = Date.now();
  var aid = (!fresh && s.aid) ? s.aid : navNewAid();
  var token = await navLoginGuest(aid);
  var next = { aid: aid, token: token, tokenExp: now + NAV_TOKEN_TTL, vipExp: s.aid === aid ? s.vipExp : 0 };
  navStorageSet(NAV_AUTH_KEY, next);
  return next;
}
async function navVipSession(fresh) {
  var s = navAuthState(), now = Date.now();
  if (!fresh && s.token && s.vipExp > now + NAV_VIP_GUARD) return s;
  // 体验 VIP 每账号一次：换一个新游客账号去领
  var aid = navNewAid();
  var token = await navLoginGuest(aid);
  var res = await navApiPost("/vip/trial", {}, token, 20);
  var tj = null;
  if (res.status >= 200 && res.status < 300) tj = navJson(res, "体验 VIP 领取失败");
  if (!tj || tj.ok !== true) {
    var hint = "";
    try { hint = navClean((JSON.parse(String(res.data)).message), 60); } catch (e) {}
    throw navErr("体验 VIP 领取失败" + (hint ? "：" + hint : "（HTTP " + res.status + "）"));
  }
  var st = await navVipStatus(token);
  if (!st) throw navErr("体验 VIP 未生效");
  var exp = Date.parse(st.expireAt || tj.expireAt || "");
  if (!isFinite(exp) || exp <= now + 1000) throw navErr("体验 VIP 未生效或已过期");
  var next = { aid: aid, token: token, tokenExp: now + NAV_TOKEN_TTL, vipExp: exp };
  navStorageSet(NAV_AUTH_KEY, next);
  return next;
}
function navSession(needVip, fresh) {
  var s = navAuthState(), now = Date.now();
  if (!fresh && s.token && (needVip ? s.vipExp > now + NAV_VIP_GUARD : s.tokenExp > now + 60000)) {
    return Promise.resolve(s);
  }
  if (navAuthFlight && navAuthFlight.vip === needVip && navAuthFlight.fresh === !!fresh) return navAuthFlight.promise;
  var flight = { vip: needVip, fresh: !!fresh, promise: null };
  flight.promise = (needVip ? navVipSession(!!fresh) : navGuestSession(!!fresh)).then(function (value) {
    if (navAuthFlight === flight) navAuthFlight = null;
    return value;
  }, function (error) {
    if (navAuthFlight === flight) navAuthFlight = null;
    throw error;
  });
  navAuthFlight = flight;
  return flight.promise;
}

// ---------------------------------------------------------------------------
// 详情与播放
// ---------------------------------------------------------------------------

function navCachedDetail(slug) {
  var map = navReadJson(NAV_DETAIL_KEY) || {}, now = Date.now();
  var hit = map[slug];
  return hit && hit.t <= now && now - hit.t < NAV_DETAIL_TTL && hit.raw && typeof hit.raw === "object" ? hit : null;
}
function navStoreDetail(slug, raw) {
  var map = navReadJson(NAV_DETAIL_KEY) || {}, now = Date.now();
  Object.keys(map).forEach(function (k) {
    if (!map[k] || now - Number(map[k].t || 0) >= NAV_DETAIL_TTL || map[k].t > now) delete map[k];
  });
  var keys = Object.keys(map).filter(function (k) { return k !== slug; });
  keys.sort(function (a, b) { return map[a].t - map[b].t; });
  while (keys.length >= NAV_DETAIL_MAX) delete map[keys.shift()];
  map[slug] = { t: now, raw: raw };
  navStorageSet(NAV_DETAIL_KEY, map);
}
async function navFetchDetail(slug) {
  var data = await navApi("/videos/" + encodeURIComponent(slug), { notFound: "视频不存在或已下架" });
  if (!data || navSlug(data.slug) !== slug) throw navErr("详情返回格式不认识，站点可能改版");
  return data;
}
async function navDetailRaw(slug) {
  var hit = navCachedDetail(slug);
  if (hit) return hit.raw;
  var raw = await navFetchDetail(slug);
  navStoreDetail(slug, raw);
  return raw;
}
function navDetailFrom(raw, slug) {
  var title = navClean(raw.title, 300);
  var link = navLink(slug);
  var item = { id: link, type: "url", mediaType: "tv", title: title || slug, link: link };
  var poster = navCoverUrl(raw.cover, navCoverWidth(null));
  if (poster) item.posterPath = poster;
  var sub = [];
  var date = String(raw.publishedAt || "").slice(0, 10);
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
    item.releaseDate = date;
    sub.push(date);
  }
  var duration = Number(raw.durationSec);
  if (isFinite(duration) && duration > 0) {
    item.duration = Math.floor(duration);
    item.durationText = navFormatDuration(duration);
    sub.push(item.durationText);
  }
  var rating = Number(raw.rating);
  if (isFinite(rating) && rating > 0) sub.push("评分 " + rating.toFixed(1));
  if (navIsVip(raw)) sub.push("VIP");
  if (sub.length) item.subtitle = sub.join(" · ").slice(0, 200);
  var desc = navClean(raw.description, 6000);
  var lines = [];
  var actors = navNames(raw.actors, "name", 60);
  if (actors.length) lines.push("演员：" + actors.join(" / "));
  var pubs = navNames(raw.publishers, "name", 60);
  if (pubs.length) lines.push("片商：" + pubs.join(" / "));
  var cats = navNames(raw.categories, "name", 40);
  if (cats.length) lines.push("分类：" + cats.join(" / "));
  var tags = navNames(raw.tags, null, 40);
  if (tags.length) lines.push("标签：" + tags.join(" / "));
  var views = Number(raw.views);
  if (isFinite(views) && views > 0) lines.push("播放：" + navFormatCount(views));
  var parts = [];
  if (desc) parts.push(desc);
  if (lines.length) parts.push(lines.join("\n"));
  if (parts.length) item.description = parts.join("\n\n").slice(0, 6000);
  if (cats.length) item.genreTitle = cats.join(" / ").slice(0, 400);
  return item;
}
function navStreamHeaders() {
  return { "User-Agent": NAV_UA, "Referer": NAV_SITE + "/" };
}
function navPlayUrl(raw) {
  var url = String((raw && raw.url) || "").trim();
  if (!url) return "";
  if (url.charAt(0) === "/") url = NAV_SITE + url;
  return /^https:\/\//i.test(url) && url.length <= 2048 ? url : "";
}
// 返回 { url, lines, isPreview, needPaywall, needRegister, allowedSec }
async function navPlayToken(slug, token, timeout) {
  var res = await navRequest("GET", "/api/v1/videos/" + encodeURIComponent(slug) + "/play-token", {
    headers: { "Authorization": "Bearer " + token }, timeout: timeout || 20
  });
  if (res.status === 401 || res.status === 403) return { authFailed: true, url: "", lines: [] };
  if (res.status === 404 || res.status === 410) throw navErr("视频不存在或已下架");
  if (res.status === 429) throw navErr("请求过于频繁，请稍后重试");
  if (res.status && (res.status < 200 || res.status >= 300)) throw navErr("取播放地址失败（HTTP " + res.status + "）");
  var data = res.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data.replace(/^\uFEFF/, "")); }
    catch (e) { throw navErr("播放接口返回格式不认识，站点可能改版"); }
  }
  if (!data || typeof data !== "object" || (data.url === undefined && data.lines === undefined)) {
    throw navErr("播放接口返回格式不认识，站点可能改版");
  }
  var lines = [];
  if (Array.isArray(data.lines)) {
    for (var i = 0; i < data.lines.length; i++) {
      var line = data.lines[i];
      if (!line || !Array.isArray(line.episodes)) continue;
      var eps = [];
      for (var j = 0; j < line.episodes.length; j++) {
        var epUrl = navPlayUrl(line.episodes[j]);
        if (epUrl) eps.push({ name: navClean(line.episodes[j].name, 20) || String(j + 1), url: epUrl });
      }
      if (eps.length) lines.push({ from: navClean(line.from, 30) || ("线路" + (lines.length + 1)), episodes: eps });
    }
  }
  return {
    url: navPlayUrl(data), lines: lines,
    isPreview: data.isPreview === true,
    needPaywall: data.needPaywall === true,
    needRegister: data.needRegister === true,
    allowedSec: Number(data.allowedSec) || 0
  };
}
function navPlayable(play) {
  return !!(play && play.url && !play.needPaywall && !play.isPreview && !play.needRegister);
}
async function navM3u8Duration(url, timeout) {
  try {
    var res = await navRequest("GET", url, { timeout: timeout || 3, headers: { "Accept": "*/*", "Referer": NAV_SITE + "/" } });
    if (res.status && (res.status < 200 || res.status >= 300)) return 0;
    var text = typeof res.data === "string" ? res.data : "";
    if (text.indexOf("#EXTM3U") < 0) return 0;
    var total = 0, m, re = /#EXTINF:\s*([0-9]+(?:\.[0-9]+)?)/g;
    while ((m = re.exec(text))) total += Number(m[1]);
    return total > 0 && total < 12 * 3600 ? Math.round(total) : 0;
  } catch (e) { return 0; }
}
// 取流顺序：游客 token 足够放免费视频；会员视频再领取体验 VIP；都拿不到完整地址时明确报原因
async function navResolvePlay(slug, isVip, params) {
  var play = await navPlayToken(slug, (await navSession(false)).token, 20);
  if (play.authFailed) {
    // 缓存的游客 token 被服务端拒绝：换一个新游客账号重试一次
    play = await navPlayToken(slug, (await navSession(false, true)).token, 20);
    if (play.authFailed) throw navErr("游客登录状态失效，请稍后重试");
  }
  if (navPlayable(play)) return play;
  if (!isVip && play.needPaywall !== true) {
    if (play.needRegister) throw navErr("站点要求游客登录后才能播放，请稍后重试");
    throw navErr("未获取到可用的播放地址，站点可能改版");
  }
  if (!navTrialEnabled(params)) throw navErr("该视频是会员专享，需在设置开启「会员视频体验 VIP」后播放");
  var vip = await navSession(true, false);
  play = await navPlayToken(slug, vip.token, 20);
  if (navPlayable(play)) return play;
  if (play.authFailed || play.needPaywall === true) {
    // 缓存的体验 VIP 已失效：换新游客账号重领一次
    var fresh = await navSession(true, true);
    play = await navPlayToken(slug, fresh.token, 20);
    if (navPlayable(play)) return play;
  }
  throw navErr("会员视频未解锁，体验 VIP 已领取过或站点限制，暂时无法播放");
}
function navEpisodeList(play) {
  var eps = [];
  if (play && Array.isArray(play.lines) && play.lines.length) {
    var multiLine = play.lines.length > 1;
    for (var i = 0; i < play.lines.length; i++) {
      var line = play.lines[i];
      var list = line.episodes || [];
      if (!list.length) continue;
      if (!multiLine && list.length === 1) { eps.push({ name: "正片", url: list[0].url }); continue; }
      for (var j = 0; j < list.length; j++) {
        var label = navClean(list[j].name, 20);
        var name;
        if (/^[0-9]{1,3}$/.test(label) && !multiLine) name = "第 " + label + " 集";
        else if (multiLine) name = (line.from || ("线路 " + (i + 1))) + " · " + (label || ("第 " + (j + 1) + " 集"));
        else name = label || ("第 " + (j + 1) + " 集");
        eps.push({ name: name.slice(0, 60), url: list[j].url });
      }
    }
  }
  if (!eps.length && play && play.url) eps.push({ name: "正片", url: play.url });
  return eps;
}
var navPlayCache = { ttl: 90 * 1000, max: 12, map: {} };
function navPlayCached(slug, play) {
  var now = Date.now(), map = navPlayCache.map;
  if (!play) {
    var hit = map[slug];
    return hit && hit.t + navPlayCache.ttl > now ? hit.play : null;
  }
  Object.keys(map).forEach(function (k) { if (map[k].t + navPlayCache.ttl <= now) delete map[k]; });
  var keys = Object.keys(map).filter(function (k) { return k !== slug; });
  if (keys.length >= navPlayCache.max) {
    keys.sort(function (a, b) { return map[a].t - map[b].t; });
    while (keys.length >= navPlayCache.max) delete map[keys.shift()];
  }
  map[slug] = { t: now, play: play };
  return play;
}
async function navDetailPlay(slug, raw, params) {
  var cached = navPlayCached(slug, null);
  if (cached) return cached;
  var play = await navResolvePlay(slug, navIsVip(raw), params);
  return navPlayCached(slug, play);
}
async function loadDetail(link) {
  var target = navParseLink(link);
  if (!target) throw navErr("无法识别的详情链接");
  var slug = target.slug;
  var raw = await navDetailRaw(slug);
  var item = navDetailFrom(raw, slug);
  if (target.episode) {
    item.id = navLink(slug, target.episode);
    item.link = item.id;
  }
  try {
    var related = await navApi("/videos/" + encodeURIComponent(slug) + "/related?limit=8");
    if (Array.isArray(related)) {
      var list = navItems(related.filter(function (r) { return r && navSlug(r.slug) !== slug; }), navCoverWidth(null));
      if (list.length) item.relatedItems = list.slice(0, 8);
    }
  } catch (e) {}
  var pType = navPlayerType(null);
  var play = null, playError = "";
  try { play = await navDetailPlay(slug, raw, null); }
  catch (e) { playError = String((e && e.message) || "取播放地址失败").replace(/^NewAV：/, ""); }
  var eps = play ? navEpisodeList(play) : [];
  if (eps.length && target.episode > eps.length) throw navErr("该视频没有第 " + target.episode + " 集");
  if (eps.length) {
    var selected = target.episode ? target.episode - 1 : 0;
    if (eps.length > 1) item.subtitle = ((item.subtitle ? item.subtitle + " · " : "") + "共 " + eps.length + " 集").slice(0, 200);
    item.episodeItems = [];
    for (var i = 0; i < eps.length; i++) {
      var epLink = navLink(slug, eps.length > 1 ? (i + 1) : 0);
      var ep = { id: epLink, type: "url", mediaType: "tv", title: eps[i].name, episode: i + 1, link: epLink };
      if (i === selected) {
        ep.videoUrl = eps[i].url;
        ep.customHeaders = navStreamHeaders();
        if (pType) ep.playerType = pType;
      }
      item.episodeItems.push(ep);
    }
    item.videoUrl = eps[selected].url;
    item.customHeaders = navStreamHeaders();
    if (pType) item.playerType = pType;
  } else if (playError) {
    item.description = (item.description ? item.description + "\n\n" : "") + "播放提示：" + playError;
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  navSavePrefs(params);
  // 严格要求 nav: 前缀，避免聚合播放时劫持 TMDB 或其他模块的 ID
  var target = navParseLink(params.link) || navParseLink(params.id);
  if (!target) return [];
  var slug = target.slug;
  var raw = await navDetailRaw(slug);
  var play = await navDetailPlay(slug, raw, params);
  var eps = navEpisodeList(play);
  if (!eps.length) throw navErr("未在该视频中找到可用播放线路");
  var wanted = target.episode;
  if (!wanted) {
    var fromParam = String(params.episode == null ? "" : params.episode).trim();
    if (/^[1-9][0-9]{0,3}$/.test(fromParam)) wanted = Number(fromParam);
  }
  if (!wanted) wanted = 1;
  if (wanted > eps.length) throw navErr("该视频没有第 " + wanted + " 集");
  var chosen = eps[wanted - 1];
  var entry = {
    name: (eps.length > 1 ? ("第 " + wanted + " 集") : "正片") + "（HLS）",
    url: chosen.url,
    customHeaders: navStreamHeaders()
  };
  var pType = navPlayerType(params);
  if (pType) entry.playerType = pType;
  var seconds = 0;
  var duration = Number(raw.durationSec);
  if (eps.length === 1 && isFinite(duration) && duration > 0) seconds = Math.floor(duration);
  if (!seconds && navProbeOn(params)) seconds = await navM3u8Duration(chosen.url, 3);
  var durText = navFormatDuration(seconds);
  if (durText) entry.description = durText;
  return [entry];
}
