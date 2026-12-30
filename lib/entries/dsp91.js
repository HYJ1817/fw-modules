/* 91短视频（WeBox 插件移植）· 入口层
 * 本文件不单独使用：由 scripts/build-dsp91.js 把 lib/webox-kit.js 与
 * lib/vendor/dsp91-core.js（WeBox 插件原文，逐字保留）拼在本文件之后，生成 widgets/dsp91.js。
 *
 * 上游插件走加密 PWA 接口（POST /pwa.php，AES-256-CFB128 信封 + md5(sha256) 签名），
 * 封面是 AES-128-CBC 密文。Forward 没有 WebCrypto，所以桥接层用 lib/webox-kit.js
 * 里的纯 JS 实现补齐 ctx.crypto / atob / TextEncoder 等运行时，再把卡片与详情映射成 Forward 结构。
 */

var DSP91_PLUGIN = null;
var WeBox = {
  define: function (options) {
    DSP91_PLUGIN = options;
  },
};

WidgetMetadata = {
  id: "hyj1817.dsp91.home",
  title: "91短视频",
  description: "91短视频：推荐、热点、原创、短剧等分类，搜索、详情与 HLS 播放（WeBox 插件移植）",
  author: "HYJ1817",
  icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
  site: "https://api4.cdpebyuwy.cc",
  version: "1.0.2",
  requiredVersion: "0.0.2",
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
    { name: "host", title: "接口地址（可选）", type: "input", description: "留空用默认 https://api4.cdpebyuwy.cc/，不可达时自动轮换备用主机" },
    { name: "oauthId", title: "身份 ID（oauth_id）", type: "input", description: "必须是服务端存在的数字用户 id，默认 1 为游客身份" },
    {
      name: "searchScope",
      title: "搜索范围",
      type: "enumeration",
      value: "short",
      enumOptions: [
        { title: "短视频", value: "short" },
        { title: "长视频", value: "long" },
      ],
    },
    {
      name: "cover",
      title: "封面",
      type: "enumeration",
      value: "first3",
      enumOptions: [
        { title: "只解前 3 条（默认，约慢 0.5 秒）", value: "first3" },
        { title: "全部（列表可能慢几秒）", value: "all" },
        { title: "不显示（封面是 AES 密文，解密要逐张算）", value: "off" },
      ],
    },
  ],
  modules: [
    {
      id: "home",
      title: "推荐",
      functionName: "loadHome",
      type: "video",
      cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }],
    },
    {
      id: "categories",
      title: "分类",
      functionName: "loadCategory",
      type: "video",
      cacheDuration: 600,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "nav:6",
          enumOptions: [
            { title: "热点", value: "nav:6" },
            { title: "原创", value: "nav:2" },
            { title: "最新", value: "nav:4" },
            { title: "乱伦", value: "nav:13" },
            { title: "黑料", value: "nav:29" },
            { title: "自制", value: "nav:10" },
            { title: "网黄", value: "nav:11" },
            { title: "传媒", value: "nav:3" },
            { title: "偷拍", value: "nav:15" },
            { title: "SM", value: "nav:16" },
            { title: "日本", value: "nav:9" },
            { title: "女优", value: "nav:30" },
            { title: "海外", value: "nav:21" },
            { title: "短剧", value: "drama" },
          ],
        },
        { name: "page", title: "页码", type: "page", value: "1" },
      ],
    },
    {
      id: "loadResource",
      title: "91短视频 播放线路",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
  ],
  search: {
    title: "91短视频 搜索",
    functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" },
    ],
  },
};

/* ============================ 运行时桥接 ============================ */

function dpSettings(params) {
  params = params || {};
  return {
    host: String(params.host || ""),
    oauthId: String(params.oauthId === undefined || params.oauthId === null || params.oauthId === "" ? "1" : params.oauthId),
    searchScope: String(params.searchScope || "short"),
    diag: params.diag !== false,
    posterMode: "url",
    imgKey: "",
    imgIv: "",
    imgPadding: "pkcs7",
  };
}

