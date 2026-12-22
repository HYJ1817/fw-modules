// 糖心 Vlog（tangxinvlog.pro 直连版）
// 列表 / 搜索 / 详情 / 播放。列表与搜索使用站点公开的 search-index.json（1772 条，约 330KB），
// 详情读作品页里的 <video id="player">，播放地址是 t.5gcdn.xyz 上的标准 HLS（AES-128）。
// 该 CDN 对 m3u8 校验 Referer，不带就 403，因此起播统一带 UA + Referer。
// 与 rex/tangxin（Rex + QX 桥接）无关，不需要 MITM / 证书。
WidgetMetadata = {
  id: "hyj1817.tangxin.home",
  title: "糖心Vlog",
  description: "糖心 Vlog：全部作品、原创精选、高清无码、按博主与题材，关键词搜索、详情与 HLS 播放（站点直连，无需 QX）",
  author: "HYJ1817（WeBox 插件移植）",
  iconurl: "https://tangxinvlog.pro/icon-192.png",
  site: "https://tangxinvlog.pro",
  version: "1.1.0",
  requiredVersion: "0.0.1",
  detailCacheDuration: 300,
  globalParams: [
    {
      name: "multiSource",
      title: "是否启用聚合搜索",
      type: "enumeration",
      value: "enabled",
      enumOptions: [
        { title: "启用", value: "enabled" },
        { title: "禁用", value: "disabled" },
      ],
    },
    {
      name: "cover",
      title: "封面",
      type: "enumeration",
      value: "on",
      enumOptions: [
        { title: "显示（站点封面单张约 500KB，一页 30 条约 15MB）", value: "on" },
        { title: "不显示（省流量）", value: "off" },
      ],
    },
    { name: "site", title: "站点地址", type: "input", description: "换域名时改这里，默认 https://tangxinvlog.pro" },
    { name: "mediaBase", title: "媒体基址", type: "input", description: "封面与 HLS 所在 CDN，默认 https://t.5gcdn.xyz/videos" },
  ],
  search: {
    id: "search",
    title: "糖心搜索",
    functionName: "searchVideos",
    params: [
      { name: "keyword", title: "片名 / 博主 / 标签", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" },
    ],
  },
  modules: [
    {
      id: "loadResource",
      title: "糖心播放源",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
    {
      id: "latest",
      title: "全部作品",
      subtitle: "按发布时间倒序",
      type: "video",
      cacheDuration: 600,
      functionName: "loadLatest",
      params: [{ name: "page", title: "页码", type: "page", value: "1" }],
    },
    {
      id: "categories",
      title: "分类",
      subtitle: "按题材筛选",
      type: "video",
      cacheDuration: 600,
      functionName: "loadCategory",
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "all",
          enumOptions: [
            { title: "全部作品", value: "all" },
            { title: "原创精选", value: "tag:原创" },
            { title: "高清无码", value: "tag:高清无码" },
            { title: "丝袜", value: "tag:丝袜" },
            { title: "反差", value: "tag:反差" },
            { title: "调教", value: "tag:调教" },
            { title: "御姐", value: "tag:御姐" },
            { title: "剧情", value: "tag:剧情" },
          ],
        },
        { name: "page", title: "页码", type: "page", value: "1" },
      ],
    },
    {
      id: "artists",
      title: "博主",
      subtitle: "按博主浏览",
      type: "video",
      cacheDuration: 600,
      functionName: "loadArtist",
      params: [
        {
          name: "artist",
          title: "博主",
          type: "enumeration",
          value: "Nana",
          enumOptions: [
            { title: "Nana", value: "Nana" },
            { title: "桥本香菜", value: "桥本香菜" },
            { title: "饼干姐姐", value: "饼干姐姐" },
            { title: "小晚酱", value: "小晚酱" },
            { title: "玩偶姐姐", value: "玩偶姐姐" },
            { title: "狮子座", value: "狮子座" },
            { title: "情深叉喔", value: "情深叉喔" },
            { title: "小欣奈", value: "小欣奈" },
            { title: "冉冉学姐", value: "冉冉学姐" },
            { title: "苏畅", value: "苏畅" },
            { title: "西野加奈", value: "西野加奈" },
            { title: "苏小涵", value: "苏小涵" },
            { title: "萌崽儿", value: "萌崽儿" },
            { title: "Yuzukitty柚子猫", value: "Yuzukitty柚子猫" },
            { title: "喵叽小糯", value: "喵叽小糯" },
            { title: "粉色情人", value: "粉色情人" },
            { title: "兮兮baby", value: "兮兮baby" },
            { title: "兔美酱", value: "兔美酱" },
            { title: "小水水", value: "小水水" },
            { title: "白菜妹妹", value: "白菜妹妹" },
            { title: "嫩小兔", value: "嫩小兔" },
            { title: "林婉婉", value: "林婉婉" },
            { title: "柚奈", value: "柚奈" },
            { title: "诺诺", value: "诺诺" },
          ],
        },
        { name: "page", title: "页码", type: "page", value: "1" },
      ],
    },
  ],
};

