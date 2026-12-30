/* 91AV（WeBox 插件移植）· 入口层
 * 本文件不单独使用：由 scripts/build-av91.js 把 lib/webox-kit.js 与
 * lib/vendor/av91-core.js（WeBox 插件原文，逐字保留）拼在本文件之后，生成 widgets/av91.js。
 *
 * 上游插件走加密 PWA 接口（POST /api.php，AES-256-CBC 信封 + md5(sha256) 签名），
 * 封面是 AES-128-CBC 密文。Forward 没有 WebCrypto，所以桥接层用 lib/webox-kit.js
 * 里的纯 JS 实现补齐 ctx.crypto / atob / TextEncoder 等运行时，再把卡片与详情映射成 Forward 结构。
 */

var AV91_PLUGIN = null;
var WeBox = {
  define: function (options) {
    AV91_PLUGIN = options;
  },
};

WidgetMetadata = {
  id: "hyj1817.av91.home",
  title: "91AV",
  description: "91AV：最新创作、热门影片、VIP 专区、中文字幕、各传媒等 14 个分类，搜索、详情与 HLS 播放（WeBox 插件移植）",
  author: "HYJ1817",
  icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
  site: "https://api3.lmqtqhiho.cc",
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
    { name: "host", title: "接口地址（可选）", type: "input", description: "留空用默认 https://api3.lmqtqhiho.cc/" },
    { name: "oauthId", title: "身份 ID（可选）", type: "input", description: "留空使用内置游客身份；填错会导致「服务器异常」" },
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
      id: "latest",
      title: "最新创作",
      functionName: "loadLatest",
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
          value: "10",
          enumOptions: [
            { title: "最新创作", value: "10" },
            { title: "热门影片", value: "14" },
            { title: "VIP专区", value: "17" },
            { title: "暗网猎奇", value: "20" },
            { title: "最新上市", value: "24" },
            { title: "日本热门", value: "25" },
            { title: "东京热无码", value: "23" },
            { title: "无码一本道", value: "29" },
            { title: "无码流出", value: "30" },
            { title: "中文字幕", value: "31" },
            { title: "果冻传媒", value: "4" },
            { title: "91制片厂", value: "5" },
            { title: "扣扣传媒", value: "12" },
            { title: "禁漫天堂", value: "34" },
          ],
        },
        { name: "page", title: "页码", type: "page", value: "1" },
      ],
    },
    {
      id: "loadResource",
      title: "91AV 播放线路",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
  ],
  search: {
    title: "91AV 搜索",
    functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" },
    ],
  },
};

/* ============================ 运行时桥接 ============================ */

function avSettings(params) {
  params = params || {};
  return {
    host: String(params.host || ""),
    oauthId: String(params.oauthId || ""),
    diag: params.diag !== false,
    posterMode: "url",
    imgKey: "",
    imgIv: "",
    imgPadding: "pkcs7",
  };
}