function dpCtx(params) {
  var settings = dpSettings(params);
  return {
    settings: settings,
    url: { origin: wkOrigin },
    crypto: wkCrypto,
    signal: { throwIfAborted: function () {} },
    fail: function (code, message) {
      var error = new Error(message || code || "请求失败");
      error.code = code;
      throw error;
    },
    log: function (level, message) {
      try { console.log("FW dsp91 " + (level || "info") + ": " + (message || "")); } catch (_) {}
    },
    http: {
      post: async function (url, options) {
        options = options || {};
        var headers = {};
        for (var key in options.headers || {}) {
          if (Object.prototype.hasOwnProperty.call(options.headers, key)) headers[key] = options.headers[key];
        }
        var response = typeof Widget.http.request === "function"
          ? await Widget.http.request({ url: url, method: "POST", data: options.text, headers: headers, timeout: 15 })
          : await Widget.http.post(url, options.text, { headers: headers });
        var data = response && response.data !== undefined ? response.data : response;
        if (data !== undefined && data !== null && typeof data !== "string") data = JSON.stringify(data);
        return {
          status: Number(response && (response.status || response.statusCode)) || 200,
          headers: (response && response.headers) || {},
          url: url,
          data: data === undefined || data === null ? "" : data,
        };
      },
    },
  };
}

/* ============================ 链接编解码 ============================ */

function dpMakeLink(contentId, groupId, episodeId) {
  return groupId && episodeId ? "dsp91:" + contentId + ":" + groupId + ":" + episodeId : "dsp91:" + contentId;
}

function dpParseLink(link) {
  var text = String(link || "");
  if (/%3A/i.test(text)) { try { text = decodeURIComponent(text); } catch (_) {} }
  var match = /^dsp91:(d1[A-Za-z0-9_-]+)(?::([^:]+):([^:]+))?$/.exec(text.trim());
  if (!match) return null;
  return { contentId: match[1], groupId: match[2] || "", episodeId: match[3] || "" };
}

/* ============================ 映射到 Forward ============================ */

function dpPageOf(params) {
  var page = parseInt((params || {}).page, 10);
  return page > 0 ? page : 1;
}

function dpNotice(message) {
  return [{
    id: "dsp91:notice",
    type: "video",
    title: "91短视频：" + String(message || "请求失败").slice(0, 100),
    seriesName: "91短视频",
    description: "只是提示，点开没有内容；修好后刷新即可恢复。",
    mediaType: "tv",
    link: "dsp91:notice",
  }];
}

function dpCardToItem(card) {
  var link = dpMakeLink(card.id);
  var item = {
    id: link,
    type: "video",
    title: card.title,
    seriesName: card.title,
    mediaType: "tv",
    link: link,
  };
  if (card.subtitle) item.description = card.subtitle;
  if (card.poster && card.poster.url) item.posterPath = card.poster.url;
  return item;
}

function dpCoverSpec(poster) {
  var decode = poster && poster.decode;
  if (!decode || String(decode.algorithm || "").toLowerCase() !== "aes-cbc") return null;
  return { key: String(decode.key || "").toLowerCase(), iv: String(decode.iv || "").toLowerCase(), padding: decode.padding || "pkcs7" };
}

function dpCoverMode(params) {
  var mode = String((params && params.cover) || "first3");
  if (mode === "all") return "all";
  if (mode === "off") return "off";
  return "first3";
}

/** 把列表前 N 条的密文封面解成 data URI；其余不显示 */
async function dpAttachCovers(items, cards, params) {
  var mode = dpCoverMode(params), limit = mode === "all" ? 24 : mode === "off" ? 0 : 3;
  var jobs = [];
  for (var i = 0; i < items.length; i++) {
    if (i >= limit) { delete items[i].posterPath; delete items[i].backdropPath; continue; }
    var spec = dpCoverSpec(cards[i] && cards[i].poster);
    if (!spec) { delete items[i].posterPath; delete items[i].backdropPath; continue; }
    jobs.push((function (item, spec) {
      return wkCoverDataUri(item.posterPath, spec.key, spec.iv, "", spec.padding).then(function (uri) {
        if (uri) { item.posterPath = uri; item.backdropPath = uri; }
        else { delete item.posterPath; delete item.backdropPath; }
      });
    })(items[i], spec));
  }
  if (jobs.length) await Promise.all(jobs);
  return items;
}

async function dpMapCards(cards, params) {
  var items = [], matched = [];
  for (var i = 0; i < cards.length; i++) {
    if (!cards[i] || !cards[i].id || !cards[i].title) continue;
    items.push(dpCardToItem(cards[i]));
    matched.push(cards[i]);
  }
  if (items.length) await dpAttachCovers(items, matched, params);
  return items;
}

/* ============================ 对外函数 ============================ */

async function loadHome(params) {
  try {
    var ctx = dpCtx(params), page = dpPageOf(params);
    var result = await DSP91_PLUGIN.list(ctx, { filters: { category: "home" }, cursor: page > 1 ? String(page) : null });
    var items = await dpMapCards((result && result.items) || [], params);
    if (!items.length) return dpNotice("推荐页没有返回内容，稍后再试");
    return items;
  } catch (error) {
    console.log("FW dsp91 推荐失败: " + ((error && error.message) || error));
    return dpNotice((error && error.message) || "未知错误");
  }
}

