/* 51吃瓜（ancient.rnwupyqtu.cc）· 首页 + 播放源
 *
 * 站点：Typecho + Mirages 主题 + DPlayer
 *   列表   /page/N/          每页 27 条，卡片 .post-card
 *   分类   /category/xxx/
 *   搜索   /search/关键词/
 *   详情   /archives/ID/     页面里直接给出 m3u8（带 auth_key 时效签名）
 *
 * 移植要点：没有加密通道、没有媒体改写，播放地址是标准 HLS，直接下发即可。
 * 站点域名会换，所以留了「站点地址」参数。
 */

var WidgetMetadata = {
  id: "hyj1817.gua51.home",
  title: "51吃瓜",
  description: "51吃瓜网：每日大赛、热门大瓜、网红黑料等分类，搜索、详情与 HLS 播放",
  author: "HYJ1817",
  icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
  site: "https://ancient.rnwupyqtu.cc",
  version: "1.0.0",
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
    {
      name: "site",
      title: "站点地址",
      type: "input",
      description: "换域名时改这里，默认 https://ancient.rnwupyqtu.cc",
    },
    { name: "cookie", title: "访问 Cookie（可选）", type: "input", description: "站点要求验证时填" },
  ],
  modules: [
    {
      id: "latest",
      title: "最新更新",
      functionName: "loadLatest",
      type: "video",
      cacheDuration: 600,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }],
    },
    {
      id: "categories",
      title: "分类",
      functionName: "loadCategory",
      type: "video",
      cacheDuration: 900,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "热门大瓜",
          enumOptions: [
            { title: "每日大赛", value: "每日大赛" },
            { title: "网黄合集", value: "网黄合集" },
            { title: "吃瓜榜单", value: "吃瓜榜单" },
            { title: "瓜友点播", value: "瓜友点播" },
            { title: "热门大瓜", value: "热门大瓜" },
            { title: "必看大瓜", value: "必看大瓜" },
            { title: "成人视频", value: "成人视频" },
            { title: "伦理道德", value: "伦理道德" },
            { title: "国产视频", value: "国产视频" },
            { title: "探花精选", value: "探花精选" },
            { title: "学生校园", value: "学生校园" },
            { title: "网红黑料", value: "网红黑料" },
            { title: "骚男骚女", value: "骚男骚女" },
            { title: "明星爆料", value: "明星爆料" },
          ],
        },
        { name: "page", title: "页码", type: "page", value: "1" },
      ],
    },
    {
      id: "loadResource",
      title: "51吃瓜 播放线路",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
  ],
  search: {
    title: "51吃瓜 搜索",
    functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" },
    ],
  },
};

/* ============================== 基础工具 ============================== */

var GUA_DEFAULT_SITE = "https://ancient.rnwupyqtu.cc";
var GUA_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15";

/* 分类标题 -> 站点 slug；宿主可能传标题也可能传 slug，两种都认 */
var GUA_CATEGORIES = {
  "每日大赛": "mrds",
  "网黄合集": "whhj",
  "吃瓜榜单": "mrdg",
  "瓜友点播": "qghj",
  "热门大瓜": "rdsj",
  "必看大瓜": "bkdg",
  "成人视频": "ysyl",
  "伦理道德": "lldd",
  "国产视频": "gcjq",
  "探花精选": "thjx",
  "学生校园": "xsxy",
  "网红黑料": "whhl",
  "骚男骚女": "snsn",
  "明星爆料": "whmx",
};