function avCtx(params) {
  var settings = avSettings(params);
  return {
    settings: settings,
    capabilities: { imageDecoder: true, imageHeaders: true },
    url: { origin: wkOrigin },
    crypto: wkCrypto,
    signal: { throwIfAborted: function () {} },
    fail: function (code, message) {
      var error = new Error(message || code || "请求失败");
      error.code = code;
      throw error;
    },
    log: function (level, message) {
      try { console.log("FW av91 " + (level || "info") + ": " + (message || "")); } catch (_) {}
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

function avMakeLink(contentId, groupId, episodeId) {
  return groupId && episodeId ? "av91:" + contentId + ":" + groupId + ":" + episodeId : "av91:" + contentId;
}

function avParseLink(link) {
  var text = String(link || "");
  if (/%3A/i.test(text)) { try { text = decodeURIComponent(text); } catch (_) {} }
  var match = /^av91:(a1[A-Za-z0-9_-]+)(?::([^:]+):([^:]+))?$/.exec(text.trim());
  if (!match) return null;
  return { contentId: match[1], groupId: match[2] || "", episodeId: match[3] || "" };
}

/* ============================ 映射到 Forward ============================ */

function avPageOf(params) {
  var page = parseInt((params || {}).page, 10);
  return page > 0 ? page : 1;
}

function avNotice(message) {
  return [{
    id: "av91:notice",
    type: "video",
    title: "91AV：" + String(message || "请求失败").slice(0, 100),
    seriesName: "91AV",
    description: "只是提示，点开没有内容；修好后刷新即可恢复。",
    mediaType: "tv",
    link: "av91:notice",
  }];
}

function avCardToItem(card) {
  var link = avMakeLink(card.id);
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

function avCoverSpec(poster) {
  var decode = poster && poster.decode;
  if (!decode || String(decode.algorithm || "").toLowerCase() !== "aes-cbc") return null;
  return { key: String(decode.key || "").toLowerCase(), iv: String(decode.iv || "").toLowerCase(), padding: decode.padding || "pkcs7" };
}

function avCoverMode(params) {
  var mode = String((params && params.cover) || "first3");
  if (mode === "all") return "all";
  if (mode === "off") return "off";
  return "first3";
}

/** 把列表前 N 条的密文封面解成 data URI；其余不显示 */
async function avAttachCovers(items, cards, params) {
  var mode = avCoverMode(params), limit = mode === "all" ? 24 : mode === "off" ? 0 : 3;
  var jobs = [];
  for (var i = 0; i < items.length; i++) {
    if (i >= limit) { delete items[i].posterPath; delete items[i].backdropPath; continue; }
    var spec = avCoverSpec(cards[i] && cards[i].poster);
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

async function avMapCards(cards, params) {
  var items = [], matched = [];
  for (var i = 0; i < cards.length; i++) {
    if (!cards[i] || !cards[i].id || !cards[i].title) continue;
    items.push(avCardToItem(cards[i]));
    matched.push(cards[i]);
  }
  if (items.length) await avAttachCovers(items, matched, params);
  return items;
}

/* ============================ 对外函数 ============================ */

async function loadLatest(params) {
  try {
    var ctx = avCtx(params), page = avPageOf(params);
    var result = await AV91_PLUGIN.list(ctx, { filters: { category: "10" }, cursor: page > 1 ? String(page) : null });
    var items = await avMapCards((result && result.items) || [], params);
    if (!items.length) return avNotice("最新创作没有返回内容，稍后再试");
    return items;
  } catch (error) {
    console.log("FW av91 最新失败: " + ((error && error.message) || error));
    return avNotice((error && error.message) || "未知错误");
  }
}

async function loadCategory(params) {
  var category = String((params && params.category) || "10").trim() || "10";
  try {
    var ctx = avCtx(params), page = avPageOf(params);
    var result = await AV91_PLUGIN.list(ctx, { filters: { category: category }, cursor: page > 1 ? String(page) : null });
    var items = await avMapCards((result && result.items) || [], params);
    if (!items.length) return avNotice("这个分类这一页没有内容");
    return items;
  } catch (error) {
    console.log("FW av91 分类 " + category + " 失败: " + ((error && error.message) || error));
    return avNotice((error && error.message) || "未知错误");
  }
}

async function search(params) {
  var keyword = String((params && params.keyword) || "").trim();
  if (!keyword) return [];
  try {
    var ctx = avCtx(params), page = avPageOf(params);
    var result = await AV91_PLUGIN.search(ctx, { query: keyword, cursor: page > 1 ? String(page) : null });
    return await avMapCards((result && result.items) || [], params);
  } catch (error) {
    console.log("FW av91 搜索失败: " + ((error && error.message) || error));
    return avNotice((error && error.message) || "未知错误");
  }
}

async function loadDetail(input) {
  var link = typeof input === "string" ? input : (input && (input.link || input.id || input.url)) || "";
  var parsed = avParseLink(link);
  if (!parsed) return null;
  var params = (input && typeof input === "object" && input.host) ? input : {};
  var ctx = avCtx(params);
  try {
    var detail = await AV91_PLUGIN.detail(ctx, { id: parsed.contentId });
    if (!detail) return null;
    var title = detail.title || "91AV";
    var groups = detail.groups || [], episodeItems = [], index = 0;
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g], episodes = group.episodes || [];
      for (var e = 0; e < episodes.length; e++) {
        index++;
        var itemLink = avMakeLink(parsed.contentId, group.id, episodes[e].id);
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
      id: avMakeLink(parsed.contentId),
      type: "url",
      title: title,
      seriesName: title,
      mediaType: "movie",
      episodeItems: episodeItems,
      link: avMakeLink(parsed.contentId),
    };
    if (detail.subtitle) result.description = detail.subtitle + (detail.summary ? "\n" + detail.summary : "");
    else if (detail.summary) result.description = detail.summary;
    var spec = avCoverSpec(detail.poster);
    if (spec && avCoverMode(params) !== "off" && detail.poster && detail.poster.url) {
      var uri = await wkCoverDataUri(detail.poster.url, spec.key, spec.iv, "", spec.padding);
      if (uri) { result.posterPath = uri; result.backdropPath = uri; }
    }
    return result;
  } catch (error) {
    console.log("FW av91 详情失败: " + ((error && error.message) || error));
    return null;
  }
}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var parsed = avParseLink(params.link || params.url || params.id);
  if (!parsed || !parsed.groupId || !parsed.episodeId) {
    console.log("FW av91 播放参数无效，请重新打开详情");
    return [];
  }
  var ctx = avCtx(params);
  try {
    var result = await AV91_PLUGIN.play(ctx, {
      contentId: parsed.contentId,
      groupId: parsed.groupId,
      episodeId: parsed.episodeId,
    });
    var sources = (result && result.sources) || [], output = [];
    for (var i = 0; i < sources.length; i++) {
      var source = sources[i];
      if (!source || !/^https?:\/\//i.test(String(source.url || ""))) continue;
      output.push({
        name: "91AV · " + (source.name || ("线路" + (output.length + 1))),
        description: /mpegurl/i.test(String(source.mime || "")) ? "HLS" : "视频",
        url: source.url,
        customHeaders: source.headers || {},
        playerType: "app",
      });
    }
    if (!output.length) console.log("FW av91 没有解析到可播放线路");
    return output;
  } catch (error) {
    console.log("FW av91 播放失败: " + ((error && error.message) || error));
    return [];
  }
}