async function loadCategory(params) {
  var category = String((params && params.category) || "nav:6").trim() || "nav:6";
  if (category === "home") category = "home";
  try {
    var ctx = dpCtx(params), page = dpPageOf(params);
    var result = await DSP91_PLUGIN.list(ctx, { filters: { category: category }, cursor: page > 1 ? String(page) : null });
    var items = await dpMapCards((result && result.items) || [], params);
    if (!items.length) return dpNotice("这个分类这一页没有内容");
    return items;
  } catch (error) {
    console.log("FW dsp91 分类 " + category + " 失败: " + ((error && error.message) || error));
    return dpNotice((error && error.message) || "未知错误");
  }
}

async function search(params) {
  var keyword = String((params && params.keyword) || "").trim();
  if (!keyword) return [];
  try {
    var ctx = dpCtx(params), page = dpPageOf(params);
    var result = await DSP91_PLUGIN.search(ctx, { query: keyword, cursor: page > 1 ? String(page) : null });
    return await dpMapCards((result && result.items) || [], params);
  } catch (error) {
    console.log("FW dsp91 搜索失败: " + ((error && error.message) || error));
    return dpNotice((error && error.message) || "未知错误");
  }
}

async function loadDetail(input) {
  var link = typeof input === "string" ? input : (input && (input.link || input.id || input.url)) || "";
  var parsed = dpParseLink(link);
  if (!parsed) return null;
  var params = (input && typeof input === "object" && input.host) ? input : {};
  var ctx = dpCtx(params);
  try {
    var detail = await DSP91_PLUGIN.detail(ctx, { id: parsed.contentId });
    if (!detail) return null;
    var title = detail.title || "91短视频";
    var groups = detail.groups || [], episodeItems = [], index = 0;
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g], episodes = group.episodes || [];
      for (var e = 0; e < episodes.length; e++) {
        index++;
        var itemLink = dpMakeLink(parsed.contentId, group.id, episodes[e].id);
        var name = episodes[e].name || ("正片");
        episodeItems.push({
          id: itemLink,
          type: "url",
          title: title + " · " + name,
          seriesName: title,
          episodeName: name,
          episode: index,
          mediaType: "tv",
          link: itemLink,
        });
      }
    }
    var result = {
      id: dpMakeLink(parsed.contentId),
      type: "url",
      title: title,
      seriesName: title,
      mediaType: detail.kind === "series" ? "tv" : "movie",
      episodeItems: episodeItems,
      link: dpMakeLink(parsed.contentId),
    };
    if (detail.subtitle) result.description = detail.subtitle + (detail.summary ? "\n" + detail.summary : "");
    else if (detail.summary) result.description = detail.summary;
    var spec = dpCoverSpec(detail.poster);
    if (spec && dpCoverMode(params) !== "off" && detail.poster.url) {
      var uri = await wkCoverDataUri(detail.poster.url, spec.key, spec.iv, "", spec.padding);
      if (uri) { result.posterPath = uri; result.backdropPath = uri; }
    }
    return result;
  } catch (error) {
    console.log("FW dsp91 详情失败: " + ((error && error.message) || error));
    return null;
  }
}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var parsed = dpParseLink(params.link || params.url || params.id);
  if (!parsed || !parsed.groupId || !parsed.episodeId) {
    console.log("FW dsp91 播放参数无效，请重新打开详情");
    return [];
  }
  var ctx = dpCtx(params);
  try {
    var result = await DSP91_PLUGIN.play(ctx, {
      contentId: parsed.contentId,
      groupId: parsed.groupId,
      episodeId: parsed.episodeId,
    });
    var sources = (result && result.sources) || [], output = [];
    for (var i = 0; i < sources.length; i++) {
      var source = sources[i];
      if (!source || !/^https?:\/\//i.test(String(source.url || ""))) continue;
      output.push({
        name: "91短视频 · " + (source.name || ("线路" + (output.length + 1))),
        description: /mpegurl/i.test(String(source.mime || "")) ? "HLS" : "视频",
        url: source.url,
        customHeaders: source.headers || {},
        playerType: "app",
      });
    }
    if (!output.length) console.log("FW dsp91 没有解析到可播放线路");
    return output;
  } catch (error) {
    console.log("FW dsp91 播放失败: " + ((error && error.message) || error));
    return [];
  }
}