var TX_BASE = "https://tangxinvlog.pro";
var TX_MEDIA = "https://t.5gcdn.xyz/videos";
var TX_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
var TX_NS = "hyj1817.tangxin.home";
var TX_INDEX_TTL = 600000;
var TX_PAGE_SIZE = 30;

function txSite(params) {
  var value = String((params && params.site) || TX_BASE).trim() || TX_BASE;
  if (!/^https?:\/\//i.test(value)) return TX_BASE;
  return value.replace(/\/+$/, "");
}

function txMedia(params) {
  var value = String((params && params.mediaBase) || TX_MEDIA).trim() || TX_MEDIA;
  if (!/^https?:\/\//i.test(value)) return TX_MEDIA;
  return value.replace(/\/+$/, "");
}

function txPage(value) {
  var page = parseInt(value || "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function txHeaders(referer) {
  return {
    "User-Agent": TX_UA,
    Accept: "text/html,application/json,text/plain,*/*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    Referer: referer,
  };
}

function txReadCache(key) {
  try {
    if (Widget.sharedCache && Widget.sharedCache.get) return Widget.sharedCache.get(TX_NS, key);
  } catch (error) {}
  try {
    if (Widget.storage && Widget.storage.get) return Widget.storage.get(key);
  } catch (error) {}
  return null;
}

function txWriteCache(key, value) {
  try {
    if (Widget.sharedCache && Widget.sharedCache.set) return Widget.sharedCache.set(TX_NS, key, value);
  } catch (error) {}
  try {
    if (Widget.storage && Widget.storage.set) Widget.storage.set(key, value);
  } catch (error) {}
}

function txClean(value, maxLen) {
  if (value === null || value === undefined) return "";
  var text = String(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return maxLen && text.length > maxLen ? text.slice(0, maxLen) : text;
}

function txNormalize(text) {
  var value = String(text || "");
  return (typeof value.normalize === "function" ? value.normalize("NFKC") : value).toLowerCase();
}

// search-index.json 每行是 [id, 标题, 博主, 标签数组, 时长, mediaId, 简介]
function txParseIndex(raw) {
  if (!Array.isArray(raw)) return [];
  var entries = [];
  var seen = {};
  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (!Array.isArray(row) || row.length < 6) continue;
    var id = txClean(row[0], 64);
    var title = txClean(row[1], 240);
    if (!id || !title || seen[id]) continue;
    seen[id] = true;
    var tags = [];
    if (Array.isArray(row[3])) {
      for (var j = 0; j < row[3].length; j++) {
        var tag = txClean(row[3][j], 60);
        if (tag && tags.indexOf(tag) < 0) tags.push(tag);
      }
    }
    entries.push({
      id: id,
      title: title,
      artist: txClean(row[2], 120),
      tags: tags,
      duration: txClean(row[4], 32),
      mediaId: txClean(row[5], 128),
      desc: txClean(row[6], 2000),
      _title: txNormalize(title),
      _artist: txNormalize(row[2]),
      _tags: tags.map(txNormalize),
      _desc: txNormalize(row[6]),
    });
  }
  return entries;
}

async function txFetchGet(url, headers, timeoutSec) {
  if (typeof Widget.http.request === "function") {
    return await Widget.http.request({ url: url, method: "GET", headers: headers, timeout: timeoutSec });
  }
  return await Widget.http.get(url, { headers: headers });
}

async function txIndex(params) {
  var site = txSite(params);
  var cacheKey = "index-v2:" + site;
  var cached = txReadCache(cacheKey);
  if (cached && cached.t && Date.now() - cached.t < TX_INDEX_TTL && Array.isArray(cached.v) && cached.v.length) {
    return cached.v;
  }
  var response = await txFetchGet(site + "/search-index.json", txHeaders(site + "/"), 20);
  var data = response && response.data;
  var parsed = data;
  if (typeof data === "string") {
    try {
      parsed = JSON.parse(data);
    } catch (error) {
      throw new Error("糖心索引解析失败");
    }
  }
  var entries = txParseIndex(parsed);
  if (!entries.length) throw new Error("糖心索引为空，站点可能改了结构");
  txWriteCache(cacheKey, { t: Date.now(), site: site, v: entries });
  return entries;
}

function txCover(mediaId, params) {
  if (!mediaId) return "";
  if (String((params && params.cover) || "on") === "off") return "";
  return txMedia(params) + "/" + encodeURIComponent(mediaId) + "/cover.jpg";
}

function txStream(mediaId, params) {
  if (!mediaId) return "";
  return txMedia(params) + "/" + encodeURIComponent(mediaId) + "/index.m3u8";
}

function txSubtitle(entry) {
  var bits = [];
  if (entry.artist) bits.push(entry.artist);
  if (entry.duration) bits.push(entry.duration);
  if (entry.tags.length) bits.push(entry.tags.slice(0, 3).join("/"));
  return bits.join(" · ");
}

function txItem(entry, params) {
  var link = "tangxin:" + entry.id;
  var item = {
    id: link,
    type: "url",
    mediaType: "movie",
    title: entry.title,
    link: link,
    description: txSubtitle(entry) || entry.title,
  };
  var cover = txCover(entry.mediaId, params);
  if (cover) {
    item.coverUrl = cover;
    item.posterPath = cover;
    item.backdropPath = cover;
  }
  if (entry.duration) item.durationText = entry.duration;
  return item;
}

function txSlice(entries, page, params) {
  var offset = (page - 1) * TX_PAGE_SIZE;
  if (offset >= entries.length) return [];
  var items = [];
  var slice = entries.slice(offset, offset + TX_PAGE_SIZE);
  for (var i = 0; i < slice.length; i++) items.push(txItem(slice[i], params));
  return items;
}

async function loadLatest(params) {
  params = params || {};
  var entries = await txIndex(params);
  return txSlice(entries, txPage(params.page), params);
}

async function loadCategory(params) {
  params = params || {};
  var category = String(params.category || "all").trim();
  var entries = await txIndex(params);
  var tag = category.indexOf("tag:") === 0 ? category.slice(4) : "";
  if (!tag) return txSlice(entries, txPage(params.page), params);
  var filtered = [];
  for (var i = 0; i < entries.length; i++) {
    if (entries[i].tags.indexOf(tag) >= 0) filtered.push(entries[i]);
  }
  return txSlice(filtered, txPage(params.page), params);
}

async function loadArtist(params) {
  params = params || {};
  var artist = String(params.artist || "").trim();
  var entries = await txIndex(params);
  if (!artist) return txSlice(entries, txPage(params.page), params);
  var filtered = [];
  for (var i = 0; i < entries.length; i++) {
    if (entries[i].artist === artist) filtered.push(entries[i]);
  }
  return txSlice(filtered, txPage(params.page), params);
}

function txScore(entry, term) {
  var score = 0;
  if (entry._artist === term) score += 8;
  else if (entry._artist.indexOf(term) >= 0) score += 3;
  if (entry._tags.indexOf(term) >= 0) score += 6;
  else {
    for (var i = 0; i < entry._tags.length; i++) {
      if (entry._tags[i].indexOf(term) >= 0) {
        score += 2;
        break;
      }
    }
  }
  if (entry._title.indexOf(term) >= 0) score += 4;
  if (score === 0 && entry._desc.indexOf(term) >= 0) score += 1;
  return score;
}

async function searchVideos(params) {
  params = params || {};
  var keyword = txClean(params.keyword || params.query, 200);
  if (!keyword) return [];
  var entries = await txIndex(params);
  var terms = txNormalize(keyword).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  var hits = [];
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];
    var total = 0;
    var matched = true;
    for (var t = 0; t < terms.length; t++) {
      var score = txScore(entry, terms[t]);
      if (!score) {
        matched = false;
        break;
      }
      total += score;
    }
    if (matched) hits.push({ entry: entry, score: total, order: i });
  }
  hits.sort(function (a, b) {
    return b.score - a.score || a.order - b.order;
  });
  var page = txPage(params.page);
  var offset = (page - 1) * TX_PAGE_SIZE;
  var slice = hits.slice(offset, offset + TX_PAGE_SIZE);
  var items = [];
  for (var k = 0; k < slice.length; k++) items.push(txItem(slice[k].entry, params));
  return items;
}

function txStrictCode(link) {
  var text = String(link || "").trim();
  if (text.indexOf("tangxin:") === 0) return /^[a-z0-9_-]{4,64}$/i.test(text.slice(8)) ? text.slice(8) : "";
  var match = text.match(/^https?:\/\/[^/\s]+\/videos\/([a-z0-9_-]+)/i);
  return match ? match[1] : "";
}

function txFind(entries, id) {
  for (var i = 0; i < entries.length; i++) if (entries[i].id === id) return entries[i];
  return null;
}

async function loadDetail(input) {
  var params = input && typeof input === "object" ? input : {};
  var link = typeof input === "string" ? input : String(params.link || params.url || params.id || "");
  var direct = /^https?:\/\//i.test(link) ? link : "";
  if (direct && /\.m3u8|index\.txt|\/videos\/[a-z0-9_-]+\/index/.test(direct)) {
    return {
      id: direct,
      type: "detail",
      mediaType: "movie",
      title: "播放",
      link: direct,
      videoUrl: direct,
      playerType: "app",
      customHeaders: txHeaders(txSite(params) + "/"),
    };
  }

  var id = txStrictCode(link) || (/^[a-z0-9_-]{4,64}$/i.test(String(link || "").trim()) ? String(link).trim() : "");
  if (!id) throw new Error("糖心作品编号无效");
  var site = txSite(params);
  var entries = await txIndex(params);
  var entry = txFind(entries, id);

  var detailUrl = site + "/videos/" + encodeURIComponent(id) + "/";
  var html = "";
  try {
    var response = await txFetchGet(detailUrl, txHeaders(site + "/"), 18);
    html = response && typeof response.data === "string" ? response.data : "";
  } catch (error) {
    html = "";
  }

  var item = entry
    ? txItem(entry, params)
    : { id: "tangxin:" + id, type: "url", mediaType: "movie", title: id, link: "tangxin:" + id };
  item.type = "detail";
  item.link = "tangxin:" + id;

  var title = "";
  var poster = "";
  var summaryParts = [];
  var quality = "";
  var $ = null;
  if (html) {
    $ = Widget.html.load(html);
    title = txClean($(".video-meta h1").first().text() || $("h1").first().text(), 240);
    var player = $("video#player").first();
    poster = txClean(player.attr("poster") || player.attr("data-poster") || $("meta[property='og:image']").attr("content"), 2048);
    var rowTexts = [];
    $(".video-meta .row span").each(function (_, el) {
      var text = txClean($(el).text(), 40);
      if (text) rowTexts.push(text);
    });
    for (var i = 0; i < rowTexts.length; i++) {
      if (/^(?:4K|2K|\d{3,4}P)$/i.test(rowTexts[i])) {
        quality = rowTexts[i].toUpperCase();
        break;
      }
    }
    var artist = txClean($(".video-meta .row a").first().text(), 120).replace(/\s*全部作品$/, "");
    var date = txClean($(".video-meta time").first().text(), 40);
    var tags = [];
    $(".video-meta .tag-link").each(function (_, el) {
      var text = txClean($(el).text(), 60);
      if (text && tags.indexOf(text) < 0) tags.push(text);
    });
    if (artist) summaryParts.push("博主：" + artist);
    if (date) summaryParts.push("发布：" + date);
    if (quality) summaryParts.push("画质：" + quality);
    if (tags.length) summaryParts.push("标签：" + tags.join(" / "));
    var about = txClean($(".video-about p").first().text(), 60000);
    if (about) {
      if (summaryParts.length) summaryParts.push("");
      summaryParts.push(about);
    }
  }

  if (title) item.title = title;
  if (String(params.cover || "on") === "off") poster = "";
  if (poster && /^https?:\/\//i.test(poster)) {
    item.coverUrl = poster;
    item.posterPath = poster;
    item.backdropPath = poster;
  }
  var subtitleBits = [];
  if (entry && entry.artist) subtitleBits.push(entry.artist);
  if (entry && entry.duration) {
    subtitleBits.push(entry.duration);
    item.durationText = entry.duration;
  }
  if (quality) subtitleBits.push(quality);
  if (subtitleBits.length) item.description = subtitleBits.join(" · ");
  if (summaryParts.length) item.description = summaryParts.join("\n");

  var stream = "";
  if ($) {
    stream = txClean($("video#player").first().attr("data-src") || $("video#player").first().attr("src"), 2048);
  }
  if (!stream || !/^https?:\/\//i.test(stream)) stream = txStream(entry && entry.mediaId, params);
  if (stream) {
    item.videoUrl = stream;
    item.playerType = "app";
    item.customHeaders = txHeaders(site + "/");
  }
  return item;
}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var link = String(params.link || params.videoUrl || params.id || "");
  var direct = /^https?:\/\//i.test(link) ? link : "";
  var headers = txHeaders(txSite(params) + "/");
  if (direct && /\.m3u8|index\.txt/.test(direct)) {
    return [{ name: "糖心高清", description: "m3u8", url: direct, customHeaders: headers, playerType: "app" }];
  }
  // 严格要求 tangxin: 前缀或站点 /videos/ 链接，避免聚合播放时误劫持 TMDB ID。
  var id = txStrictCode(params.link) || txStrictCode(params.id);
  if (!id) return [];
  var entries = await txIndex(params);
  var entry = txFind(entries, id);
  var stream = txStream(entry && entry.mediaId, params);
  if (!stream) return [];
  return [
    {
      name: "糖心高清" + (entry && entry.duration ? " · " + entry.duration : ""),
      description: entry && entry.artist ? entry.artist : "糖心 Vlog",
      url: stream,
      customHeaders: headers,
      playerType: "app",
    },
  ];
}
