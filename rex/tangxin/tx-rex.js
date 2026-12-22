/* 糖心 Vlog · Rex 1.0.4
 * 配套 Quantumult X 本地桥；不在模块里存储游客凭据或签名播放地址。
 * 模块 ID 与 txqx: 条目身份保持兼容。 */
var WidgetMetadata = {
  id: "hyj1817.tx.qx.home",
  title: "糖心 Vlog",
  version: "1.0.4",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "视频分类、创作者搜索和多线路播放。需配套 Quantumult X 桥接脚本。",
  site: "https://txscript.pages.dev/tx-rex/v1",
  detailCacheDuration: 0,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled",
      enumOptions: [{ title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }] },
    { name: "showCovers", title: "显示封面", type: "enumeration", value: "enabled",
      enumOptions: [{ title: "显示", value: "enabled" }, { title: "关闭（省流量）", value: "disabled" }] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto",
      enumOptions: [{ title: "自动", value: "auto" }, { title: "系统播放器", value: "system" }, { title: "软件解码", value: "app" }] }
  ],
  modules: [
    { id: "featured", title: "精选", functionName: "loadFeatured", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 0,
      params: [
        { name: "nav", title: "分类", type: "enumeration", value: "1", enumOptions: [
          { title: "精选", value: "1" }, { title: "最新", value: "2" }, { title: "原创", value: "4" },
          { title: "网黄", value: "7" }, { title: "福利姬", value: "8" }, { title: "典藏", value: "20" },
          { title: "AV", value: "9" }, { title: "国产", value: "21" },
          { title: "Vlog", value: "vlog-18" }, { title: "糖心原创专题", value: "block-1" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "创作者搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [{ name: "keyword", title: "创作者昵称", type: "input" }, { name: "page", title: "创作者页码", type: "page", value: "1" }] },
    { id: "bridgeStatus", title: "连接诊断", functionName: "loadBridgeStatus", type: "video", cacheDuration: 0, params: [] },
    { id: "loadResource", title: "糖心 QX 播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "糖心 Vlog 创作者搜索", functionName: "search",
    params: [{ name: "keyword", title: "创作者昵称", type: "input" }, { name: "page", title: "页码", type: "page", value: "1" }] }
};

var TXQX_BASE = "https://txscript.pages.dev/tx-rex/v1";
var TXQX_SETUP = "请开启 Quantumult X（QX）及配套重写，启用 txscript.pages.dev 的 MITM，并确认 MITM 证书已安装且信任。此入口不是公开后端；请从 Rex App 重试。";
var TXQX_NAV = { "精选": "1", "最新": "2", "原创": "4", "网黄": "7", "福利姬": "8", "典藏": "20", "AV": "9", "国产": "21", "Vlog": "vlog-18", "糖心原创专题": "block-1" };

function txClean(value, max) {
  var text = String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function txId(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var id = String(value).trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : "";
}
function txLink(id) { return "txqx:" + id; }
function txParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^txqx%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf("txqx:") === 0 ? txId(text.slice(5)) : "";
}
function txPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  if (!/^[1-9][0-9]{0,8}$/.test(raw)) return "1";
  return raw;
}
function txNav(params) {
  var raw = txClean(params && (params.nav || params.category), 40) || "1";
  if (Object.prototype.hasOwnProperty.call(TXQX_NAV, raw)) return TXQX_NAV[raw];
  for (var key in TXQX_NAV) if (TXQX_NAV[key] === raw) return raw;
  throw new Error("未知分类，请重新选择模块内的分类。");
}
function txError(message) { return new Error("糖心 QX：" + message); }
function txSetup(reason) { return txError(reason + "。" + TXQX_SETUP); }
function txQuery(path, query) {
  var pairs = [];
  for (var key in query) {
    if (Object.prototype.hasOwnProperty.call(query, key)) pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(query[key])));
  }
  return TXQX_BASE + path + (pairs.length ? "?" + pairs.join("&") : "");
}

/* Rex 自动解析 JSON；也接受 JSON 字符串。不猜测二进制或 base64 响应。 */
async function txGet(path, query) {
  var response;
  try {
    response = await Widget.http.get(txQuery(path, query || {}), {
      headers: { Accept: "application/json", "Cache-Control": "no-cache, no-store", Pragma: "no-cache" }
    });
  } catch (error) {
    // 不回显宿主原始异常，避免上游响应/凭据进入 UI。
    var match = /\bHTTP\s+(\d{3})\b/i.exec(String(error && error.message || ""));
    throw txSetup(match ? "桥接请求失败（HTTP " + match[1] + "）" : "桥接网络请求失败");
  }
  var status = Number(response && response.statusCode);
  // 真正的 Rex 会先抛非 2xx；显式检查兼容 mock/其他宿主，不能错读 status。
  if (status >= 100 && (status < 200 || status >= 300)) throw txSetup("桥接返回 HTTP " + status);
  var body = response && response.data;
  if (typeof body === "string") {
    try { body = JSON.parse(body.replace(/^\uFEFF/, "")); }
    catch (error) { throw txSetup("未收到桥接 JSON（可能是原站 404 HTML）"); }
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.ok !== "boolean") {
    throw txSetup("桥接响应格式不符");
  }
  if (!body.ok) throw txError(txClean(body.error, 240) || "桥接暂不可用，请稍后重试。");
  return body;
}

function txDuration(value) {
  if (typeof value === "number") return isFinite(value) && value > 0 ? value : 0;
  var text = String(value == null ? "" : value).trim();
  if (!text) return 0;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    var num = Number(text);
    return isFinite(num) && num > 0 ? num : 0;
  }
  var parts = text.split(":"), total = 0;
  if (parts.length < 2 || parts.length > 3) return 0;
  for (var i = 0; i < parts.length; i++) {
    if (!/^[0-9]{1,3}$/.test(parts[i])) return 0;
    total = total * 60 + Number(parts[i]);
  }
  return total;
}
function txPlayerType(params) {
  var value = String((params && params.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function txItem(raw, params) {
  if (!raw || typeof raw !== "object") return null;
  var id = txId(raw.id);
  var title = txClean(raw.title, 240);
  if (!id || !title) return null;
  var item = { id: txLink(id), type: "url", mediaType: "tv", title: title, link: txLink(id) };
  var description = txClean(raw.description, 3000);
  if (description) item.description = description;
  if (typeof raw.creator === "string" && txClean(raw.creator, 100)) item.subtitle = "创作者：" + txClean(raw.creator, 100);
  var duration = txDuration(raw.duration);
  if (duration > 0) item.duration = duration;
  // 只让 Rex 加载本机 QX 生成的封面 URL，不接收任意上游图片地址。
  if ((!params || params.showCovers !== "disabled") && typeof raw.cover === "string" && raw.cover.length <= 4096 && raw.cover.indexOf(TXQX_BASE + "/cover?") === 0 && !/[\s\\#]/.test(raw.cover)) item.posterPath = raw.cover;
  return item;
}
function txItems(data, params) {
  if (!Array.isArray(data)) throw txError("列表响应格式不符，请更新配套 QX 脚本。");
  var result = [], seen = {};
  for (var i = 0; i < data.length; i++) {
    var item = txItem(data[i], params);
    if (item && !Object.prototype.hasOwnProperty.call(seen, item.id)) { seen[item.id] = true; result.push(item); }
  }
  if (data.length && !result.length) throw txError("列表没有有效条目，请检查桥接字段。");
  return result;
}
async function txList(nav, params) {
  var query = { nav: nav, page: txPage(params) };
  if (params && params.showCovers === "disabled") query.covers = "0";
  var body = await txGet("/list", query);
  return txItems(body.data, params);
}
async function loadFeatured(params) { return await txList("1", params); }
async function loadLatest(params) { return await txList("2", params); }
async function loadCategory(params) { return await txList(txNav(params), params); }
async function search(params) {
  params = params || {};
  var keyword = txClean(params.keyword);
  if (!keyword) return [];
  if (keyword.length > 80) throw txError("关键词最多 80 个字符，请缩短后再试。");
  var query = { q: keyword, page: txPage(params) };
  if (params.showCovers === "disabled") query.covers = "0";
  var body = await txGet("/search", query);
  if (!body.searchMeta || body.searchMeta.kind !== "creator") {
    throw txError("请更新 QX 桥接脚本到 1.0.2 或更新版本，再使用创作者搜索。");
  }
  return txItems(body.data, params);
}

async function txDetail(id, withCover) {
  var query = { id: id };
  if (withCover === false) query.covers = "0";
  var body = await txGet("/detail", query);
  var raw = body.data;
  if (!raw || txId(raw.id) !== id || !txClean(raw.title, 240) || !Array.isArray(raw.streams)) {
    throw txError("详情响应格式不符，请刷新或更新配套 QX 脚本。");
  }
  return raw;
}
async function loadDetail(link, params) {
  params = params && typeof params === "object" && !Array.isArray(params) ? params : {};
  if (link === "txqx:notice") return [];
  var id = txParseLink(link);
  if (!id) throw txError("无法识别的详情链接，请重新从模块列表打开。");
  var raw = await txDetail(id, params.showCovers !== "disabled"); // 每次请求；无全局状态/存储缓存。
  var item = txItem(raw, params);
  var pType = txPlayerType(params);
  if (pType) item.playerType = pType;
  item.episodeItems = [];
  // 按官方详情示例给正片提供真实 HTTP(S) videoUrl；txqx 只做稳定身份，不能当媒体 URL。
  for (var i = 0; i < raw.streams.length; i++) {
    var stream = raw.streams[i];
    if (!stream || !txHttpUrl(stream.url)) continue;
    item.videoUrl = stream.url;
    item.customHeaders = txHeaders(stream.headers);
    var episode = {
      id: txLink(id), type: "url", mediaType: "tv", title: "正片", episode: 1, link: txLink(id),
      videoUrl: stream.url, customHeaders: txHeaders(stream.headers)
    };
    if (pType) episode.playerType = pType;
    item.episodeItems.push(episode);
    break;
  }
  // URL 只在本次返回中使用，不持久化；loadResource 仍重新请求 /detail 并提供全部线路。
  return item;
}
function txHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\/[^\s/?#@]+(?:[/?#][^\s]*)?$/i.test(value) && !/[\u0000-\u001f\u007f]/.test(value);
}
function txHeaders(raw) {
  var result = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
  for (var key in raw) {
    if (!Object.prototype.hasOwnProperty.call(raw, key) || !/^[A-Za-z0-9-]+$/.test(key)) continue;
    if (typeof raw[key] !== "string" || /[\r\n\u0000]/.test(raw[key])) continue;
    result[key] = raw[key];
  }
  return result;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  // 按官方上下文读取 link / id；不接受任意 URL，也不把其他模块的数字 ID 当作本模块条目。
  var id = txParseLink(params.link) || txParseLink(params.id);
  if (!id) throw txError("没有有效的 txqx 资源链接，请从本模块重新打开详情。");
  // 线路入口不显示封面，也不缓存签名地址。
  var raw = await txDetail(id, false);
  var pType = txPlayerType(params);
  var resources = [];
  for (var i = 0; i < raw.streams.length; i++) {
    var stream = raw.streams[i];
    if (!stream || !txHttpUrl(stream.url)) continue;
    var entry = {
      name: txClean(stream.name, 100) || "线路 " + (i + 1),
      url: stream.url,
      customHeaders: txHeaders(stream.headers)
    };
    if (pType) entry.playerType = pType;
    resources.push(entry);
  }
  if (!resources.length) throw txError("当前内容暂无可播放线路，可能已下架或桥接暂不支持，请刷新后重试。");
  return resources;
}
async function loadBridgeStatus() {
  var health = await txGet("/health");
  if (health.bridge !== "tx-rex-qx" || health.version !== WidgetMetadata.version) {
    throw txError("桥接标识或协议版本不符，请更新成套脚本。");
  }
  var nav = await txGet("/nav");
  if (!Array.isArray(nav.data)) throw txError("分类响应格式不符，请更新配套 QX 脚本。");
  var names = [];
  for (var i = 0; i < nav.data.length; i++) {
    var row = nav.data[i];
    if (row && txId(row.id) && txClean(row.name, 40)) names.push(txClean(row.name, 40) + "=" + txId(row.id));
  }
  return [{
    id: "txqx:notice", type: "url", mediaType: "tv", link: "txqx:notice",
    title: "QX 桥接响应正常 · " + health.version,
    subtitle: "只验证 JSON 连通，不代表播放或真机验收通过",
    description: "桥接分类：" + (names.join(" / ") || "空") + (health.covers ? "。封面由 QX 按需加载。" : "。当前为旧桥接，更新后可用封面与新增分类。") + " 此卡仅为诊断，不含影片。"
  }];
}
