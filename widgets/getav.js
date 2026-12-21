// GetAV（getav.co 原生接口版）
// 列表 / 搜索 / 详情 / 多画质 HLS 线路。数据来自站点 JSON API（/api/movies、/api/search），
// 不再依赖被 Cloudflare 拦下的 HTML/RSC 页面；播放地址是 AES-128 标准加密的 HLS，
// 由播放器原生解密，但 CDN 会拒绝 okhttp 一类 UA，因此起播时统一带上浏览器 UA 与 Referer。
WidgetMetadata = {
  id: "user.getav",
  title: "GetAV",
  description: "GetAV 原生接口：热门 / 最新 / 有码 / 无码 / 4K / 字幕 / AI 去码列表，番号搜索与多画质线路",
  author: "HYJ1817（WeBox 插件移植）",
  icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
  site: "https://getav.co",
  version: "1.0.0",
  requiredVersion: "0.0.1",
  detailCacheDuration: 60,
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
      name: "quality",
      title: "画质偏好",
      type: "enumeration",
      value: "auto",
      enumOptions: [
        { title: "自动（最高可用）", value: "auto" },
        { title: "4K", value: "4k" },
        { title: "1080P", value: "1080p" },
        { title: "720P", value: "720p" },
        { title: "480P", value: "480p" },
        { title: "240P", value: "240p" },
      ],
    },
  ],
  search: {
    title: "GetAV",
    functionName: "searchVideos",
    params: [
      { name: "keyword", title: "番号 / 演员 / 关键词", type: "input" },
      { name: "page", title: "页码", type: "page" },
    ],
  },
  modules: [
    {
      id: "loadResource",
      title: "GetAV 画质线路",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
    {
      id: "user.getav.search",
      title: "搜索",
      description: "输入番号、演员或关键词",
      requiresWebView: false,
      type: "video",
      cacheDuration: 60,
      functionName: "searchVideos",
      params: [
        { name: "keyword", title: "番号 / 演员 / 关键词", type: "input", value: "" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.latest",
      title: "最新",
      description: "GetAV 最新收录",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "latest" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.hot",
      title: "热门",
      description: "GetAV 日 / 周 / 月热门",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadHot",
      params: [
        {
          name: "period",
          title: "热度周期",
          type: "enumeration",
          value: "daily",
          enumOptions: [
            { title: "今日热门", value: "daily" },
            { title: "本周热门", value: "weekly" },
            { title: "本月热门", value: "monthly" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.new",
      title: "新片上市",
      description: "GetAV 新片上市",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "new-releases" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.subtitle",
      title: "字幕影片",
      description: "GetAV 字幕影片",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "subtitle" },
        {
          name: "subtitleType",
          title: "字幕类型",
          type: "enumeration",
          value: "",
          enumOptions: [
            { title: "全部", value: "" },
            { title: "精校字幕", value: "refined" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.uncensored",
      title: "无码影片",
      description: "GetAV 无码影片",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "uncensored" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.censored",
      title: "有码影片",
      description: "GetAV 有码影片",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "censored" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.4k",
      title: "4K",
      description: "GetAV 4K 影片",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "4k" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "user.getav.ai",
      title: "AI 去码",
      description: "GetAV AI 去码影片",
      requiresWebView: false,
      type: "video",
      cacheDuration: 120,
      functionName: "loadList",
      params: [
        { name: "category", title: "分类", type: "constant", value: "ai" },
        { name: "page", title: "页码", type: "page" },
      ],
    },
  ],
};

var BASE = "https://getav.co";
var API = BASE + "/api";
var IMG = "https://static.worldstatic.com";
var UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var PAGE_LIMIT = 30;

function headers(kind) {
  return {
    "User-Agent": UA,
    Accept:
      kind === "html"
        ? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        : "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    Referer: BASE + "/zh",
  };
}

async function getJson(path, query) {
  var qs = [];
  if (query) {
    for (var key in query) {
      if (!Object.prototype.hasOwnProperty.call(query, key)) continue;
      var value = query[key];
      if (value === undefined || value === null || value === "") continue;
      qs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
    }
  }
  var url = API + path + (qs.length ? "?" + qs.join("&") : "");
  var response = await Widget.http.get(url, { headers: headers("json"), timeout: 15000 });
  var status = response && response.status;
  if (status === 404) throw new Error("GetAV 接口或内容不存在");
  if (status === 429) throw new Error("GetAV 请求过于频繁，请稍后再试");
  if (status && (status < 200 || status >= 300)) throw new Error("GetAV 接口返回 HTTP " + status);
  var data = response && response.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch (error) {
      throw new Error("GetAV 接口返回了非 JSON 内容");
    }
  }
  if (!data || data.success === false) {
    var info = data && (data.error || data.message);
    var text = info && (info.message || info);
    if (/未登录|unauthorized/i.test(String(text || ""))) throw new Error("GetAV 需要登录");
    throw new Error("GetAV 接口返回错误：" + String(text || "未知错误").slice(0, 120));
  }
  if (!data.data || typeof data.data !== "object") throw new Error("GetAV 接口缺少数据对象");
  return data.data;
}

function absImage(url) {
  var value = String(url || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return IMG + (value.charAt(0) === "/" ? "" : "/") + value;
}

// 封面现在统一由 static.worldstatic.com 提供；历史数据里偶有 AVIF，交给 wsrv 转 JPEG
function coverOf(movie) {
  var raw = (movie && (movie.localImg || movie.img || movie.posterUrl)) || "";
  var url = absImage(raw);
  if (!url) return "";
  if (/\.avif(\?|#|$)/i.test(url)) {
    return "https://wsrv.nl/?url=" + encodeURIComponent(url) + "&output=jpg&w=600";
  }
  return url;
}

function withImages(item, url) {
  if (!url) return item;
  item.coverUrl = url;
  item.posterPath = url;
  item.backdropPath = url;
  item.detailPoster = url;
  item.thumbnailUrl = url;
  return item;
}

function durationTextOf(movie) {
  var text = String((movie && movie.durationFormatted) || "").replace(/\.\d+$/, "");
  if (text) return text;
  var seconds = parseInt((movie && (movie.durationSeconds || movie.videoLength)) || "0", 10);
  if (!seconds) return "";
  var hours = Math.floor(seconds / 3600);
  var minutes = Math.floor((seconds % 3600) / 60);
  var rest = seconds % 60;
  var pad = function (n) {
    return n < 10 ? "0" + n : String(n);
  };
  return (hours ? pad(hours) + ":" : "") + pad(minutes) + ":" + pad(rest);
}

function titleOf(movie) {
  var code = String((movie && movie.id) || "").toUpperCase();
  var title = String((movie && movie.title) || "").trim();
  if (!code) return title;
  return title.toUpperCase().indexOf(code) === 0 ? title : code + " " + title;
}

function summaryOf(movie) {
  var bits = [];
  var date = String((movie && movie.date) || "").slice(0, 10);
  if (date) bits.push(date);
  var views = parseInt((movie && (movie.views || movie.viewCount)) || "0", 10);
  if (views > 0) bits.push((views >= 10000 ? (views / 10000).toFixed(1).replace(/\.0$/, "") + "万" : views) + "观看");
  var subtitles = Array.isArray(movie && movie.subtitles) ? movie.subtitles.length : 0;
  if (subtitles > 0) bits.push(subtitles + " 字幕");
  var rating = Number(movie && movie.rating);
  if (Number.isFinite(rating) && rating > 0) bits.push("评分 " + rating.toFixed(1));
  return bits.join(" · ");
}

function toItem(movie) {
  if (!movie || typeof movie !== "object") return null;
  var code = String(movie.id || "").trim();
  if (!code) return null;
  var title = titleOf(movie);
  if (!title) return null;
  var item = {
    id: code,
    type: "url",
    mediaType: "movie",
    title: title,
    link: BASE + "/zh/videos/" + code.toLowerCase(),
    description: summaryOf(movie) || title,
  };
  var poster = coverOf(movie);
  if (poster) withImages(item, poster);
  var releaseDate = String(movie.date || "").slice(0, 10);
  if (releaseDate) item.releaseDate = releaseDate;
  var duration = parseInt(movie.durationSeconds || movie.videoLength || "0", 10);
  if (duration > 0) item.duration = duration;
  var durationText = durationTextOf(movie);
  if (durationText) item.durationText = durationText;
  var rating = Number(movie.rating);
  if (Number.isFinite(rating) && rating > 0) item.rating = rating.toFixed(1);
  var preview = absImage(movie.previewVideoUrl);
  if (preview) item.previewUrl = preview;
  return item;
}

function toItems(movies) {
  var items = [];
  var seen = {};
  for (var i = 0; i < movies.length; i++) {
    var item = toItem(movies[i]);
    if (!item || seen[item.id]) continue;
    seen[item.id] = true;
    items.push(item);
  }
  return items;
}

async function fetchList(query) {
  var data = await getJson("/movies", query);
  if (!data || !Array.isArray(data.movies)) return [];
  return toItems(data.movies);
}

function pageOf(value) {
  var page = parseInt(value || "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

async function loadList(params) {
  params = params || {};
  var category = String(params.category || "latest").trim() || "latest";
  var query = { category: category, limit: PAGE_LIMIT, page: pageOf(params.page), locale: "zh" };
  if (params.subtitleType) query.subtitleType = params.subtitleType;
  return fetchList(query);
}

async function loadHot(params) {
  params = params || {};
  var period = String(params.period || "daily").trim();
  if (["daily", "weekly", "monthly"].indexOf(period) < 0) period = "daily";
  return fetchList({ category: "hot", sortBy: period, limit: PAGE_LIMIT, page: pageOf(params.page), locale: "zh" });
}

async function searchVideos(params) {
  params = params || {};
  var keyword = String(params.keyword || params.query || "").trim();
  if (!keyword) return [];
  var data = await getJson("/search", { q: keyword, page: pageOf(params.page) });
  if (!data || !Array.isArray(data.movies)) return [];
  return toItems(data.movies);
}

function codeOf(link) {
  var text = String(link || "");
  var match = text.match(/\/videos\/([A-Za-z0-9-]+)/i);
  if (match) return match[1].toUpperCase();
  match = text.match(/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)/);
  return match ? match[1].toUpperCase() : "";
}

// 站点把视频源分成 raw（原画）与 uc（AI 去码）两类，各含多档分辨率
function typeLabel(type) {
  var t = String(type || "").toLowerCase();
  var uc = /^uc/.test(t) || t.indexOf("cracked") >= 0;
  var res = /4k/.test(t)
    ? "4K"
    : /1080p|fhd/.test(t)
    ? "1080P"
    : /720p|hd/.test(t)
    ? "720P"
    : /480p|sd/.test(t)
    ? "480P"
    : /240p/.test(t)
    ? "240P"
    : "";
  return (uc ? "AI 去码" : "原画") + (res ? " " + res : "");
}

function resolutionRank(type) {
  var t = String(type || "").toLowerCase();
  if (/4k/.test(t)) return 2160;
  if (/1080p|fhd/.test(t)) return 1080;
  if (/720p|hd/.test(t)) return 720;
  if (/480p|sd/.test(t)) return 480;
  if (/240p/.test(t)) return 240;
  return 0;
}

function isUc(type) {
  var t = String(type || "").toLowerCase();
  return /^uc/.test(t) || t.indexOf("cracked") >= 0;
}

function httpUrl(value) {
  var url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

function collectSources(movie) {
  var sources = Array.isArray(movie && movie.videoSources) ? movie.videoSources : [];
  var out = [];
  var seen = {};
  for (var i = 0; i < sources.length; i++) {
    var source = sources[i];
    if (!source || source.source === "streamtape") continue;
    var url = httpUrl(source.url);
    if (!url || seen[url]) continue;
    seen[url] = true;
    out.push({
      type: String(source.type || ""),
      url: url,
      label: typeLabel(source.type),
      resolution: resolutionRank(source.type),
      uc: isUc(source.type),
    });
  }
  // 分辨率高的在前；同分辨率下 AI 去码优先（无码分类里就是它对应的片源）
  out.sort(function (a, b) {
    return b.resolution - a.resolution || (b.uc ? 1 : 0) - (a.uc ? 1 : 0);
  });
  return out;
}

function preferQuality(sources, quality) {
  var want = String(quality || "auto").toLowerCase();
  if (want === "auto" || !want) return sources;
  var matched = [];
  var rest = [];
  for (var i = 0; i < sources.length; i++) {
    (String(sources[i].type).toLowerCase().indexOf(want) >= 0 ? matched : rest).push(sources[i]);
  }
  return matched.concat(rest);
}

function streamHeaders() {
  return { "User-Agent": UA, Referer: BASE + "/zh" };
}

async function loadDetail(input) {
  var params = input && typeof input === "object" ? input : {};
  var link = typeof input === "string" ? input : String(params.link || params.url || params.id || "");
  var direct = httpUrl(link);
  if (direct && /\/deliveries\/|index\.txt|\.m3u8|\.mp4/i.test(direct)) {
    return {
      id: direct,
      type: "detail",
      mediaType: "movie",
      title: "播放",
      link: direct,
      videoUrl: direct,
      playerType: "app",
      customHeaders: streamHeaders(),
    };
  }

  var code = codeOf(link);
  if (!code) throw new Error("GetAV 影片编号无效");
  var movie = await getJson("/movies/" + encodeURIComponent(code));

  var item = toItem(movie) || { id: code, type: "detail", mediaType: "movie", title: code, link: link };
  var description = [];
  var plot = String(movie.plot || movie.description || "").trim();
  if (plot) description.push(plot);
  var meta = summaryOf(movie);
  if (meta) description.push(meta);
  var stars = (movie.stars || [])
    .map(function (star) {
      return star && (star.shareName || star.name);
    })
    .filter(Boolean);
  if (stars.length) description.push("女优: " + stars.join(" / "));
  var genres = (movie.genres || [])
    .map(function (genre) {
      return genre && genre.name;
    })
    .filter(Boolean);
  if (genres.length) description.push("类型: " + genres.join(" / "));

  item.type = "detail";
  item.mediaType = "movie";
  item.link = BASE + "/zh/videos/" + code.toLowerCase();
  item.description = description.join("\n\n") || item.title;
  item.playerType = "app";
  item.customHeaders = streamHeaders();

  var sources = collectSources(movie);
  if (sources.length) {
    item.videoUrl = sources[0].url;
    item.childItems = sources.map(function (source) {
      return {
        id: source.url,
        type: "url",
        mediaType: "movie",
        title: source.label,
        link: source.url,
        videoUrl: source.url,
      };
    });
  }
  return item;
}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var link = String(params.link || params.videoUrl || params.id || "");
  var direct = httpUrl(link);
  if (direct && /\/deliveries\/|index\.txt|\.m3u8|\.mp4/i.test(direct)) {
    return [
      {
        name: "原始线路",
        description: "GetAV HLS",
        url: direct,
        customHeaders: streamHeaders(),
        playerType: "app",
      },
    ];
  }
  var code = codeOf(link);
  if (!code) return [];
  var movie = await getJson("/movies/" + encodeURIComponent(code));
  var sources = preferQuality(collectSources(movie), params.quality || "auto");
  return sources.map(function (source, index) {
    return {
      name: source.label || "线路 " + (index + 1),
      description: (source.uc ? "AI 去码" : "原画") + " · GetAV",
      url: source.url,
      customHeaders: streamHeaders(),
      playerType: "app",
    };
  });
}
