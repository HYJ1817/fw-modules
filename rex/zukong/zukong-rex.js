/* 足控社 · Rex 0.1.0
 * 直连站点 appapi；游客账号自动初始化并登录，不读取、不上传你的账号凭据。
 * 列表、搜索、详情与播放线路；金币/VIP 内容需在官网解锁后播放。
 */
var WidgetMetadata = {
  id: "hyj1817.zukong.rex",
  title: "足控社",
  version: "0.1.0",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "热门、最新、7 日好评、试看、分类、搜索、详情与播放线路。直连 appapi，游客会话独立。",
  site: "https://ios.zks03.cc",
  detailCacheDuration: 0,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] }
  ],
  modules: [
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "new", title: "最新", functionName: "loadNew", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "liked", title: "7 日好评", functionName: "loadLiked", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "preview", title: "试看", functionName: "loadPreview", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 0,
      params: [
        { name: "classId", title: "分类", type: "enumeration", value: "77", enumOptions: [
          { title: "试看", value: "77" }, { title: "最新", value: "74" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词", type: "input" },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "足控社搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var ZK_BASE = "https://apiv2.bananami.xyz/appapi";
var ZK_KEY = "gjiiNwRzp3yFiBDRmyz0NK7oz1Lz8jnd";
var ZK_PWD = "123456";
var ZK_DID = "H5zukongrex0001";
var ZK_ORIGIN = "https://ios.zks03.cc";
var ZK_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
var ZK_LINK = "zk:";
var zkAuth = null;
var zkPreviewCid = null;

function zkErr(message) { return new Error("足控社：" + message); }
function zkClean(value, max) {
  var text = String(value == null ? "" : value).replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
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
  var url = ZK_BASE + path + "/appkey/" + ZK_KEY;
  var response;
  try {
    response = await Widget.http.post(url, zkForm(body || {}), {
      headers: zkHeaders({ "Content-Type": "application/x-www-form-urlencoded" }), timeout: 20000
    });
  } catch (e) {
    throw zkErr("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && response.statusCode);
  if (status >= 500) throw zkErr("接口返回 HTTP " + status);
  return zkParse(response);
}
async function zkGet(url) {
  var response;
  try {
    response = await Widget.http.get(url, { headers: zkHeaders(), timeout: 20000 });
  } catch (e) {
    throw zkErr("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && response.statusCode);
  if (status >= 500) throw zkErr("接口返回 HTTP " + status);
  return zkParse(response);
}
async function zkAuthToken(force) {
  if (!force && zkAuth && zkAuth.exp > Date.now()) return zkAuth;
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
      token = login.Data.token;
      uid = login.Data.member_id || uid;
    }
  } catch (e) {}
  zkAuth = { uid: uid, token: token, user: username, exp: Date.now() + 20 * 60 * 1000 };
  return zkAuth;
}
function zkDuration(value) {
  if (typeof value === "number" && isFinite(value) && value > 0) return value;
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
  return await zkList("/getHotVideos", { page: Number(zkPage(params)), appkey: ZK_KEY }, "list");
}
async function loadNew(params) {
  return await zkList("/getNewlyReleasedVideos", { page: Number(zkPage(params)) }, "list");
}
async function loadLiked(params) {
  return await zkList("/get7DaysLikeVideos", { page: Number(zkPage(params)) }, "list");
}
async function zkPreviewCidGet() {
  if (zkPreviewCid) return zkPreviewCid;
  var r = await zkPost("/getClassData", { class_id: 77 });
  var sections = (r.Data && r.Data.videoList) || [];
  for (var i = 0; i < sections.length; i++) {
    if (sections[i] && sections[i].c_id) { zkPreviewCid = sections[i].c_id; return zkPreviewCid; }
  }
  zkPreviewCid = 7;
  return zkPreviewCid;
}
async function zkClassVideo(cid, page) {
  var url = ZK_BASE + "/getClassVideoData/appkey/" + ZK_KEY + "/cid/" + encodeURIComponent(String(cid)) +
    "/type/1/page/" + encodeURIComponent(String(page));
  var r = await zkGet(url);
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  return zkItems((r.Data && r.Data.list) || []);
}
async function loadPreview(params) {
  var cid = await zkPreviewCidGet();
  return await zkClassVideo(cid, zkPage(params));
}
async function loadCategory(params) {
  var classId = String((params && params.classId) || "77");
  var page = zkPage(params);
  if (classId === "77") return await loadPreview(params);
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
  var keyword = zkClean(params.keyword, 80);
  if (!keyword) return [];
  var auth = await zkAuthToken();
  var r = await zkPost("/searchVideo", {
    uid: auth.uid, did: ZK_DID, key: keyword, page: Number(zkPage(params)),
    limit: 20, count: 20, pageSize: 20
  });
  if (Number(r.Code) !== 200) throw zkErr(zkClean(r.Msg, 80) || ("接口错误 " + r.Code));
  return zkItems((r.Data && r.Data.video) || []);
}
async function zkDetail(id) {
  var auth = await zkAuthToken();
  var r = await zkPost("/detail", { videoId: Number(id), userId: auth.uid, did: ZK_DID, sys: "web" });
  if (Number(r.Code) !== 200 || !r.Data || !r.Data.videoInfo) throw zkErr(zkClean(r.Msg, 80) || "详情为空");
  return { data: r.Data, info: r.Data.videoInfo, auth: auth };
}
function zkLocked(data, info) {
  var price = Number(data.price || 0), gold = Number(info.gold || 0);
  var bought = Number(data.alreadyBuy || 0);
  return (price > 0 || gold > 0) && !bought;
}
function zkStream(id, uid, token, line) {
  return ZK_BASE + "/getVideoStream/appkey/" + ZK_KEY + "/stream/index.m3u8" +
    "?video_id=" + encodeURIComponent(String(id)) + "&uid=" + encodeURIComponent(String(uid)) +
    "&token=" + encodeURIComponent(String(token || "")) + "&_t=" + Date.now() +
    "&line_index=" + encodeURIComponent(String(line || 0));
}
function zkStreamHeaders() { return { "User-Agent": ZK_UA, "Referer": ZK_ORIGIN + "/" }; }
async function loadDetail(link) {
  var id = zkParseLink(link);
  if (!id) throw zkErr("无法识别的详情链接");
  var detail = await zkDetail(id);
  var item = zkItem(detail.info);
  if (!item) throw zkErr("详情缺少必要字段");
  var desc = zkClean(detail.info.info, 2000);
  if (desc) item.description = desc;
  var price = Number(detail.data.price || 0);
  if (zkLocked(detail.data, detail.info)) {
    item.description = (item.description ? item.description + "\n" : "") + "需在官网解锁（金币 " + price + "）";
  } else if (detail.auth.token) {
    var url = zkStream(id, detail.auth.uid, detail.auth.token, 0);
    item.videoUrl = url;
    item.customHeaders = zkStreamHeaders();
    item.episodeItems = [{
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: url, customHeaders: zkStreamHeaders()
    }];
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  var id = zkParseLink(params.link) || zkId(params.id);
  if (!id) throw zkErr("没有有效的资源链接");
  var detail = await zkDetail(id);
  if (zkLocked(detail.data, detail.info)) {
    var price = Number(detail.data.price || detail.info.gold || 0);
    throw zkErr("请先在官网解锁该视频（金币 " + price + "）");
  }
  if (!detail.auth.token) throw zkErr("登录失败，暂时无法获取播放地址");
  var out = [];
  for (var line = 0; line < 1; line++) {
    out.push({
      name: "线路一",
      url: zkStream(id, detail.auth.uid, detail.auth.token, line),
      customHeaders: zkStreamHeaders()
    });
  }
  return out;
}
