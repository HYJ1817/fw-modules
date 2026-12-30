/* 足控社 · Rex 0.3.1
 * 直连站点 appapi；可选通过 QX 本地桥接轮换自有 UID 号池，池数据仅保存在 QX 本地。
 * 详情和播放权限以站点对当前 UID 的真实返回为准。
 */
var WidgetMetadata = {
  id: "hyj1817.zukong.rex",
  title: "足控社",
  version: "0.3.1",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "热门、最新、7 日好评、试看、分类、搜索、详情与播放线路。支持通过 QX 本地桥接使用自有号池，服务器授权状态原样保留。",
  site: "https://ios.zks03.cc",
  detailCacheDuration: 0,
  globalParams: [
    { name: "accountMode", title: "播放账号", type: "enumeration", value: "auto", enumOptions: [
      { title: "优先使用 QX 号池", value: "pool" },
      { title: "自动（桥不可用时使用游客）", value: "auto" },
      { title: "仅游客账号", value: "guest" }
    ] },
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto", enumOptions: [
      { title: "自动", value: "auto" }, { title: "系统播放器", value: "system" }, { title: "软件解码", value: "app" }
    ] }
  ],
  modules: [
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "new", title: "最新", functionName: "loadNew", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "liked", title: "7 日好评", functionName: "loadLiked", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "preview", title: "试看", functionName: "loadPreview", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 300,
      params: [
        { name: "classId", title: "分类", type: "enumeration", value: "77", enumOptions: [
          { title: "试看", value: "77" }, { title: "最新", value: "74" },
          { title: "国产", value: "cid:1" }, { title: "韩国", value: "cid:2" },
          { title: "亚洲", value: "cid:3" }, { title: "动漫", value: "cid:4" },
          { title: "欧美", value: "cid:5" }, { title: "日本", value: "cid:6" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词", type: "input" },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "bridge", title: "QX 桥接状态", functionName: "loadBridgeStatus", type: "video", cacheDuration: 0, params: [] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "足控社搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var ZK_BASES = [
  "https://apiv2.bananami.xyz/appapi",
  "https://svc.grapefruitmac.xyz/appapi",
  "https://core.orangeni.xyz/appapi"
];
var ZK_KEY = "gjiiNwRzp3yFiBDRmyz0NK7oz1Lz8jnd";
var ZK_PWD = "123456";
var ZK_DID = "H5zukongrex0001";
var ZK_ORIGIN = "https://ios.zks03.cc";
var ZK_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
var ZK_LINK = "zk:";
var ZK_AUTH_KEY = "zk_auth_v1";
var ZK_CID_KEY = "zk_preview_cid_v1";
var ZK_BASE_KEY = "zk_api_base_v1";
var ZK_PREFS_KEY = "zk_prefs_v1";
var ZKQX_BASE = "https://txscript.pages.dev/zukong-rex/v1";
var ZKQX_VERSION = "0.3.0"; // Bridge protocol version is independent of module patch releases.
var ZKQX_RETRY_KEY = "zk_bridge_retry_v1";
var ZKQX_SETUP = "请开启 Quantumult X 及足控社桥接规则，并启用 txscript.pages.dev 的 MITM。";
var ZK_AUTH_TTL = 20 * 60 * 1000;
var ZK_CID_TTL = 24 * 60 * 60 * 1000;
var ZK_BASE_TTL = 6 * 60 * 60 * 1000;
var zkAuth = null;
var zkAuthFlight = null;
var zkPreviewCid = null;
var zkActiveBase = "";

function zkErr(message) { return new Error("足控社：" + message); }
function zkStorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function zkStorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function zkStorageRemove(key) {
  try {
    if (Widget.storage && typeof Widget.storage.remove === "function") Widget.storage.remove(key);
  } catch (e) {}
}
function zkReadJson(key) {
  var saved = zkStorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : null;
}
function zkSavePrefs(params) {
  if (!params || typeof params !== "object") return;
  var saved = zkReadJson(ZK_PREFS_KEY) || {};
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0) saved.playerType = params.playerType;
  if (typeof params.accountMode === "string" && ["pool", "auto", "guest"].indexOf(params.accountMode) >= 0) saved.accountMode = params.accountMode;
  zkStorageSet(ZK_PREFS_KEY, saved);
}
function zkPlayerType(params) {
  var saved = zkReadJson(ZK_PREFS_KEY);
  var value = String((params && params.playerType) || (saved && saved.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function zkAccountMode(params) {
  var saved = zkReadJson(ZK_PREFS_KEY);
  // 默认 auto：桥没装或不在线时回落到游客，不能默认 pool 把所有人都挡在门外
  var value = String((params && params.accountMode) || (saved && saved.accountMode) || "auto").toLowerCase();
  return ["pool", "auto", "guest"].indexOf(value) >= 0 ? value : "auto";
}
function zkBridgeQuery(query) {
  var parts = [], key;
  for (key in query) if (Object.prototype.hasOwnProperty.call(query, key) && query[key] !== undefined && query[key] !== null) {
    parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(query[key])));
  }
  return parts.length ? "?" + parts.join("&") : "";
}
async function zkBridgeGet(path, query) {
  var response;
  try {
    var options = {
      headers: { "Accept": "application/json", "Cache-Control": "no-cache, no-store", "Pragma": "no-cache" },
      timeout: 5
    };
    var url = ZKQX_BASE + path + zkBridgeQuery(query || {});
    response = typeof Widget.http.request === "function"
      ? await Widget.http.request({ url: url, method: "GET", headers: options.headers, timeout: options.timeout })
      : await Widget.http.get(url, options);
  } catch (e) { throw zkBridgeSetupErr("QX 桥接网络失败"); }
  var status = Number(response && response.statusCode);
  if (status >= 400) throw zkBridgeSetupErr("QX 桥接返回 HTTP " + status);
  var body = null;
  try { body = zkParse(response); }
  catch (e) { throw zkBridgeSetupErr("QX 桥接响应不是 JSON"); }
  if (!body || typeof body.ok !== "boolean") throw zkBridgeSetupErr("QX 桥接响应格式不符");
  if (!body || body.ok !== true) throw zkErr(zkClean(body && body.error, 240) || ("QX 桥接响应异常。" + ZKQX_SETUP));
  zkStorageRemove(ZKQX_RETRY_KEY);
  return body.data;
}
function zkBridgeSetupErr(message) {
  var error = zkErr(message + "。" + ZKQX_SETUP);
  error.bridgeUnavailable = true;
  return error;
}
function zkBridgeCooling() {
  var saved = zkReadJson(ZKQX_RETRY_KEY);
  return saved && Number(saved.until) > Date.now() && Number(saved.until) <= Date.now() + 60000;
}
function zkBridgeFailed(error) {
  if (error && error.bridgeUnavailable) zkStorageSet(ZKQX_RETRY_KEY, { until: Date.now() + 60000 });
}
async function zkBridgeDetail(id, action) {
  var data = await zkBridgeGet("/" + action, { id: id });
  // /detail 带完整详情；/play 只回 locked 与 streamUrl，不能按详情校验
  if (action === "detail" && (!data || !data.detail || !data.detail.videoInfo)) throw zkErr("QX 号池桥接详情格式不符");
  if (data && data.streamUrl && !/^https:\/\/[^\s]+$/i.test(String(data.streamUrl))) throw zkErr("QX 桥接返回了无效播放地址");
  return data || {};
}
function zkItemFromDetail(data) {
  var info = data && data.videoInfo;
  var item = zkItem(info);
  if (!item) throw zkErr("详情缺少必要字段");
  var desc = zkClean(info.info, 2000);
  if (desc) item.description = desc;
  return item;
}
function zkAttachStream(item, url, pType) {
  if (!item || !url) return item;
  item.videoUrl = url;
  item.customHeaders = zkStreamHeaders();
  if (pType) item.playerType = pType;
  item.episodeItems = [{ id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1,
    link: item.id, videoUrl: url, customHeaders: zkStreamHeaders() }];
  if (pType) item.episodeItems[0].playerType = pType;
  return item;
}

function zkBaseList() {
  if (!zkActiveBase) {
    var saved = zkReadJson(ZK_BASE_KEY);
    if (saved && typeof saved.base === "string" && ZK_BASES.indexOf(saved.base) >= 0 && Number(saved.exp) > Date.now()) {
      zkActiveBase = saved.base;
    }
  }
  var list = [];
  if (zkActiveBase) list.push(zkActiveBase);
  for (var i = 0; i < ZK_BASES.length; i++) {
    if (list.indexOf(ZK_BASES[i]) < 0) list.push(ZK_BASES[i]);
  }
  return list;
}
function zkSetActiveBase(base) {
  if (ZK_BASES.indexOf(base) < 0) return;
  zkActiveBase = base;
  zkStorageSet(ZK_BASE_KEY, { base: base, exp: Date.now() + ZK_BASE_TTL });
}
function zkDecodeEntities(text) {
  return String(text == null ? "" : text)
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}
function zkClean(value, max) {
  // 先解码 HTML 实体再剥标签，避免 &lt;p&gt; 原样漏到简介里。
  var text = zkDecodeEntities(value);
  text = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function zkHttpErrCode(err) {
  var match = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return match ? match[1] : "";
}
function zkId(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var id = String(value).trim();
  return /^[0-9]{1,18}$/.test(id) ? id : "";
}
function zkLink(id) { return ZK_LINK + id; }
function zkParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^zk%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf(ZK_LINK) === 0 ? zkId(text.slice(ZK_LINK.length)) : "";
}
function zkPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,6}$/.test(raw) ? raw : "1";
}
function zkForm(obj) {
  var parts = [], key;
  for (key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null) {
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(obj[key])));
    }
  }
  return parts.join("&");
}
function zkHeaders(extra) {
  var headers = { "User-Agent": ZK_UA, "Origin": ZK_ORIGIN, "Referer": ZK_ORIGIN + "/" };
  if (extra) for (var key in extra) if (Object.prototype.hasOwnProperty.call(extra, key)) headers[key] = extra[key];
  return headers;
}
function zkDevice() {
  return JSON.stringify({ did: ZK_DID, fingerprint: "rex", platform: "web", brand: "", model: "", system: "web", screen: "390x844" });
}
function zkParse(response) {
  var data = response && response.data !== undefined ? response.data : response;
  if (typeof data === "string") {
    try { data = JSON.parse(data.replace(/^\uFEFF/, "")); } catch (e) { throw zkErr("响应不是 JSON"); }
  }
  if (!data || typeof data !== "object") throw zkErr("响应格式不符");
  return data;
}
async function zkPost(path, body) {
  var bases = zkBaseList(), form = zkForm(body || {}), lastErr = null;
  var headers = zkHeaders({ "Content-Type": "application/x-www-form-urlencoded" });
  for (var i = 0; i < bases.length; i++) {
    var base = bases[i], url = base + path + "/appkey/" + ZK_KEY, response;
    try {
      if (typeof Widget.http.request === "function") {
        response = await Widget.http.request({ url: url, method: "POST", data: form, headers: headers, timeout: 20 });
      } else {
        response = await Widget.http.post(url, form, { headers: headers });
      }
    } catch (e) {
      var code = zkHttpErrCode(e);
      lastErr = zkErr(code ? "接口返回 HTTP " + code : "网络请求失败，请检查网络或代理");
      if (code && Number(code) >= 400 && Number(code) < 500) throw lastErr;
      continue;
    }
    var status = Number(response && response.statusCode);
    if (status >= 400) {
      lastErr = zkErr("接口返回 HTTP " + status);
      if (status < 500) throw lastErr;
      continue;
    }
    try {
      var parsed = zkParse(response);
      if (parsed.Code == null || !isFinite(Number(parsed.Code))) throw zkErr("响应格式不符");
      zkSetActiveBase(base);
      return parsed;
    } catch (parseError) { lastErr = parseError; }
  }
  throw lastErr || zkErr("网络请求失败，请检查网络或代理");
}
async function zkGet(suffix) {
  var bases = zkBaseList(), headers = zkHeaders(), lastErr = null;
  for (var i = 0; i < bases.length; i++) {
    var base = bases[i], url = base + suffix, response;
    try {
      if (typeof Widget.http.request === "function") {
        response = await Widget.http.request({ url: url, method: "GET", headers: headers, timeout: 20 });
      } else {
        response = await Widget.http.get(url, { headers: headers });
      }
    } catch (e) {
      var code = zkHttpErrCode(e);
      lastErr = zkErr(code ? "接口返回 HTTP " + code : "网络请求失败，请检查网络或代理");
      if (code && Number(code) >= 400 && Number(code) < 500) throw lastErr;
      continue;
    }
    var status = Number(response && response.statusCode);
    if (status >= 400) {
      lastErr = zkErr("接口返回 HTTP " + status);
      if (status < 500) throw lastErr;
      continue;
    }
    try {
      var parsed = zkParse(response);
      if (parsed.Code == null || !isFinite(Number(parsed.Code))) throw zkErr("响应格式不符");
      zkSetActiveBase(base);
      return parsed;
    } catch (parseError) { lastErr = parseError; }
  }
  throw lastErr || zkErr("网络请求失败，请检查网络或代理");
}
function zkIsAuthError(r) {
  if (!r || Number(r.Code) === 200) return false;
  return Number(r.Code) === 401 || /登录|token|过期|失效/i.test(String(r.Msg || ""));
}
function zkLoadAuthCache() {
  if (zkAuth && zkAuth.token && zkAuth.exp > Date.now()) return zkAuth;
  var saved = zkReadJson(ZK_AUTH_KEY);
  if (saved && saved.token && saved.uid && Number(saved.exp) > Date.now()) {
    zkAuth = { uid: saved.uid, token: String(saved.token), user: String(saved.user || ""), exp: Number(saved.exp) };
    return zkAuth;
  }
  return null;
}
function zkClearAuth() {
  zkAuth = null;
  zkStorageRemove(ZK_AUTH_KEY);
}
async function zkAuthToken(force) {
  if (!force) {
    var cached = zkLoadAuthCache();
    if (cached) return cached;
  } else {
    zkClearAuth();
  }
  if (zkAuthFlight) return await zkAuthFlight;
  zkAuthFlight = (async function () {
    var init = await zkPost("/appInit", {
      pid: 0, did: ZK_DID, sys: "web", device: zkDevice(), url: ZK_ORIGIN
    });
    if (Number(init.Code) !== 200 || !init.Data) throw zkErr(zkClean(init.Msg, 80) || "初始化失败");
    var uid = init.Data.user_id, username = init.Data.username, token = "";
    try {
      var login = await zkPost("/login", {
        account: username, pwd: ZK_PWD, did: ZK_DID, sys: "web", device: zkDevice()
      });
      if (Number(login.Code) === 200 && login.Data && login.Data.token) {
        token = String(login.Data.token);
        uid = login.Data.member_id || uid;
      }
    } catch (e) {}
    var auth = { uid: uid, token: token, user: username, exp: token ? (Date.now() + ZK_AUTH_TTL) : 0 };
    // 仅当登录拿到有效 token 时才写入缓存，避免瞬时抖动把空 token 锁死 20 分钟。
    if (token) {
      zkAuth = auth;
      zkStorageSet(ZK_AUTH_KEY, auth);
    } else {
      zkClearAuth();
    }
    return auth;
  })();
  try { return await zkAuthFlight; } finally { zkAuthFlight = null; }
}
function zkDuration(value) {
  if (typeof value === "number" && isFinite(value) && value > 0) return value === 5430 ? 0 : Math.floor(value);
  var text = String(value == null ? "" : value).trim();
  if (!text || text === "01:30:30") return 0; // 服务端占位假时长
  if (/^[0-9]{1,6}$/.test(text)) {
    var sec = Number(text);
    return sec === 5430 ? 0 : sec;
  }
  var parts = text.split(":"), total = 0, i;
  if (parts.length < 2 || parts.length > 3) return 0;
  for (i = 0; i < parts.length; i++) {
    if (!/^[0-9]{1,3}$/.test(parts[i])) return 0;
    total = total * 60 + Number(parts[i]);
  }
  return total;
}
function zkItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = zkId(raw.id), title = zkClean(raw.title || raw.info || raw.name, 240);
  if (!id || !title) return null;
  var item = { id: zkLink(id), type: "url", mediaType: "tv", title: title, link: zkLink(id) };
  var poster = raw.thumbnail || raw.cover || raw.images_url;
  if (typeof poster === "string" && /^https?:\/\//i.test(poster)) item.posterPath = poster;
  var desc = zkClean(raw.short_info || raw.info || raw.desc, 1000);
  if (desc && desc !== title) item.description = desc;
  var duration = zkDuration(raw.play_time);
  if (duration > 0) item.duration = duration;
  var gold = Number(raw.gold || 0);
  if (gold > 0) item.subtitle = "金币 " + gold;
  return item;
}
function zkItems(list) {
  var out = [], seen = {}, i;
  if (!Array.isArray(list)) return out;
  for (i = 0; i < list.length; i++) {
    var item = zkItem(list[i]);
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  return out;
}
async function zkList(path, body, pick) {
  var r = await zkPost(path, body || {});
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  var data = r.Data || {};
  return zkItems(data[pick || "list"] || []);
}
async function loadHot(params) {
  zkSavePrefs(params);
  return await zkList("/getHotVideos", { page: Number(zkPage(params)) }, "list");
}
async function loadNew(params) {
  zkSavePrefs(params);
  return await zkList("/getNewlyReleasedVideos", { page: Number(zkPage(params)) }, "list");
}
async function loadLiked(params) {
  zkSavePrefs(params);
  return await zkList("/get7DaysLikeVideos", { page: Number(zkPage(params)) }, "list");
}
async function zkPreviewCidGet() {
  if (zkPreviewCid) return zkPreviewCid;
  var saved = zkReadJson(ZK_CID_KEY);
  if (saved && saved.cid && Number(saved.exp) > Date.now()) {
    zkPreviewCid = saved.cid;
    return zkPreviewCid;
  }
  var r = await zkPost("/getClassData", { class_id: 77 });
  var sections = (r.Data && r.Data.videoList) || [];
  for (var i = 0; i < sections.length; i++) {
    if (sections[i] && sections[i].c_id) {
      zkPreviewCid = sections[i].c_id;
      zkStorageSet(ZK_CID_KEY, { cid: zkPreviewCid, exp: Date.now() + ZK_CID_TTL });
      return zkPreviewCid;
    }
  }
  zkPreviewCid = 7;
  zkStorageSet(ZK_CID_KEY, { cid: zkPreviewCid, exp: Date.now() + ZK_CID_TTL });
  return zkPreviewCid;
}
async function zkClassVideo(cid, page) {
  var suffix = "/getClassVideoData/appkey/" + ZK_KEY + "/cid/" + encodeURIComponent(String(cid)) +
    "/type/1/page/" + encodeURIComponent(String(page));
  var r = await zkGet(suffix);
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  return zkItems((r.Data && r.Data.list) || []);
}
async function loadPreview(params) {
  zkSavePrefs(params);
  var cid = await zkPreviewCidGet();
  return await zkClassVideo(cid, zkPage(params));
}
async function loadCategory(params) {
  zkSavePrefs(params);
  var classId = String((params && params.classId) || "77");
  if (classId === "77") return await loadPreview(params);
  // getClassData(74) 不支持分页，切到真实分页的 /getNewlyReleasedVideos 避免翻页无限重复。
  if (classId === "74") return await loadNew(params);
  if (/^cid:[1-9][0-9]{0,5}$/.test(classId)) return await zkClassVideo(classId.slice(4), zkPage(params));
  var r = await zkPost("/getClassData", { class_id: Number(classId) });
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  var sections = (r.Data && r.Data.videoList) || [], out = [];
  for (var i = 0; i < sections.length; i++) {
    var list = (sections[i] && sections[i].c_list) || [];
    for (var j = 0; j < list.length; j++) out.push(list[j]);
  }
  return zkItems(out);
}
async function search(params) {
  params = params || {};
  zkSavePrefs(params);
  var keyword = zkClean(params.keyword, 80);
  if (!keyword) return [];
  var auth = await zkAuthToken();
  var r = await zkPost("/searchVideo", {
    uid: auth.uid, did: ZK_DID, key: keyword, page: Number(zkPage(params)),
    limit: 20, count: 20, pageSize: 20
  });
  if (zkIsAuthError(r)) {
    auth = await zkAuthToken(true);
    r = await zkPost("/searchVideo", {
      uid: auth.uid, did: ZK_DID, key: keyword, page: Number(zkPage(params)),
      limit: 20, count: 20, pageSize: 20
    });
  }
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  return zkItems((r.Data && r.Data.video) || []);
}
async function zkDetail(id) {
  var auth = await zkAuthToken();
  var r = await zkPost("/detail", { videoId: Number(id), userId: auth.uid, did: ZK_DID, sys: "web" });
  if (zkIsAuthError(r)) {
    auth = await zkAuthToken(true);
    r = await zkPost("/detail", { videoId: Number(id), userId: auth.uid, did: ZK_DID, sys: "web" });
  }
  if (Number(r.Code) !== 200 || !r.Data || !r.Data.videoInfo) throw zkErr(zkClean(r.Msg, 80) || "详情为空");
  return { data: r.Data, info: r.Data.videoInfo, auth: auth };
}
function zkLocked(data, info) {
  var price = Number(data.price || 0), gold = Number(info.gold || 0);
  var bought = Number(data.alreadyBuy || 0);
  return (price > 0 || gold > 0) && !bought;
}
function zkStream(id, uid, token, line) {
  var base = zkActiveBase || ZK_BASES[0];
  return base + "/getVideoStream/appkey/" + ZK_KEY + "/stream/index.m3u8" +
    "?video_id=" + encodeURIComponent(String(id)) + "&uid=" + encodeURIComponent(String(uid)) +
    "&token=" + encodeURIComponent(String(token || "")) + "&_t=" + Date.now() +
    "&line_index=" + encodeURIComponent(String(line || 0));
}
function zkStreamHeaders() { return { "User-Agent": ZK_UA, "Referer": ZK_ORIGIN + "/" }; }
async function loadDetail(link, params) {
  params = params && typeof params === "object" ? params : {};
  zkSavePrefs(params);
  var id = zkParseLink(link);
  if (!id) throw zkErr("无法识别的详情链接");
  var mode = zkAccountMode(params), bridged = null, detail;
  if (mode !== "guest" && !(mode === "auto" && zkBridgeCooling())) {
    try { bridged = await zkBridgeDetail(id, "detail"); }
    catch (e) { if (mode === "pool") throw e; zkBridgeFailed(e); }
  }
  if (bridged) {
    var poolItem = zkItemFromDetail(bridged.detail);
    if (zkLocked(bridged.detail, bridged.detail.videoInfo) || bridged.locked) {
      var poolPrice = Number(bridged.detail.price || bridged.detail.videoInfo.gold || 0);
      poolItem.description = (poolItem.description ? poolItem.description + "\n" : "") + "需在号池账号中解锁（金币 " + poolPrice + "）";
      return poolItem;
    }
    return zkAttachStream(poolItem, bridged.streamUrl, zkPlayerType(params));
  }
  detail = await zkDetail(id);
  var guestItem = zkItemFromDetail(detail.data);
  if (!zkLocked(detail.data, detail.info) && detail.auth.token) {
    return zkAttachStream(guestItem, zkStream(id, detail.auth.uid, detail.auth.token, 0), zkPlayerType(params));
  }
  if (zkLocked(detail.data, detail.info)) {
    var guestPrice = Number(detail.data.price || detail.info.gold || 0);
    guestItem.description = (guestItem.description ? guestItem.description + "\n" : "") + "需在官网解锁（金币 " + guestPrice + "）";
  }
  return guestItem;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  zkSavePrefs(params);
  var id = zkParseLink(params.link) || zkParseLink(params.id);
  if (!id) return [];
  var mode = zkAccountMode(params), pType = zkPlayerType(params);
  if (mode !== "guest" && !(mode === "auto" && zkBridgeCooling())) {
    try {
      var bridged = await zkBridgeDetail(id, "play");
      if (bridged.locked || !bridged.streamUrl) throw zkErr("该号池账号无可播放授权，服务器状态保持原样");
      var qxEntry = { name: "号池播放", url: bridged.streamUrl, customHeaders: zkStreamHeaders() };
      if (pType) qxEntry.playerType = pType;
      return [qxEntry];
    } catch (e) { if (mode === "pool") throw e; zkBridgeFailed(e); }
  }
  var detail = await zkDetail(id);
  if (zkLocked(detail.data, detail.info)) {
    var price = Number(detail.data.price || detail.info.gold || 0);
    throw zkErr("请先在官网解锁该视频（金币 " + price + "）");
  }
  if (!detail.auth.token) throw zkErr("登录失败，暂时无法获取播放地址");
  var entry = { name: "游客线路", url: zkStream(id, detail.auth.uid, detail.auth.token, 0), customHeaders: zkStreamHeaders() };
  if (pType) entry.playerType = pType;
  return [entry];
}
async function loadBridgeStatus() {
  var data = await zkBridgeGet("/health", {});
  if (!data || data.bridge !== "zukong-rex-qx" || data.version !== ZKQX_VERSION) {
    throw zkErr("QX 桥接版本不匹配，请更新成套脚本");
  }
  return [{ id: "zk:bridge", type: "url", mediaType: "tv", link: "zk:bridge",
    title: "足控社 QX 桥接正常 · " + data.version,
    subtitle: "可用 UID " + String(data.activeCandidates || 0),
    description: "号池保存在 QX 本地。详情与播放授权由站点原样判定。" }];
}
