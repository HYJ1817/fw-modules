/* MemoJav · Rex 0.1.1
 * 站点 memojav.org：列表与详情是服务端渲染的公开 HTML；正片地址由 /hls/get_video_info.php 换取。
 * 签名照站点 /static/main.js 的 video_sig()：btoa(毫秒时间戳) 末 12 位起取 10 位为 sig，
 * sts = 1 + Σ sig[i].charCodeAt(0) * i * 1743；sig 带时间戳，每次请求都要重算。
 * 站点只有一条正片线路（HLS 或 MP4）；返回 encoding / deleted 时原样报错，不拿试看顶替。
 * 列表：a.video-item（/video/<编号>），分页 <栏目>/page-<N>，每页 10 张。
 * 封面：DMM 的 pl.jpg（800x541 横版，左半剧照右半竖封），默认经 i0.wp.com 裁右半并缩到卡片宽。
 */
var WidgetMetadata = {
  id: "hyj1817.memojav.rex",
  title: "MemoJav",
  version: "0.1.1",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "首页热门、最新、最佳、精选分类、番号搜索、详情与正片播放。直连站点公开页面，无需登录。",
  site: "https://memojav.org/",
  detailCacheDuration: 300,
  globalParams: [
    { name: "probeDuration", title: "播放前补充时长", type: "enumeration", value: "off", description: "默认直接返回线路；开启时额外请求媒体清单，可能增加等待", enumOptions: [
      { title: "关闭", value: "off" }, { title: "开启", value: "on" }
    ] },
    { name: "coverStyle", title: "封面样式", type: "enumeration", value: "proxy", enumOptions: [
      { title: "竖版裁剪（推荐）", value: "proxy" },
      { title: "原图直连", value: "direct" }
    ] },
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto", enumOptions: [
      { title: "自动", value: "auto" }, { title: "系统播放器", value: "system" }, { title: "软件解码", value: "app" }
    ] }
  ],
  modules: [
    { id: "home", title: "首页热门", functionName: "loadHome", type: "video", cacheDuration: 300, params: [] },
    { id: "latest", title: "最新视频", functionName: "loadLatest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "best", title: "最佳视频", functionName: "loadBest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 300,
      params: [
        { name: "category", title: "分类", type: "enumeration", value: "amateur", enumOptions: [
          { title: "素人", value: "amateur" },
          { title: "巨乳", value: "big-tits" },
          { title: "爆乳", value: "huge-tits" },
          { title: "美女", value: "beautiful-girl" },
          { title: "苗条", value: "slender" },
          { title: "娇小", value: "petite" },
          { title: "人妻", value: "married-woman" },
          { title: "主妇", value: "housewife" },
          { title: "年轻妻", value: "young-wife" },
          { title: "出轨妻", value: "cheating-wife" },
          { title: "不伦", value: "adultery" },
          { title: "OL", value: "office-lady" },
          { title: "女教师", value: "female-teacher" },
          { title: "护士", value: "nurse" },
          { title: "空姐", value: "stewardess" },
          { title: "秘书", value: "secretary" },
          { title: "前台", value: "receptionist" },
          { title: "女学生", value: "schoolgirl" },
          { title: "女大学生", value: "college-girl" },
          { title: "校服", value: "school-uniform" },
          { title: "水手服", value: "sailor-uniform" },
          { title: "角色扮演", value: "cosplay" },
          { title: "女仆", value: "maid" },
          { title: "内衣", value: "lingerie" },
          { title: "丝袜", value: "pantyhose" },
          { title: "泳装", value: "swimsuits" },
          { title: "中出", value: "creampie" },
          { title: "颜射", value: "facial" },
          { title: "口交", value: "blowjob" },
          { title: "手交", value: "handjob" },
          { title: "乳交", value: "titty-fuck" },
          { title: "自慰", value: "masturbation" },
          { title: "潮吹", value: "squirting" },
          { title: "调教", value: "bdsm" },
          { title: "捆绑", value: "bondage" },
          { title: "女同", value: "lesbian" },
          { title: "3P/4P", value: "threesome--foursome" },
          { title: "主观视角", value: "pov" },
          { title: "按摩", value: "massage" },
          { title: "温泉", value: "hot-spring" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [{ name: "keyword", title: "番号", type: "input" }] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "MemoJav 番号搜索", functionName: "search",
    params: [{ name: "keyword", title: "番号", type: "input" }] }
};

var MJ_HOST = "https://memojav.org";
var MJ_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var MJ_LINK = "mj:";
var MJ_HOME_LIMIT = 15;
var MJ_TITLE_MAX = 120;
var MJ_COVER_W = 360;
var MJ_DETAIL_COVER_W = 600;
var MJ_COVER_QUALITY = 82;
// pl.jpg 是 800x541 横版：左半剧照拼贴、右半竖版封面；裁右半才和卡片竖框对得上。
var MJ_COVER_CROP = "crop=400px,0,400px,538px&";
var MJ_STREAM_TTL = 5 * 60 * 1000;
var MJ_PREFS_KEY = "hyj1817.memojav.prefs";
var mjStreamCache = {};

function mjErr(message) { return new Error("MemoJav：" + message); }
function mjStorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function mjStorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function mjReadJson(key) {
  var saved = mjStorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : null;
}
function mjSavePrefs(params) {
  if (!params || typeof params !== "object") return;
  var saved = mjReadJson(MJ_PREFS_KEY) || {};
  var changed = false;
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0 && saved.playerType !== params.playerType) {
    saved.playerType = params.playerType;
    changed = true;
  }
  if (typeof params.coverStyle === "string" && ["proxy", "direct"].indexOf(params.coverStyle) >= 0 && saved.coverStyle !== params.coverStyle) {
    saved.coverStyle = params.coverStyle;
    changed = true;
  }
  if (changed) mjStorageSet(MJ_PREFS_KEY, saved);
}
function mjPlayerType(params) {
  var saved = mjReadJson(MJ_PREFS_KEY);
  var value = String((params && params.playerType) || (saved && saved.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function mjChr(code) {
  if (!isFinite(code) || code < 1 || code > 0x10ffff) return "";
  if (code <= 0xffff) return String.fromCharCode(code);
  code -= 0x10000;
  return String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff));
}
function mjEntity(value) {
  return String(value == null ? "" : value)
    .replace(/&#x([0-9a-f]+);/gi, function (m, hex) { return mjChr(parseInt(hex, 16)); })
    .replace(/&#([0-9]+);/g, function (m, dec) { return mjChr(parseInt(dec, 10)); })
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&hellip;/gi, "…")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&middot;/gi, "·")
    .replace(/&amp;/gi, "&");
}
function mjClean(value, max) {
  var text = mjEntity(String(value == null ? "" : value).replace(/<[^>]*>/g, " "));
  text = text.replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function mjValue(value) {
  var text = mjClean(value, 600);
  if (!text) return "";
  // 站点把空字段写成 "----" / "-"，别让它们出现在简介里
  return /^[-—–_.\s]*$/.test(text) || /^(n\/a|na|none|unknown)$/i.test(text) ? "" : text;
}
function mjReason(reason) {
  var text = mjClean(reason, 120);
  // 站点对已下架/未知编号统一回一句英文，换成可读提示
  if (!text || /an error occurred|try again later/i.test(text)) return "源站暂时没有返回片源，请稍后重试";
  return text;
}
function mjFirst(html, re) {
  var m = re.exec(String(html == null ? "" : html));
  return m ? m[1] : "";
}
function mjAttr(tag, name) {
  var re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
  var m = re.exec(String(tag == null ? "" : tag));
  if (!m) return "";
  return m[1] != null ? m[1] : m[2];
}
function mjMeta(html, property) {
  var re = /<meta\b[^>]*>/gi, m;
  var want = String(property || "").toLowerCase();
  while ((m = re.exec(String(html == null ? "" : html)))) {
    var key = (mjAttr(m[0], "property") || mjAttr(m[0], "name")).toLowerCase();
    if (key === want) return mjAttr(m[0], "content");
  }
  return "";
}
function mjEsc(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function mjHttpErrCode(err) {
  var match = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return match ? match[1] : "";
}
async function mjHttpGet(url, accept, timeout) {
  var headers = {
    "User-Agent": MJ_UA,
    "Accept": accept || "text/html,application/xhtml+xml,*/*;q=0.8",
    "Referer": MJ_HOST + "/"
  };
  var response;
  try {
    if (typeof Widget.http.request === "function") {
      response = await Widget.http.request({ url: url, method: "GET", headers: headers, timeout: timeout || 20 });
    } else {
      response = await Widget.http.get(url, { headers: headers });
    }
  } catch (e) {
    var code = mjHttpErrCode(e);
    if (code) return { status: Number(code), text: "" };
    throw mjErr("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && (response.statusCode != null ? response.statusCode : (response.status != null ? response.status : 0)));
  var data = response && response.data !== undefined ? response.data : response;
  if (typeof data !== "string") {
    try { data = JSON.stringify(data); } catch (e2) { data = String(data); }
  }
  return { status: status || 0, text: data || "" };
}
async function mjFetchPage(path, allow404) {
  var url = /^https?:\/\//i.test(path) ? path : MJ_HOST + (String(path).charAt(0) === "/" ? path : "/" + path);
  var res = await mjHttpGet(url);
  if (res.status === 404 && allow404) return "";
  if (res.status === 429) throw mjErr("请求过于频繁，请稍后重试");
  if (res.status === 401 || res.status === 403) throw mjErr("站点拒绝访问，可能启用了人机验证");
  if (res.status === 404) throw mjErr("内容不存在或已下架");
  if (res.status < 200 || res.status >= 300) throw mjErr("站点请求失败（HTTP " + res.status + "）");
  if (/Just a moment|Attention Required|cf-chl/i.test(res.text)) throw mjErr("站点要求浏览器验证，请稍后再试");
  if (!res.text.trim()) throw mjErr("站点返回空页面");
  return res.text;
}
function mjLink(code) { return MJ_LINK + code; }
function mjCode(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var code = String(value).trim().toUpperCase();
  return /^[A-Z0-9]{2,}(?:-[A-Z0-9]+)*$/.test(code) && code.length <= 40 ? code : "";
}
function mjParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^mj%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf(MJ_LINK) === 0 ? mjCode(text.slice(MJ_LINK.length)) : "";
}
function mjPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,5}$/.test(raw) ? raw : "1";
}
function mjPagePath(base, page) {
  var n = Number(page);
  return n > 1 ? base + "page-" + n : base;
}
function mjCoverStyle(params) {
  // 详情入口只拿得到 link，封面样式从列表页保存的偏好里取
  var value = params && params.coverStyle;
  if (!value) {
    var saved = mjReadJson(MJ_PREFS_KEY);
    value = saved && saved.coverStyle;
  }
  return String(value || "proxy").toLowerCase() === "direct" ? "direct" : "proxy";
}
function mjCover(raw, width, params) {
  var url = String(raw == null ? "" : raw).trim();
  if (!url || /[\r\n]/.test(url) || !/^https?:\/\//i.test(url)) return "";
  // 站点列表给的是 ps.jpg（147x200）或 pl.jpg；统一换大图再缩，避免手机上放大糊片
  url = url.replace(/ps\.jpg(\?.*)?$/i, "pl.jpg");
  if (mjCoverStyle(params) === "direct") return url;
  var m = /^https?:\/\/([^\/?#]+)([^?#]*)/i.exec(url);
  if (!m) return url;
  return "https://i0.wp.com/" + m[1] + m[2] +
    "?" + MJ_COVER_CROP + "w=" + (width || MJ_COVER_W) + "&quality=" + MJ_COVER_QUALITY;
}
function mjCards(html, params) {
  var items = [], seen = {}, m;
  var re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  var source = String(html == null ? "" : html);
  while ((m = re.exec(source))) {
    var attrs = m[1], inner = m[2];
    if (!/\bvideo-item\b/.test(mjAttr(attrs, "class"))) continue;
    var hm = /^\/video\/([A-Za-z0-9][A-Za-z0-9-]{0,40})\/?(?:[?#].*)?$/.exec(mjAttr(attrs, "href"));
    if (!hm) continue;
    var code = hm[1].toUpperCase();
    if (seen[code]) continue;
    var imgTag = mjFirst(inner, /(<img\b[^>]*>)/i);
    var alt = mjClean(mjAttr(imgTag, "alt"));
    var title = "";
    var am = /^[A-Za-z0-9-]+\s+POSTER\s+([\s\S]+)$/i.exec(alt);
    if (am) title = mjClean(am[1]);
    if (!title) title = mjClean(mjFirst(inner, /<div\b[^>]*class="[^"]*\bvideo-title\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i));
    if (!title) continue;
    var item = {
      id: mjLink(code), type: "url", mediaType: "tv",
      title: title.slice(0, MJ_TITLE_MAX), link: mjLink(code)
    };
    var poster = mjCover(mjAttr(imgTag, "src") || mjAttr(imgTag, "data-src"), MJ_COVER_W, params);
    if (poster) item.posterPath = poster;
    var subtitle = mjClean(mjFirst(inner, /<div\b[^>]*class="[^"]*\bvideo-metadata\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i), 80);
    if (subtitle) item.subtitle = subtitle;
    seen[code] = true;
    items.push(item);
  }
  return items;
}
async function mjList(path, params) {
  var html = await mjFetchPage(path, true);
  if (!html) return [];
  var items = mjCards(html, params);
  if (!items.length && !/class=["'][^"']*\b(?:empty|no-results|no-videos)\b|\b(?:no videos found|no results found|nothing found)\b/i.test(html)) {
    throw mjErr("未能解析到有效列表，站点可能改版");
  }
  return items;
}
async function loadHome(params) {
  mjSavePrefs(params);
  var items = await mjList("/", params);
  // 首页给 25 张卡片且没有分页；App 一屏只看得见几张，收 15 条足够滑动
  return items.slice(0, MJ_HOME_LIMIT);
}
async function loadLatest(params) {
  mjSavePrefs(params);
  return await mjList(mjPagePath("/video/", mjPage(params)), params);
}
async function loadBest(params) {
  mjSavePrefs(params);
  return await mjList(mjPagePath("/best/", mjPage(params)), params);
}
async function loadCategory(params) {
  params = params || {};
  mjSavePrefs(params);
  var slug = String(params.category || "amateur").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) throw mjErr("分类无效，请重新选择");
  return await mjList(mjPagePath("/categories/" + slug + "/", mjPage(params)), params);
}
function mjDetail(code, html, params, coverWidth) {
  var rawTitle = mjClean(mjFirst(html, /<h1\b[^>]*\bid="title"[^>]*>([\s\S]*?)<\/h1>/i), 400);
  var title = rawTitle;
  if (title) title = title.replace(new RegExp("^\\s*" + mjEsc(code) + "\\s*[|｜]\\s*", "i"), "").trim();
  var posterRaw = mjMeta(html, "og:image") || mjAttr(mjFirst(html, /(<img\b[^>]*\bid="poster"[^>]*>)/i), "src");
  var poster = mjCover(posterRaw, coverWidth || MJ_DETAIL_COVER_W, params);
  var desc = mjClean(mjFirst(html, /<p\b[^>]*\bid="title-description"[^>]*>([\s\S]*?)<\/p>/i), 4000);

  var blocks = {};
  var bre = /<div\b[^>]*class="[^"]*details-block[^"]*"[^>]*>([\s\S]*?)<\/div>/gi, bm;
  while ((bm = bre.exec(html))) {
    var bk = mjClean(mjFirst(bm[1], /<h2\b[^>]*>([\s\S]*?)<\/h2>/i), 60);
    var bv = mjClean(mjFirst(bm[1], /<p\b[^>]*>([\s\S]*?)<\/p>/i), 200);
    if (bk && bv && !blocks[bk]) blocks[bk] = bv;
  }
  var rows = {}, cats = [];
  var tre = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, tm;
  while ((tm = tre.exec(html))) {
    var th = mjClean(mjFirst(tm[1], /<th\b[^>]*>([\s\S]*?)<\/th>/i), 60).replace(/[:：]\s*$/, "");
    var tdHtml = mjFirst(tm[1], /<td\b[^>]*>([\s\S]*?)<\/td>/i);
    var td = mjClean(tdHtml, 600);
    if (!th || !td || rows[th]) continue;
    rows[th] = td;
    if (th.toLowerCase() === "categories") {
      var am2 = /<a\b[^>]*>([\s\S]*?)<\/a>/gi, a2;
      while ((a2 = am2.exec(tdHtml))) {
        var label = mjClean(a2[1], 40);
        if (label && cats.indexOf(label) < 0) cats.push(label);
      }
    }
  }

  var date = blocks["Release Date"] || rows["Release Date"] || "";
  var resolution = blocks["Resolution"] || rows["Resolution"] || "";
  var studio = rows["Studio"] || "";
  var label = rows["Label"] || "";
  var actress = rows["Actress"] || "";
  var director = rows["Director"] || "";
  var series = rows["Series"] || "";
  studio = mjValue(studio);
  label = mjValue(label);
  actress = mjValue(actress);
  director = mjValue(director);
  series = mjValue(series);
  date = mjValue(date);
  resolution = mjValue(resolution);

  var parts = [];
  if (desc) parts.push(desc);
  var meta = [];
  if (actress) meta.push("女优：" + actress);
  if (studio) meta.push("片商：" + studio);
  if (label && label !== studio) meta.push("厂牌：" + label);
  if (director) meta.push("导演：" + director);
  if (series) meta.push("系列：" + series.slice(0, 120));
  if (cats.length) meta.push("分类：" + cats.join(" / "));
  if (date) meta.push("上架：" + date);
  if (resolution) meta.push("画质：" + resolution);
  if (meta.length) parts.push(meta.join("\n"));

  var subtitle = [];
  if (code) subtitle.push(code);
  var brand = studio || label;
  if (brand) subtitle.push(brand);
  if (actress) subtitle.push(actress);

  return {
    title: title,
    poster: poster,
    subtitle: subtitle.join(" · "),
    summary: parts.join("\n\n").slice(0, 6000),
    hasEmbed: /<iframe\b[^>]*src="\/embed\//i.test(html)
  };
}
async function loadDetail(link) {
  var code = mjParseLink(link);
  if (!code) throw mjErr("无法识别的详情链接");
  var html = await mjFetchPage("/video/" + encodeURIComponent(code));
  var detail = mjDetail(code, html);
  if (!detail.title && !detail.poster && !detail.hasEmbed) throw mjErr("详情结构已变化，没有解析到标题");
  var item = {
    id: mjLink(code), type: "url", mediaType: "tv",
    title: detail.title || code, link: mjLink(code)
  };
  if (detail.poster) item.posterPath = detail.poster;
  if (detail.subtitle) item.subtitle = detail.subtitle;
  if (detail.summary) item.description = detail.summary;
  var stream = null;
  try { stream = await mjResolve(code); } catch (e) { stream = null; }
  if (stream) {
    var pType = mjPlayerType(null);
    item.videoUrl = stream.url;
    item.customHeaders = mjStreamHeaders();
    if (pType) item.playerType = pType;
    var ep = {
      id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id,
      videoUrl: stream.url, customHeaders: mjStreamHeaders()
    };
    if (pType) ep.playerType = pType;
    item.episodeItems = [ep];
  }
  return item;
}
async function search(params) {
  params = params || {};
  mjSavePrefs(params);
  var raw = mjClean(params.keyword, 60).toUpperCase().replace(/\s+/g, "");
  if (!raw) return [];
  var code = mjCode(raw);
  if (!code) throw mjErr("本站没有站内搜索，只支持番号，例如 PRED-907");
  var html = await mjFetchPage("/video/" + encodeURIComponent(code), true);
  if (!html) return [];
  var detail = mjDetail(code, html, params, MJ_COVER_W);
  if (!detail.title && !detail.poster) return [];
  var item = { id: mjLink(code), type: "url", mediaType: "tv", title: detail.title || code, link: mjLink(code) };
  if (detail.poster) item.posterPath = detail.poster;
  if (detail.subtitle) item.subtitle = detail.subtitle;
  return [item];
}
function mjStreamHeaders() {
  return { "User-Agent": MJ_UA, "Referer": MJ_HOST + "/" };
}
function mjB64(input) {
  var table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var text = String(input == null ? "" : input), bytes = [], i, out = "";
  for (i = 0; i < text.length; i++) {
    var c = text.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  for (i = 0; i < bytes.length; i += 3) {
    var b1 = bytes[i], b2 = bytes[i + 1], b3 = bytes[i + 2];
    out += table.charAt(b1 >> 2);
    out += table.charAt(((b1 & 3) << 4) | ((b2 || 0) >> 4));
    out += (i + 1 < bytes.length) ? table.charAt((((b2 || 0) & 15) << 2) | ((b3 || 0) >> 6)) : "=";
    out += (i + 2 < bytes.length) ? table.charAt((b3 || 0) & 63) : "=";
  }
  return out;
}
function mjSig(now) {
  var full = mjB64(String(now == null ? Date.now() : now));
  var sig = full.substr(Math.max(0, full.length - 12), 10);
  var sts = 1, i;
  for (i = 0; i < sig.length; i++) sts += sig.charCodeAt(i) * i * 1743;
  return "&sig=" + encodeURIComponent(sig) + "&sts=" + sts;
}
function mjStreamUrl(raw, code) {
  var text = String(raw == null ? "" : raw).trim();
  if (!text || /[\r\n]/.test(text)) return "";
  try { text = decodeURIComponent(text); } catch (e) {}
  var m = /^https:\/\/([A-Za-z0-9.-]+)\/(.+)$/i.exec(text);
  if (!m) return "";
  var host = m[1].toLowerCase();
  var path = m[2].toLowerCase();
  if (!/(?:^|\.)memojav\.[a-z]{2,}$/i.test(host)) return "";
  if (path.indexOf("stream/" + String(code).toLowerCase() + "/") !== 0) return "";
  return text;
}
function mjRemember(code, stream) {
  var now = Date.now(), keys = Object.keys(mjStreamCache);
  keys.forEach(function (key) {
    if (now - mjStreamCache[key].t >= MJ_STREAM_TTL) delete mjStreamCache[key];
  });
  keys = Object.keys(mjStreamCache).filter(function (key) { return key !== code; });
  keys.sort(function (a, b) { return mjStreamCache[a].t - mjStreamCache[b].t; });
  while (keys.length >= 32) delete mjStreamCache[keys.shift()];
  mjStreamCache[code] = { t: Date.now(), v: stream };
}
function mjRecalled(code) {
  var entry = mjStreamCache[code];
  return entry && Date.now() - entry.t < MJ_STREAM_TTL ? entry.v : null;
}
async function mjResolve(code) {
  var cached = mjRecalled(code);
  if (cached) return cached;
  var lastError = null;
  for (var attempt = 0; attempt < 3; attempt++) {
    // sig 里带毫秒时间戳，重试必须重算，不能复用上一次的签名
    var url = MJ_HOST + "/hls/get_video_info.php?id=" + encodeURIComponent(code) + mjSig();
    var res;
    try {
      res = await mjHttpGet(url, "*/*");
    } catch (e) {
      lastError = e;
      continue;
    }
    if (res.status === 429) throw mjErr("请求过于频繁，请稍后重试");
    if (res.status === 401 || res.status === 403 || res.status === 404 || res.status === 410) {
      throw mjErr("取播放地址失败（HTTP " + res.status + "）");
    }
    if (res.status < 200 || res.status >= 300) {
      lastError = mjErr("取播放地址失败（HTTP " + res.status + "）");
      continue;
    }
    var text = res.text.replace(/^\s+/, "");
    if (text.indexOf("for (;;);") === 0) text = text.slice(9);
    var info = null;
    try { info = JSON.parse(text); } catch (e2) { info = null; }
    if (!info) {
      lastError = mjErr("播放接口返回格式不认识，站点可能改版");
      continue;
    }
    if (!info.success) {
      lastError = mjErr(mjReason(info.reason));
      continue;
    }
    var type = String(info.type || "");
    if (type === "deleted") throw mjErr("源站已下架该片");
    if (type === "encoding") throw mjErr("源站仍在转码，稍后再试");
    if (type !== "hls" && type !== "mp4") {
      lastError = mjErr("未知片源类型：" + type);
      continue;
    }
    var stream = mjStreamUrl(info.url, code);
    if (!stream) {
      lastError = mjErr("片源地址与预期不符：" + String(info.url || "").slice(0, 120));
      continue;
    }
    var value = { url: stream, type: type };
    mjRemember(code, value);
    return value;
  }
  throw lastError || mjErr("取播放地址失败，请稍后重试");
}
function mjFormatDuration(sec) {
  var n = Math.floor(Number(sec));
  if (!isFinite(n) || n <= 0) return "";
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  function pad(v) { return v < 10 ? "0" + v : String(v); }
  return h > 0 ? (h + ":" + pad(m) + ":" + pad(s)) : (pad(m) + ":" + pad(s));
}
async function mjDuration(url) {
  // 播放列表里全是 8 秒左右的分片，累加 #EXTINF 就是整片时长；失败不影响播放
  try {
    var res = await mjHttpGet(url, "*/*", 3);
    if (res.status < 200 || res.status >= 300) return 0;
    var total = 0, m, re = /#EXTINF:\s*([0-9]+(?:\.[0-9]+)?)/g;
    while ((m = re.exec(res.text))) total += Number(m[1]);
    return total > 0 && total < 12 * 3600 ? Math.round(total) : 0;
  } catch (e) {
    return 0;
  }
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  mjSavePrefs(params);
  // 严格校验 mj: 前缀，避免聚合播放时劫持 TMDB 数字 ID 或其他模块的链接
  var code = mjParseLink(params.link) || mjParseLink(params.id);
  if (!code) return [];
  var stream = await mjResolve(code);
  var entry = {
    name: stream.type === "mp4" ? "正片（MP4）" : "正片（HLS）",
    url: stream.url,
    customHeaders: mjStreamHeaders()
  };
  if (stream.type === "hls" && params.probeDuration === "on") {
    if (!stream.duration) stream.duration = await mjDuration(stream.url);
    var text = mjFormatDuration(stream.duration);
    if (text) entry.description = text;
  }
  var pType = mjPlayerType(params);
  if (pType) entry.playerType = pType;
  return [entry];
}