function guaSite(params) {
  var value = String((params && params.site) || "").trim();
  if (/^https?:\/\//i.test(value)) return value.replace(/\/+$/, "");
  return GUA_DEFAULT_SITE;
}
function guaPage(params) {
  var page = parseInt((params && params.page), 10);
  return page > 0 ? page : 1;
}
function guaClean(text, max) {
  var value = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  return max ? value.slice(0, max) : value;
}
/** 站点把 m3u8 写在 JSON 里，斜杠是转义的，先还原再匹配 */
function guaUnescape(html) {
  return String(html || "").replace(/\\\//g, "/");
}
function guaAbs(url, base) {
  var value = String(url || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.indexOf("//") === 0) return "https:" + value;
  var origin = /^(https?:\/\/[^/?#]+)/i.exec(base || GUA_DEFAULT_SITE);
  var root = origin ? origin[1] : GUA_DEFAULT_SITE;
  if (value.charAt(0) === "/") return root + value;
  return root + "/" + value;
}
function guaHeaders(params) {
  var headers = { "User-Agent": GUA_UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" };
  var cookie = String((params && params.cookie) || "").replace(/[\r\n]/g, "");
  if (cookie) headers.Cookie = cookie;
  return headers;
}
function guaNotice(message) {
  return [
    {
      id: "gua51-notice",
      type: "video",
      title: "51吃瓜：" + guaClean(message, 80),
      seriesName: "51吃瓜",
      mediaType: "tv",
      description: "只是提示，点开没有内容；修好后刷新即可恢复",
      link: "gua51-notice",
    },
  ];
}
function guaLog(message) {
  console.log("FW gua51: " + message);
}

/* ============================== 链接编解码 ============================== */

function guaMakeLink(id, ep) {
  return ep ? "gua51:" + id + "-" + ep : "gua51:" + id;
}
function guaParseLink(link) {
  var text = String(link || "");
  if (/%3A/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) {}
  }
  var match = /^gua51:([0-9]{1,12})(?:-([0-9]{1,4}))?$/.exec(text.trim());
  if (!match) return null;
  return { id: match[1], ep: match[2] ? parseInt(match[2], 10) : 0 };
}

/* ============================== 抓取与解析 ============================== */

async function guaFetch(url, params) {
  var response = await Widget.http.get(url, { headers: guaHeaders(params), timeout: 18000 });
  var status = Number((response && (response.status || response.statusCode)) || 200);
  var body = response && (typeof response.data === "string" ? response.data : response.body) || "";
  if (status === 403 || status === 429) throw new Error("站点风控拦截（HTTP " + status + "），换个节点或稍后重试");
  if (status >= 400) throw new Error("站点返回 HTTP " + status);
  if (!body || body.length < 2000) throw new Error("页面内容为空");
  return body;
}

/** 列表页 -> 条目数组 */
function guaParseList(html) {
  var $ = Widget.html.load(html || "");
  var items = [];
  var seen = {};

  $(".post-card").each(function (index, element) {
    var $card = $(element);
    var $link = $card.closest("a[href]");
    var href = $link.attr("href") || $card.find("a[href]").first().attr("href") || "";
    var match = /\/archives\/([0-9]{1,12})\/?/.exec(href);
    if (!match) return;
    var id = match[1];
    if (seen[id]) return;

    var title = guaClean($card.find(".post-card-title").first().text() || $card.find("h2").first().text(), 200);
    if (!title) return;
    seen[id] = true;

    var cover =
      $card.find(".blog-background").first().attr("x-bg-loader-url") ||
      $card.find(".blog-background").first().attr("data-bg-loader-url") ||
      "";
    if (!cover) cover = $card.find("img").first().attr("data-src") || $card.find("img").first().attr("src") || "";

    var item = {
      id: guaMakeLink(id),
      type: "video",
      title: title,
      seriesName: title,
      mediaType: "tv",
      link: guaMakeLink(id),
    };
    if (cover) {
      item.posterPath = guaAbs(cover, GUA_DEFAULT_SITE);
      item.backdropPath = item.posterPath;
    }
    var meta = guaClean($card.find(".post-card-meta").first().text(), 60);
    if (meta) item.description = meta;
    items.push(item);
  });

  return items;
}

/** 详情页 -> 标题/封面/简介/m3u8 列表 */
function guaParseDetail(html) {
  var $ = Widget.html.load(html || "");
  var raw = guaUnescape(html);

  var title =
    guaClean($(".post-card-title").first().text(), 200) ||
    guaClean($("h1").first().text(), 200) ||
    guaClean($("title").text().split("|")[0], 200);

  var cover =
    $(".blog-background").first().attr("x-bg-loader-url") || $(".post-card").first().attr("data-bg") || "";
  if (!cover) cover = $("meta[property='og:image']").attr("content") || $(".post-content img").first().attr("src") || "";

  var summary = guaClean($(".post-content").first().text() || $("article").first().text(), 800);

  // 播放地址：页面里可能有多条（主线路 / 备用），按出现顺序去重
  var urls = [];
  var regex = /https?:\/\/[^"'\s\\<>]+?\.m3u8[^"'\s\\<>]*/gi;
  var match;
  while ((match = regex.exec(raw))) {
    var url = match[0].replace(/&amp;/g, "&");
    if (urls.indexOf(url) < 0) urls.push(url);
    if (urls.length >= 6) break;
  }

  return { title: title, cover: cover, summary: summary, urls: urls };
}

/* ============================== 对外函数 ============================== */

async function guaListPage(url, params) {
  var html = await guaFetch(url, params);
  return guaParseList(html);
}

async function loadLatest(params) {
  var site = guaSite(params);
  var page = guaPage(params);
  var url = site + (page > 1 ? "/page/" + page + "/" : "/");
  try {
    var items = await guaListPage(url, params);
    if (!items.length) return guaNotice("首页没解析到内容，站点结构可能变了");
    return items;
  } catch (error) {
    guaLog("首页失败 - " + ((error && error.message) || error));
    return guaNotice((error && error.message) || "未知错误");
  }
}

async function loadCategory(params) {
  var site = guaSite(params);
  var page = guaPage(params);
  var raw = String((params && params.category) || "").trim() || "热门大瓜";
  var slug = GUA_CATEGORIES[raw];
  if (!slug) {
    // 宿主也可能直接传 slug
    for (var key in GUA_CATEGORIES) {
      if (GUA_CATEGORIES[key] === raw) { slug = raw; break; }
    }
  }
  if (!slug) return guaNotice("未知分类：" + raw);
  var url = site + "/category/" + slug + "/" + (page > 1 ? "page/" + page + "/" : "");
  try {
    var items = await guaListPage(url, params);
    if (!items.length) return guaNotice("「" + raw + "」这一页没有内容");
    return items;
  } catch (error) {
    guaLog("分类 " + raw + " 失败 - " + ((error && error.message) || error));
    return guaNotice((error && error.message) || "未知错误");
  }
}

async function search(params) {
  var keyword = guaClean(params && params.keyword, 60);
  if (!keyword) return [];
  var site = guaSite(params);
  var page = guaPage(params);
  var url = site + "/search/" + encodeURIComponent(keyword) + "/" + (page > 1 ? "page/" + page + "/" : "");
  try {
    return await guaListPage(url, params);
  } catch (error) {
    guaLog("搜索失败 - " + ((error && error.message) || error));
    return guaNotice((error && error.message) || "未知错误");
  }
}

async function loadDetail(input) {
  var link = typeof input === "string" ? input : (input && (input.link || input.id || input.url)) || "";
  var parsed = guaParseLink(link);
  if (!parsed) return null;
  var params = input && typeof input === "object" && (input.site || input.cookie) ? input : {};
  var site = guaSite(params);

  try {
    var html = await guaFetch(site + "/archives/" + parsed.id + "/", params);
    var detail = guaParseDetail(html);
    var title = detail.title || ("51吃瓜 " + parsed.id);

    var episodeItems = [];
    if (detail.urls.length <= 1) {
      episodeItems.push({
        id: guaMakeLink(parsed.id, 1),
        type: "url",
        title: title,
        seriesName: title,
        episodeName: "正片",
        episode: 1,
        mediaType: "tv",
        link: guaMakeLink(parsed.id, 1),
      });
    } else {
      for (var i = 0; i < detail.urls.length; i++) {
        var name = "线路 " + (i + 1);
        episodeItems.push({
          id: guaMakeLink(parsed.id, i + 1),
          type: "url",
          title: title + " · " + name,
          seriesName: title,
          episodeName: name,
          episode: i + 1,
          mediaType: "tv",
          link: guaMakeLink(parsed.id, i + 1),
        });
      }
    }

    var result = {
      id: guaMakeLink(parsed.id),
      type: "url",
      title: title,
      seriesName: title,
      mediaType: "tv",
      episodeItems: episodeItems,
      link: guaMakeLink(parsed.id),
    };
    if (detail.cover) {
      result.posterPath = guaAbs(detail.cover, site);
      result.backdropPath = result.posterPath;
    }
    if (detail.summary) result.description = detail.summary;
    return result;
  } catch (error) {
    guaLog("详情失败 - " + ((error && error.message) || error));
    return null;
  }
}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var parsed = guaParseLink(params.link || params.url || params.id);
  if (!parsed) {
    guaLog("播放参数无效，请重新打开详情");
    return [];
  }
  var site = guaSite(params);

  try {
    var html = await guaFetch(site + "/archives/" + parsed.id + "/", params);
    var detail = guaParseDetail(html);
    if (!detail.urls.length) {
      guaLog("详情页没有找到 m3u8");
      return [];
    }

    // 详情页按顺序给出线路；ep 对应第几条
    var index = parsed.ep > 0 ? parsed.ep - 1 : 0;
    var url = detail.urls[index] || detail.urls[0];
    var output = [
      {
        name: "51吃瓜 · 线路 " + (index + 1),
        description: "HLS",
        url: url,
        customHeaders: { "User-Agent": GUA_UA, Referer: site + "/" },
        playerType: "app",
      },
    ];
    // 其余线路作为备用追加
    for (var i = 0; i < detail.urls.length; i++) {
      if (i === index) continue;
      output.push({
        name: "51吃瓜 · 线路 " + (i + 1),
        description: "HLS",
        url: detail.urls[i],
        customHeaders: { "User-Agent": GUA_UA, Referer: site + "/" },
        playerType: "app",
      });
    }
    return output;
  } catch (error) {
    guaLog("播放失败 - " + ((error && error.message) || error));
    return [];
  }
}
