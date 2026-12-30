/* 123AV · Rex 0.1.1
 * 站点 123av.com：列表与详情都是服务端渲染的公开 HTML，不需要登录。
 * 列表：.card（a.card__cover 指向 /<lang>/v/<slug>），标题形如「CODE — 标题」，每页 12 条。
 * 详情：h1.watch__title、.watch__info-row 信息行、.watch__desc-text 简介；
 *       播放器条目在 .watch__main 的 x-data="player(JSON.parse('...'))" 里，每项是嵌入页 /e/<hash>。
 * 播放：嵌入页 GET /stream?id=<hash> 返回 { media: { stream } }；
 *       m3u8 与分片校验 Referer 为嵌入页源（如 https://sadie-shop.site/），封面在 icdn.123av.me。
 * 站点语言目录 cn / en / ja 由全局参数 lang 控制。
 */
var WidgetMetadata = {
  id: "hyj1817.av123.rex",
  title: "123AV",
  version: "0.1.1",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "首页推荐、新发布、热门、热播榜、分类筛选、关键词搜索、详情与多线路播放。直连站点公开页面，无需登录。",
  site: "https://123av.com/",
  detailCacheDuration: 300,
  globalParams: [
    { name: "lang", title: "语言", type: "enumeration", value: "cn", enumOptions: [
      { title: "简体中文", value: "cn" },
      { title: "English", value: "en" },
      { title: "日本語", value: "ja" }
    ] },
    { name: "site", title: "站点地址", type: "input", description: "留空使用 https://123av.com，域名变更时可填写新的 HTTPS 地址" },
    { name: "probeDuration", title: "播放前补充时长", type: "enumeration", value: "off", description: "默认直接返回线路；开启时额外请求媒体清单，可能增加等待", enumOptions: [
      { title: "关闭", value: "off" }, { title: "开启", value: "on" }
    ] },
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] },
    { name: "playerType", title: "播放器偏好", type: "enumeration", value: "auto", enumOptions: [
      { title: "自动", value: "auto" }, { title: "系统播放器", value: "system" }, { title: "软件解码", value: "app" }
    ] }
  ],
  modules: [
    { id: "home", title: "首页", functionName: "loadHome", type: "video", cacheDuration: 300, params: [] },
    { id: "latest", title: "新发布", functionName: "loadLatest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "trending", title: "热播榜", functionName: "loadTrending", type: "video", cacheDuration: 300,
      params: [
        { name: "period", title: "周期", type: "enumeration", value: "today", enumOptions: [
          { title: "今日", value: "today" },
          { title: "本周", value: "week" },
          { title: "本月", value: "month" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 300,
      params: [
        { name: "category", title: "分类", type: "enumeration", value: "censored", enumOptions: [
          { title: "有码", value: "censored" },
          { title: "无码", value: "uncensored" },
          { title: "无码流出", value: "uncensored-leaked" },
          { title: "FC2", value: "fc2" },
          { title: "全部", value: "all" }
        ] },
        { name: "year", title: "年份", type: "enumeration", value: "", enumOptions: [
          { title: "全部", value: "" },
          { title: "2026", value: "2026" }, { title: "2025", value: "2025" }, { title: "2024", value: "2024" },
          { title: "2023", value: "2023" }, { title: "2022", value: "2022" }, { title: "2021", value: "2021" },
          { title: "2020", value: "2020" }, { title: "2019", value: "2019" }, { title: "2018", value: "2018" },
          { title: "2017", value: "2017" }, { title: "2016", value: "2016" }, { title: "2015", value: "2015" },
          { title: "2014", value: "2014" }, { title: "2013", value: "2013" }, { title: "2012", value: "2012" },
          { title: "2011", value: "2011" }, { title: "2010", value: "2010" }, { title: "2009", value: "2009" },
          { title: "2008", value: "2008" }, { title: "2007", value: "2007" }, { title: "2006", value: "2006" },
          { title: "2005", value: "2005" }, { title: "2004", value: "2004" }, { title: "2003", value: "2003" },
          { title: "2002", value: "2002" }, { title: "2001", value: "2001" }, { title: "2000", value: "2000" }
        ] },
        { name: "actress", title: "女演员", type: "enumeration", value: "", enumOptions: [
          { title: "全部", value: "" },
          { title: "单人", value: "single" },
          { title: "多人", value: "multi" }
        ] },
        { name: "sort", title: "排序", type: "enumeration", value: "", enumOptions: [
          { title: "默认排序", value: "" },
          { title: "发布日期", value: "release_date" },
          { title: "最近添加", value: "recent" },
          { title: "热门", value: "hot" },
          { title: "今日观看", value: "today" },
          { title: "本周观看", value: "week" },
          { title: "本月观看", value: "month" },
          { title: "最多观看", value: "views" },
          { title: "最多关注", value: "follows" },
          { title: "时长最长", value: "longest" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词 / 番号", type: "input" },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "123AV 搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词 / 番号", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var AV123_SITE = "https://123av.com";
var AV123_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
var AV123_LINK = "av123:";
var AV123_PREFS_KEY = "hyj1817.av123.prefs";
var AV123_DETAIL_KEY = "hyj1817.av123.details.v1";
var AV123_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,199}$/i;
var AV123_EP_RE = /^[1-9][0-9]{0,3}$/;
var AV123_CATEGORY_PATHS = {
  censored: "/censored",
  uncensored: "/uncensored",
  "uncensored-leaked": "/uncensored-leaked",
  fc2: "/makers/fc2",
  all: "/all"
};
var AV123_SORT_VALUES = ["release_date", "recent", "hot", "today", "week", "month", "views", "follows", "longest"];
var AV123_PERIODS = ["today", "week", "month"];
var AV123_CODE_LABEL = /^(?:代码|code|コード)$/i;
var AV123_DATE_LABEL = /^(?:发布日期|release\s*date|発売日)$/i;
var AV123_DURATION_LABEL = /^(?:时长|duration|再生時間)$/i;

function av123Err(message) { return new Error("123AV：" + message); }
function av123StorageGet(key) {
  try {
    if (Widget.storage && typeof Widget.storage.get === "function") return Widget.storage.get(key);
  } catch (e) {}
  return null;
}
function av123StorageSet(key, value) {
  try {
    if (Widget.storage && typeof Widget.storage.set === "function") Widget.storage.set(key, value);
  } catch (e) {}
}
function av123ReadJson(key) {
  var saved = av123StorageGet(key);
  if (typeof saved === "string") {
    try { saved = JSON.parse(saved); } catch (e) { saved = null; }
  }
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : null;
}
function av123SavePrefs(params) {
  if (!params || typeof params !== "object") return;
  var saved = av123ReadJson(AV123_PREFS_KEY) || {};
  var changed = false;
  if (typeof params.playerType === "string" && ["auto", "system", "app"].indexOf(params.playerType) >= 0 && saved.playerType !== params.playerType) {
    saved.playerType = params.playerType;
    changed = true;
  }
  if (typeof params.lang === "string" && ["cn", "en", "ja"].indexOf(params.lang) >= 0 && saved.lang !== params.lang) {
    saved.lang = params.lang;
    changed = true;
  }
  if (typeof params.site === "string") {
    var site = params.site.trim();
    if (!site && saved.site) {
      delete saved.site;
      changed = true;
    } else if (site && saved.site !== site) {
      saved.site = site;
      changed = true;
    }
  }
  if (changed) av123StorageSet(AV123_PREFS_KEY, saved);
}
function av123PlayerType(params) {
  var saved = av123ReadJson(AV123_PREFS_KEY);
  var value = String((params && params.playerType) || (saved && saved.playerType) || "auto").toLowerCase();
  return (value === "system" || value === "app") ? value : "";
}
function av123Lang() {
  var saved = av123ReadJson(AV123_PREFS_KEY);
  var value = String((saved && saved.lang) || "cn").toLowerCase();
  return value === "en" || value === "ja" ? value : "cn";
}
function av123OriginOf(url) {
  var m = /^(https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?)(?:[\/?#]|$)/i.exec(String(url || "").trim());
  if (!m) return "";
  var origin = m[1].toLowerCase();
  var host = origin.replace(/^https:\/\//, "").split(":")[0];
  if (host.indexOf(".") < 0 || host.length > 253) return "";
  return origin;
}
function av123Origin() {
  var saved = av123ReadJson(AV123_PREFS_KEY);
  var origin = av123OriginOf(String((saved && saved.site) || AV123_SITE).trim());
  return origin || AV123_SITE;
}
function av123Clean(value, max) {
  var text = String(value == null ? "" : value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function av123HttpsUrl(raw, origin) {
  var s = String(raw == null ? "" : raw).trim();
  if (!s || /[\r\n]/.test(s)) return "";
  if (s.indexOf("//") === 0) s = "https:" + s;
  if (s.charAt(0) === "/" && origin) s = origin + s;
  if (!/^https:\/\//i.test(s) || s.length > 2048) return "";
  return s;
}
function av123DurationSec(value) {
  var text = av123Clean(value, 32);
  if (!text) return 0;
  var parts = text.split(":");
  if (parts.length < 2 || parts.length > 3) return 0;
  var total = 0, i;
  for (i = 0; i < parts.length; i++) {
    if (!/^[0-9]{1,3}$/.test(parts[i])) return 0;
    total = total * 60 + Number(parts[i]);
  }
  return total > 0 && total < 12 * 3600 ? total : 0;
}
function av123FormatDuration(sec) {
  var n = Math.floor(Number(sec));
  if (!isFinite(n) || n <= 0) return "";
  var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  function pad(v) { return v < 10 ? "0" + v : String(v); }
  return h > 0 ? (h + ":" + pad(m) + ":" + pad(s)) : (pad(m) + ":" + pad(s));
}
function av123SplitTitle(raw) {
  var text = av123Clean(raw, 400);
  var m = /^([A-Za-z0-9][A-Za-z0-9_-]{1,60})\s+[—–-]\s+([\s\S]+)$/.exec(text);
  if (m) return { code: m[1], name: m[2].trim() };
  // 首页精选只显示番号，没有「番号 — 标题」的分隔
  if (/^[A-Za-z0-9][A-Za-z0-9_-]{1,60}$/.test(text)) return { code: text, name: text };
  return { code: "", name: text };
}
function av123Page(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,5}$/.test(raw) ? raw : "1";
}
function av123Link(slug, episode) {
  var base = AV123_LINK + String(slug).toLowerCase();
  return episode ? base + ":" + String(episode) : base;
}
function av123ParseLink(value) {
  if (typeof value !== "string") return null;
  var text = value.trim();
  if (/^av123%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return null; }
  }
  if (text.indexOf(AV123_LINK) !== 0) return null;
  var parts = text.slice(AV123_LINK.length).split(":");
  var slug = String(parts[0] || "").toLowerCase();
  if (!AV123_SLUG_RE.test(slug)) return null;
  var episode = 0;
  if (parts.length > 1) {
    if (parts.length > 2 || !AV123_EP_RE.test(parts[1])) return null;
    episode = Number(parts[1]);
  }
  return { slug: slug, episode: episode };
}
function av123SlugFromHref(rawHref) {
  var m = /(?:^|\/)(?:cn|en|ja)?\/?v\/([a-z0-9][a-z0-9_-]{0,199})(?:[/?#]|$)/i.exec(String(rawHref || "").trim());
  return m ? m[1].toLowerCase() : "";
}
function av123BuildUrl(origin, path, query) {
  var url = origin + path, parts = [], key;
  for (key in query) {
    if (!Object.prototype.hasOwnProperty.call(query, key)) continue;
    var value = query[key];
    if (value === undefined || value === null || value === "") continue;
    parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
  }
  return parts.length ? url + "?" + parts.join("&") : url;
}
function av123AcceptLanguage(lang) {
  if (lang === "en") return "en-US,en;q=0.9";
  if (lang === "ja") return "ja-JP,ja;q=0.9";
  return "zh-CN,zh;q=0.9,en;q=0.6";
}
function av123HtmlHeaders(lang, referer) {
  var headers = {
    "User-Agent": AV123_UA,
    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
    "Accept-Language": av123AcceptLanguage(lang)
  };
  if (referer) headers["Referer"] = referer;
  return headers;
}
function av123HttpCode(err) {
  var m = /\bHTTP\s+(\d{3})\b/i.exec(String((err && err.message) || ""));
  return m ? m[1] : "";
}
async function av123HttpGet(url, headers, timeout) {
  var response;
  try {
    if (typeof Widget.http.request === "function") {
      response = await Widget.http.request({ url: url, method: "GET", headers: headers, timeout: timeout || 20 });
    } else {
      response = await Widget.http.get(url, { headers: headers });
    }
  } catch (e) {
    var code = av123HttpCode(e);
    if (code) return { status: Number(code), data: "" };
    throw av123Err("网络请求失败，请检查网络或代理");
  }
  var status = Number(response && (response.statusCode != null ? response.statusCode : response.status));
  var data = response && response.data !== undefined ? response.data : response;
  return { status: status || 0, data: data };
}
function av123HtmlFrom(res, notFoundMessage) {
  if (res.status === 404 || res.status === 410) throw av123Err(notFoundMessage || "内容不存在或已下架");
  if (res.status === 429) throw av123Err("请求过于频繁，请稍后重试");
  if (res.status === 403 || res.status === 503) throw av123Err("站点拒绝访问或要求人机验证，请稍后重试");
  if (res.status && (res.status < 200 || res.status >= 300)) throw av123Err("站点请求失败（HTTP " + res.status + "）");
  var text = typeof res.data === "string" ? res.data : "";
  if (!text.trim()) throw av123Err("站点返回空页面");
  if (/<title>\s*(?:Just a moment|Attention Required)/i.test(text) || /_cf_chl_opt|cf-browser-verification/i.test(text)) {
    throw av123Err("站点要求浏览器验证，请稍后重试");
  }
  return text;
}
function av123ItemFromParts(slug, rawTitle, poster, durText, extra) {
  var split = av123SplitTitle(rawTitle);
  var item = { id: av123Link(slug), type: "url", mediaType: "tv", title: split.name || rawTitle, link: av123Link(slug) };
  var sub = [];
  if (split.code) sub.push(split.code);
  if (durText) sub.push(durText);
  if (extra) sub.push(extra);
  if (sub.length) item.subtitle = sub.join(" · ").slice(0, 200);
  if (poster) item.posterPath = poster;
  var seconds = av123DurationSec(durText);
  if (seconds > 0) item.duration = seconds;
  return item;
}
function av123Card(cardEl, origin) {
  var link = cardEl.find("a.card__cover[href]").first();
  if (!link.length) link = cardEl.find("a.card__link[href]").first();
  var slug = av123SlugFromHref(link.attr("href"));
  if (!slug) return null;
  var rawTitle = av123Clean(
    cardEl.find(".card__title a, a.card__link").first().text() ||
    link.attr("title") ||
    cardEl.find("img").first().attr("alt"),
    400
  );
  if (!rawTitle) return null;
  var img = cardEl.find("img.card__img").first();
  if (!img.length) img = cardEl.find("img").first();
  var poster = av123HttpsUrl(img.attr("src") || img.attr("data-src"), origin);
  var durText = av123Clean(cardEl.find(".card__dur").first().text(), 32);
  return av123ItemFromParts(slug, rawTitle, poster, durText, "");
}
function av123ParseCards($, origin) {
  var items = [], seen = {};
  $(".card").each(function (_, el) {
    var item = av123Card($(el), origin);
    if (item && !seen[item.id]) { seen[item.id] = true; items.push(item); }
  });
  return items;
}
function av123IsEmptyPage($) {
  return $(".empty").length > 0;
}
async function av123FetchList(origin, lang, path, query) {
  var url = av123BuildUrl(origin, "/" + lang + path, query);
  var html = av123HtmlFrom(await av123HttpGet(url, av123HtmlHeaders(lang, origin + "/" + lang)), "列表页不存在或已下架");
  var $ = Widget.html.load(html);
  $("template").remove();
  var items = av123ParseCards($, origin);
  if (!items.length && !av123IsEmptyPage($)) throw av123Err("未能解析到有效列表，站点可能改版");
  return items;
}
async function av123List(params, path, extraQuery) {
  params = params || {};
  av123SavePrefs(params);
  var origin = av123Origin(), lang = av123Lang(), query = {}, key;
  for (key in extraQuery) {
    if (Object.prototype.hasOwnProperty.call(extraQuery, key)) query[key] = extraQuery[key];
  }
  var page = av123Page(params);
  if (Number(page) > 1) query.page = page;
  return await av123FetchList(origin, lang, path, query);
}
async function loadHome(params) {
  av123SavePrefs(params);
  var origin = av123Origin(), lang = av123Lang();
  var html = av123HtmlFrom(
    await av123HttpGet(av123BuildUrl(origin, "/" + lang, {}), av123HtmlHeaders(lang, origin + "/")),
    "首页不存在"
  );
  var $ = Widget.html.load(html);
  $("template").remove();
  var items = [], seen = {};
  function push(item) {
    if (item && !seen[item.id]) { seen[item.id] = true; items.push(item); }
  }
  $(".featured").each(function (_, el) {
    var block = $(el);
    var slug = av123SlugFromHref(block.find("a.featured__link[href]").first().attr("href"));
    if (!slug) return;
    // 首页精选只显示番号，没有标题；副标题放时长与「精选」，不再重复番号
    var code = av123Clean(block.find(".featured__title").first().text(), 400) || slug.toUpperCase();
    var poster = av123HttpsUrl(block.find("img.featured__img").first().attr("src"), origin);
    var durText = av123Clean(block.find(".featured__dur").first().text(), 32);
    var featured = { id: av123Link(slug), type: "url", mediaType: "tv", title: code, link: av123Link(slug) };
    var bits = [];
    if (durText) bits.push(durText);
    bits.push("精选");
    featured.subtitle = bits.join(" · ");
    if (poster) featured.posterPath = poster;
    var sec = av123DurationSec(durText);
    if (sec > 0) featured.duration = sec;
    push(featured);
  });
  $("section.section .card").each(function (_, el) {
    push(av123Card($(el), origin));
  });
  if (!items.length) throw av123Err("未能解析到首页内容，站点可能改版");
  return items;
}
async function loadLatest(params) {
  return await av123List(params, "/new", {});
}
async function loadHot(params) {
  return await av123List(params, "/hot", {});
}
async function loadTrending(params) {
  params = params || {};
  var period = String(params.period || "today");
  if (AV123_PERIODS.indexOf(period) < 0) period = "today";
  return await av123List(params, "/all", { sort: period });
}
async function loadCategory(params) {
  params = params || {};
  var category = String(params.category || "censored");
  var path = AV123_CATEGORY_PATHS[category];
  if (!path) throw av123Err("分类无效，请重新选择");
  var query = {};
  var year = String(params.year || "");
  if (/^(?:19|20)[0-9]{2}$/.test(year)) query.year = year;
  var actress = String(params.actress || "");
  if (actress === "single" || actress === "multi") query.actress = actress;
  var sort = String(params.sort || "");
  if (AV123_SORT_VALUES.indexOf(sort) >= 0) query.sort = sort;
  return await av123List(params, path, query);
}
async function search(params) {
  params = params || {};
  av123SavePrefs(params);
  var keyword = av123Clean(params.keyword, 80);
  if (!keyword) return [];
  var origin = av123Origin(), lang = av123Lang();
  var query = { keyword: keyword };
  var page = av123Page(params);
  if (Number(page) > 1) query.page = page;
  return await av123FetchList(origin, lang, "/search", query);
}
function av123DecodeJsString(raw) {
  var text = String(raw == null ? "" : raw);
  try { return JSON.parse("\"" + text.replace(/"/g, "\\\"") + "\""); } catch (e) {}
  return text
    .replace(/\\u0022/gi, "\"")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u0027/gi, "'")
    .replace(/\\\\\//g, "/")
    .replace(/\\\//g, "/");
}
function av123ExtractEpisodes($, html) {
  var raw = "";
  var attr = String($(".watch__main").first().attr("x-data") || "");
  var m = /player\(\s*JSON\.parse\(\s*'([\s\S]*?)'\s*\)/.exec(attr);
  if (m) raw = m[1];
  if (!raw) {
    var m2 = /player\(\s*JSON\.parse\(\s*'([\s\S]*?)'\s*\)/.exec(String(html || ""));
    if (m2) raw = m2[1];
  }
  if (!raw) return [];
  var list;
  try { list = JSON.parse(av123DecodeJsString(raw)); } catch (e) { return []; }
  if (!Array.isArray(list)) return [];
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    if (!item || typeof item !== "object") continue;
    var url = String(item.url || "").trim();
    if (!/^https:\/\//i.test(url) || url.length > 2048) continue;
    out.push({
      number: Number(item.number) || (i + 1),
      name: av123Clean(item.name, 40) || String(i + 1),
      url: url
    });
  }
  return out;
}
function av123ParseRows($) {
  var rows = [];
  $(".watch__info-row").each(function (_, el) {
    var row = $(el);
    var key = av123Clean(row.find("dt").first().text(), 40).replace(/[:：]\s*$/, "");
    var dd = row.find("dd").first();
    if (!key || !dd.length) return;
    var value = av123Clean(dd.text(), 400);
    var links = [];
    dd.find("a.chip[href]").each(function (__, a) {
      var text = av123Clean($(a).text(), 60);
      if (text) links.push({ href: String($(a).attr("href") || ""), text: text });
    });
    if (!value && !links.length) return;
    rows.push({ key: key, value: value, links: links });
  });
  return rows;
}
function av123RowValue(rows, re) {
  for (var i = 0; i < rows.length; i++) if (re.test(rows[i].key)) return rows[i].value;
  return "";
}
function av123RowDisplay(row) {
  if (row.links && row.links.length) {
    var texts = [];
    for (var i = 0; i < row.links.length; i++) if (texts.indexOf(row.links[i].text) < 0) texts.push(row.links[i].text);
    return texts.join(" / ");
  }
  return row.value;
}
function av123Genres(rows) {
  var genres = [];
  for (var i = 0; i < rows.length; i++) {
    var links = rows[i].links || [];
    for (var j = 0; j < links.length; j++) {
      if (/\/genres\//.test(links[j].href) && genres.indexOf(links[j].text) < 0) genres.push(links[j].text);
    }
  }
  return genres;
}
function av123CssUrl(style) {
  var m = /background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(String(style || ""));
  return m ? m[1].trim() : "";
}
function av123QueryParam(rawUrl, key) {
  var qIndex = String(rawUrl || "").indexOf("?");
  if (qIndex < 0) return "";
  var pairs = rawUrl.slice(qIndex + 1).split("#")[0].split("&");
  for (var i = 0; i < pairs.length; i++) {
    var eq = pairs[i].indexOf("=");
    var k = eq >= 0 ? pairs[i].slice(0, eq) : pairs[i];
    if (k === key) {
      try { return decodeURIComponent((eq >= 0 ? pairs[i].slice(eq + 1) : "").replace(/\+/g, " ")); } catch (e) { return ""; }
    }
  }
  return "";
}
function av123ExtractPoster($, episodes, origin) {
  var poster = av123HttpsUrl(av123CssUrl($(".player").first().attr("style")), origin);
  if (poster) return poster;
  for (var i = 0; i < episodes.length; i++) {
    poster = av123HttpsUrl(av123QueryParam(episodes[i].url, "poster"), origin);
    if (poster) return poster;
  }
  return "";
}
function av123Related($, origin, selfSlug) {
  var items = [], seen = {};
  seen[av123Link(selfSlug)] = true;
  $(".watch-side .vside[href]").each(function (_, el) {
    var a = $(el);
    var slug = av123SlugFromHref(a.attr("href"));
    if (!slug || seen[av123Link(slug)]) return;
    var rawTitle = av123Clean(a.find(".vside__title").first().text(), 400);
    if (!rawTitle) return;
    var poster = av123HttpsUrl(av123CssUrl(a.find(".vside__thumb").first().attr("style")), origin);
    var durText = av123Clean(a.find(".vside__dur").first().text(), 32);
    var item = av123ItemFromParts(slug, rawTitle, poster, durText, "");
    seen[item.id] = true;
    items.push(item);
  });
  return items.slice(0, 12);
}
function av123StreamHeaders(embedOrigin) {
  return { "User-Agent": AV123_UA, "Referer": embedOrigin + "/" };
}
function av123CachedDetail(origin, lang, slug, value) {
  var key = origin + "/" + lang + "/" + slug;
  var map = av123ReadJson(AV123_DETAIL_KEY) || {}, now = Date.now();
  if (!value) {
    var hit = map[key];
    return hit && hit.t <= now && now - hit.t < 60000 &&
      Array.isArray(hit.episodes) && hit.episodes.length ? hit : null;
  }
  Object.keys(map).forEach(function (k) {
    if (!map[k] || now - Number(map[k].t || 0) >= 60000 || map[k].t > now) delete map[k];
  });
  var keys = Object.keys(map).filter(function (k) { return k !== key; });
  keys.sort(function (a, b) { return map[a].t - map[b].t; });
  while (keys.length >= 24) delete map[keys.shift()];
  map[key] = { t: now, episodes: value.episodes, duration: value.duration || 0 };
  av123StorageSet(AV123_DETAIL_KEY, map);
  return map[key];
}
async function av123ResolveStreamFromPage(embedUrl, origin) {
  var res = await av123HttpGet(embedUrl, { "User-Agent": AV123_UA, "Accept": "text/html,*/*;q=0.8" });
  if (res.status === 404 || res.status === 410) throw av123Err("播放线路已失效，请刷新详情重试");
  var text = typeof res.data === "string" ? res.data : "";
  var m = /https:\/\/[A-Za-z0-9._~:\/?#\[\]@!$&'()*+,;=%-]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i.exec(text);
  if (m) return { url: m[0], origin: origin };
  throw av123Err("未能在播放器接口获取到有效视频流");
}
async function av123ResolveStream(embedUrl) {
  var origin = av123OriginOf(embedUrl);
  if (!origin) throw av123Err("播放线路地址无效");
  var path = String(embedUrl).slice(origin.length).split(/[?#]/)[0];
  var m = /\/e\/([A-Za-z0-9_]+)/.exec(path);
  if (!m) return await av123ResolveStreamFromPage(embedUrl, origin);
  var res = await av123HttpGet(origin + "/stream?id=" + encodeURIComponent(m[1]), {
    "User-Agent": AV123_UA,
    "Accept": "application/json, text/plain, */*",
    "Referer": embedUrl,
    "Origin": origin
  });
  if (res.status === 404 || res.status === 410) throw av123Err("播放线路已失效，请刷新详情重试");
  if (res.status === 429) throw av123Err("请求过于频繁，请稍后重试");
  if (res.status === 403 || res.status === 503) throw av123Err("播放器接口拒绝访问，请稍后重试");
  if (res.status && (res.status < 200 || res.status >= 300)) throw av123Err("取播放地址失败（HTTP " + res.status + "）");
  var data = res.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch (e) { data = null; }
  }
  var stream = data && data.media && typeof data.media.stream === "string" ? data.media.stream.trim() : "";
  if (!data || String(data.status || "") !== "ok" || !/^https:\/\//i.test(stream) || stream.length > 2048) {
    throw av123Err("播放接口返回格式不认识，站点可能改版");
  }
  return { url: stream, origin: origin };
}
function av123ResolveUrl(base, ref) {
  var r = String(ref || "").trim();
  if (/^https?:\/\//i.test(r)) return r;
  var origin = av123OriginOf(base);
  if (!origin) return "";
  if (r.charAt(0) === "/") return origin + r;
  var dir = String(base).split(/[?#]/)[0];
  return dir.slice(0, dir.lastIndexOf("/") + 1) + r;
}
function av123PickVariant(streamUrl, text) {
  var lines = String(text).split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].indexOf("#EXT-X-STREAM-INF") === 0) {
      for (var j = i + 1; j < lines.length; j++) {
        var line = lines[j].trim();
        if (!line) continue;
        if (line.charAt(0) === "#") break;
        return av123ResolveUrl(streamUrl, line);
      }
    }
  }
  return "";
}
async function av123M3u8Duration(streamUrl, headers) {
  try {
    var res = await av123HttpGet(streamUrl, headers, 3);
    if (res.status && (res.status < 200 || res.status >= 300)) return 0;
    var text = typeof res.data === "string" ? res.data : "";
    if (text.indexOf("#EXTM3U") < 0) return 0;
    var variant = av123PickVariant(streamUrl, text);
    if (variant) {
      var res2 = await av123HttpGet(variant, headers, 3);
      if (res2.status && (res2.status < 200 || res2.status >= 300)) return 0;
      text = typeof res2.data === "string" ? res2.data : "";
    }
    var total = 0, m, re = /#EXTINF:\s*([0-9]+(?:\.[0-9]+)?)/g;
    while ((m = re.exec(text))) total += Number(m[1]);
    return total > 0 && total < 12 * 3600 ? Math.round(total) : 0;
  } catch (e) {
    return 0;
  }
}
async function loadDetail(link) {
  var target = av123ParseLink(link);
  if (!target) throw av123Err("无法识别的详情链接");
  var origin = av123Origin(), lang = av123Lang();
  var detailUrl = origin + "/" + lang + "/v/" + encodeURIComponent(target.slug);
  var html = av123HtmlFrom(
    await av123HttpGet(detailUrl, av123HtmlHeaders(lang, origin + "/" + lang)),
    "影片不存在或已下架"
  );
  var $ = Widget.html.load(html);
  $("template").remove();
  var rawTitle = av123Clean($("h1.watch__title").first().text(), 400);
  if (!rawTitle) throw av123Err("详情结构已变化，没有解析到标题");
  var split = av123SplitTitle(rawTitle);
  var rows = av123ParseRows($);
  var episodes = av123ExtractEpisodes($, html);
  if (target.episode > episodes.length) throw av123Err("该影片没有第 " + target.episode + " 集");
  var item = { id: av123Link(target.slug, target.episode), type: "url", mediaType: "tv", title: split.name || rawTitle, link: av123Link(target.slug, target.episode) };
  var poster = av123ExtractPoster($, episodes, origin);
  if (poster) item.posterPath = poster;
  var code = split.code || av123RowValue(rows, AV123_CODE_LABEL);
  var date = av123RowValue(rows, AV123_DATE_LABEL);
  var durationText = av123RowValue(rows, AV123_DURATION_LABEL);
  var subParts = [];
  if (code) subParts.push(code);
  if (date) subParts.push(date);
  if (durationText) subParts.push(durationText);
  if (episodes.length > 1) subParts.push("共 " + episodes.length + " 集");
  if (subParts.length) item.subtitle = subParts.join(" · ").slice(0, 200);
  if (durationText) {
    item.durationText = durationText;
    var durSec = av123DurationSec(durationText);
    if (durSec > 0) item.duration = durSec;
  }
  if (/^(?:19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(date)) item.releaseDate = date;
  var desc = av123Clean($(".watch__desc-text").first().text(), 60000);
  var lines = [];
  for (var r = 0; r < rows.length; r++) lines.push(rows[r].key + "：" + av123RowDisplay(rows[r]));
  var parts = [];
  if (desc) parts.push(desc);
  if (lines.length) parts.push(lines.join("\n"));
  if (parts.length) item.description = parts.join("\n\n").slice(0, 6000);
  var genres = av123Genres(rows);
  if (genres.length) item.genreTitle = genres.join(" / ").slice(0, 400);
  var related = av123Related($, origin, target.slug);
  if (related.length) item.relatedItems = related;

  item.episodeItems = [];
  var pType = av123PlayerType(null);
  av123CachedDetail(origin, lang, target.slug, { episodes: episodes, duration: episodes.length === 1 ? av123DurationSec(durationText) : 0 });
  var selectedIndex = target.episode ? target.episode - 1 : 0;
  var firstStream = null;
  if (episodes.length) {
    try { firstStream = await av123ResolveStream(episodes[selectedIndex].url); }
    catch (e) { if (target.episode) throw e; firstStream = null; }
  }
  for (var i = 0; i < episodes.length; i++) {
    var epNo = i + 1;
    var epLink = av123Link(target.slug, epNo);
    var ep = {
      id: epLink, type: "url", mediaType: "tv",
      title: episodes.length > 1 ? ("第 " + epNo + " 集") : "正片",
      episode: epNo, link: epLink
    };
    if (i === selectedIndex && firstStream) {
      ep.videoUrl = firstStream.url;
      ep.customHeaders = av123StreamHeaders(firstStream.origin);
      if (pType) ep.playerType = pType;
    }
    item.episodeItems.push(ep);
  }
  if (firstStream) {
    item.videoUrl = firstStream.url;
    item.customHeaders = av123StreamHeaders(firstStream.origin);
    if (pType) item.playerType = pType;
  }
  return item;
}
async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  av123SavePrefs(params);
  // 严格要求 av123: 前缀，避免聚合播放时劫持 TMDB 或其他模块的 ID
  var target = av123ParseLink(params.link) || av123ParseLink(params.id);
  if (!target) return [];
  var origin = av123Origin(), lang = av123Lang();
  var detailUrl = origin + "/" + lang + "/v/" + encodeURIComponent(target.slug);
  var cached = av123CachedDetail(origin, lang, target.slug);
  if (!cached) {
    var html = av123HtmlFrom(
      await av123HttpGet(detailUrl, av123HtmlHeaders(lang, origin + "/" + lang)),
      "影片不存在或已下架"
    );
    var $ = Widget.html.load(html);
    $("template").remove();
    var found = av123ExtractEpisodes($, html);
    cached = av123CachedDetail(origin, lang, target.slug, { episodes: found,
      duration: found.length === 1 ? av123DurationSec(av123RowValue(av123ParseRows($), AV123_DURATION_LABEL)) : 0 });
  }
  var episodes = cached.episodes;
  if (!episodes.length) throw av123Err("未在该影片详情中找到可用播放线路");
  var wanted = target.episode;
  if (!wanted) {
    var fromParam = String(params.episode == null ? "" : params.episode).trim();
    if (AV123_EP_RE.test(fromParam)) wanted = Number(fromParam);
  }
  if (!wanted) wanted = 1;
  if (wanted > episodes.length) throw av123Err("该影片没有第 " + wanted + " 集");
  var stream = await av123ResolveStream(episodes[wanted - 1].url);
  var headers = av123StreamHeaders(stream.origin);
  var entry = {
    name: (episodes.length > 1 ? ("第 " + wanted + " 集") : "正片") + "（HLS）",
    url: stream.url,
    customHeaders: headers
  };
  var pType = av123PlayerType(params);
  if (pType) entry.playerType = pType;
  var seconds = cached.duration;
  if (!seconds && params.probeDuration === "on") seconds = await av123M3u8Duration(stream.url, headers);
  var durText = av123FormatDuration(seconds);
  if (durText) entry.description = durText;
  return [entry];
}
