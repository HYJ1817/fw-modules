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
  version: "1.1.0",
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
    {
      name: "cover",
      title: "封面",
      type: "enumeration",
      value: "off",
      enumOptions: [
        { title: "不显示（默认：封面是 AES 密文，解密要逐张算，会拖慢列表）", value: "off" },
        { title: "只解前 3 条（约慢 3~5 秒）", value: "first3" },
        { title: "全部（列表可能慢十几秒）", value: "all" },
      ],
    },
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
    // 只在确实没有背景图时才退到卡片首图，并排除主题自带的小图标
    if (!cover) {
      var $img = $card.find("img").first();
      var guess = $img.attr("data-src") || $img.attr("src") || "";
      if (guess && !/\/themes\/|@[23]x\.|\/images\//i.test(guess)) cover = guess;
    }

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

/* ===== 51吃瓜封面解密（AES-128-CBC）=====
 * 站点封面是密文（Content-Type: binary/octet-stream，首字节 09 3d e3 b1），
 * 主题 image.js 用 CryptoJS 解，密钥被混淆成下划线数字串：
 *   102_53_100_57_54_53_100_102_55_53_51_51_54_5xx...
 *   String.fromCharCode(...) => "f5d965df75336270"
 * IV 同理 => "97b60394abc2fbe1"，模式 CBC、无 padding。
 * Forward 没有 crypto，这里手写一份等价的 AES-128 解密 + base64 编码。
 */

var GUA_IMG_KEY = "f5d965df75336270";
var GUA_IMG_IV = "97b60394abc2fbe1";

var GUA_SBOX = [
  99,124,119,123,242,107,111,197,48,1,103,43,254,215,171,118,202,130,201,125,250,89,71,240,173,212,162,175,156,164,114,192,
  183,253,147,38,54,63,247,204,52,165,229,241,113,216,49,21,4,199,35,195,24,150,5,154,7,18,128,226,235,39,178,117,
  9,131,44,26,27,110,90,160,82,59,214,179,41,227,47,132,83,209,0,237,32,252,177,91,106,203,190,57,74,76,88,207,
  208,239,170,251,67,77,51,133,69,249,2,127,80,60,159,168,81,163,64,143,146,157,56,245,188,182,218,33,16,255,243,210,
  205,12,19,236,95,151,68,23,196,167,126,61,100,93,25,115,96,129,79,220,34,42,144,136,70,238,184,20,222,94,11,219,
  224,50,58,10,73,6,36,92,194,211,172,98,145,149,228,121,231,200,55,109,141,213,78,169,108,86,244,234,101,122,174,8,
  186,120,37,46,28,166,180,198,232,221,116,31,75,189,139,138,112,62,181,102,72,3,246,14,97,53,87,185,134,193,29,158,
  225,248,152,17,105,217,142,148,155,30,135,233,206,85,40,223,140,161,137,13,191,230,66,104,65,153,45,15,176,84,187,22
];
var GUA_INV_SBOX = new Array(256);
for (var guaIdx = 0; guaIdx < 256; guaIdx++) GUA_INV_SBOX[GUA_SBOX[guaIdx]] = guaIdx;

function guaRcon(n) {
  var v = 1;
  for (var i = 1; i < n; i++) {
    v = (v << 1) ^ (v & 0x80 ? 0x11b : 0);
  }
  return v & 0xff;
}
function guaXtime(b) {
  return ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff;
}
var GUA_M9 = new Array(256), GUA_M11 = new Array(256), GUA_M13 = new Array(256), GUA_M14 = new Array(256);
function guaMul(a, b) {
  var p = 0;
  for (var i = 0; i < 8; i++) {
    if (b & 1) p ^= a;
    var hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b;
    b >>= 1;
  }
  return p & 0xff;
}

/* 预计算 InvMixColumns 用的乘法表：把逐位运算从每列 32 次降到 4 次查表 */
(function () {
  for (var i = 0; i < 256; i++) {
    GUA_M9[i] = guaMul(i, 9);
    GUA_M11[i] = guaMul(i, 11);
    GUA_M13[i] = guaMul(i, 13);
    GUA_M14[i] = guaMul(i, 14);
  }
})();

/** 128 位密钥扩展 -> 11 组轮密钥（每组 16 字节） */
function guaExpandKey(keyBytes) {
  var w = [];
  for (var i = 0; i < 4; i++) {
    w.push([keyBytes[i * 4], keyBytes[i * 4 + 1], keyBytes[i * 4 + 2], keyBytes[i * 4 + 3]]);
  }
  for (var round = 1; round <= 10; round++) {
    var prev = w[(round - 1) * 4 + 3];
    var temp = [prev[1], prev[2], prev[3], prev[0]].map(function (b) { return GUA_SBOX[b]; });
    temp[0] ^= guaRcon(round);
    for (var j = 0; j < 4; j++) {
      var base = w[(round - 1) * 4 + j];
      var use = j === 0 ? temp : w[round * 4 + j - 1];
      w.push([base[0] ^ use[0], base[1] ^ use[1], base[2] ^ use[2], base[3] ^ use[3]]);
    }
  }
  return w;
}

/** 解密一个 16 字节分组（state 按列存） */
function guaDecryptBlock(input, roundKeys) {
  var s = input.slice();
  // AddRoundKey(10)
  for (var i = 0; i < 16; i++) s[i] ^= roundKeys[160 + i];

  for (var round = 9; round >= 1; round--) {
    // InvShiftRows
    var t = s.slice();
    s[0] = t[0];  s[1] = t[13]; s[2] = t[10]; s[3] = t[7];
    s[4] = t[4];  s[5] = t[1];  s[6] = t[14]; s[7] = t[11];
    s[8] = t[8];  s[9] = t[5];  s[10] = t[2]; s[11] = t[15];
    s[12] = t[12]; s[13] = t[9]; s[14] = t[6]; s[15] = t[3];
    // InvSubBytes
    for (var b = 0; b < 16; b++) s[b] = GUA_INV_SBOX[s[b]];
    // AddRoundKey
    for (var k = 0; k < 16; k++) s[k] ^= roundKeys[round * 16 + k];
    // InvMixColumns
    for (var c = 0; c < 4; c++) {
      var i0 = c * 4, i1 = i0 + 1, i2 = i0 + 2, i3 = i0 + 3;
      var a0 = s[i0], a1 = s[i1], a2 = s[i2], a3 = s[i3];
      s[i0] = GUA_M14[a0] ^ GUA_M11[a1] ^ GUA_M13[a2] ^ GUA_M9[a3];
      s[i1] = GUA_M9[a0] ^ GUA_M14[a1] ^ GUA_M11[a2] ^ GUA_M13[a3];
      s[i2] = GUA_M13[a0] ^ GUA_M9[a1] ^ GUA_M14[a2] ^ GUA_M11[a3];
      s[i3] = GUA_M11[a0] ^ GUA_M13[a1] ^ GUA_M9[a2] ^ GUA_M14[a3];
    }
  }

  // 最后一轮：InvShiftRows + InvSubBytes + AddRoundKey(0)
  var u = s.slice();
  s[0] = u[0];  s[1] = u[13]; s[2] = u[10]; s[3] = u[7];
  s[4] = u[4];  s[5] = u[1];  s[6] = u[14]; s[7] = u[11];
  s[8] = u[8];  s[9] = u[5];  s[10] = u[2]; s[11] = u[15];
  s[12] = u[12]; s[13] = u[9]; s[14] = u[6]; s[15] = u[3];
  for (var q = 0; q < 16; q++) s[q] = GUA_INV_SBOX[s[q]] ^ roundKeys[q];
  return s;
}

function guaAsciiBytes(text) {
  var out = [];
  for (var i = 0; i < text.length; i++) out.push(text.charCodeAt(i) & 0xff);
  return out;
}

/** AES-128-CBC 解密（不作 padding 处理，尾部以 0x00 补齐的密文按长度截断） */
function guaAesCbcDecrypt(cipher, keyText, ivText) {
  var key = guaAsciiBytes(keyText);
  var iv = guaAsciiBytes(ivText);
  var roundKeys = [];
  guaExpandKey(key).forEach(function (word) { roundKeys = roundKeys.concat(word); });

  var blocks = Math.floor(cipher.length / 16);
  var out = [];
  var prev = iv;
  for (var i = 0; i < blocks; i++) {
    var block = cipher.slice(i * 16, i * 16 + 16);
    var plain = guaDecryptBlock(block, roundKeys);
    for (var j = 0; j < 16; j++) out.push(plain[j] ^ prev[j]);
    prev = block;
  }
  return out;
}

var GUA_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function guaBase64(bytes) {
  var out = "", i, n;
  for (i = 0; i + 2 < bytes.length; i += 3) {
    n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += GUA_B64[(n >> 18) & 63] + GUA_B64[(n >> 12) & 63] + GUA_B64[(n >> 6) & 63] + GUA_B64[n & 63];
  }
  var left = bytes.length - i;
  if (left === 1) {
    n = bytes[i] << 16;
    out += GUA_B64[(n >> 18) & 63] + GUA_B64[(n >> 12) & 63] + "==";
  } else if (left === 2) {
    n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += GUA_B64[(n >> 18) & 63] + GUA_B64[(n >> 12) & 63] + GUA_B64[(n >> 6) & 63] + "=";
  }
  return out;
}

/** 二进制响应 -> 字节数组（兼容 arraybuffer / base64 / 字符串） */
function guaToBytes(data) {
  if (!data) return [];
  if (typeof data !== "string") {
    var view = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer || data);
    var out = [];
    for (var i = 0; i < view.length; i++) out.push(view[i]);
    return out;
  }
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var bytes = [], buffer = 0, bits = 0;
  for (var k = 0; k < data.length; k++) {
    var c = data.charAt(k);
    if (c === "=") break;
    var index = chars.indexOf(c);
    if (index < 0) continue;
    buffer = ((buffer << 6) | index) & 0xffffff;
    bits += 6;
    if (bits >= 8) { bits -= 8; bytes.push((buffer >> bits) & 255); }
  }
  return bytes;
}

/** 取一张密文封面并解成 data URI；失败返回空串 */
async function guaCoverDataUri(url) {
  try {
    var response = await Widget.http.get(url, {
      headers: { "User-Agent": GUA_UA, Referer: GUA_DEFAULT_SITE + "/" },
      responseType: "arraybuffer",
      timeout: 12000,
    });
    var bytes = guaToBytes(response && (response.data !== undefined ? response.data : response));
    if (bytes.length < 128 || bytes.length % 16 !== 0) return "";
    var plain = guaAesCbcDecrypt(bytes, GUA_IMG_KEY, GUA_IMG_IV);
    // 尾部 0x00 填充去掉
    var end = plain.length;
    while (end > 8 && plain[end - 1] === 0) end--;
    if (plain[0] !== 0xff || plain[1] !== 0xd8) return "";   // 不是 JPEG 就放弃
    return "data:image/jpeg;base64," + guaBase64(plain.slice(0, end));
  } catch (error) {
    return "";
  }
}

/* ============================== 对外函数 ============================== */

function guaCoverMode(params) {
  var mode = String((params && params.cover) || "off");
  if (mode === "all") return "all";
  if (mode === "first3" || mode === "first8") return "first3";
  return "off";
}
function guaCoverLimit(mode) {
  return mode === "all" ? 24 : mode === "off" ? 0 : 3;
}
/** 把前 N 条的密文封面解成 data URI，其余保持原样（不显示） */
async function guaAttachCovers(items, params) {
  var mode = guaCoverMode(params);
  var limit = guaCoverLimit(mode);
  if (!limit) {
    for (var z = 0; z < items.length; z++) delete items[z].posterPath, delete items[z].backdropPath;
    return items;
  }
  var targets = items.slice(0, limit);
  var results = await Promise.all(targets.map(function (item) {
    return item.posterPath ? guaCoverDataUri(item.posterPath) : Promise.resolve("");
  }));
  for (var i = 0; i < targets.length; i++) {
    if (results[i]) {
      targets[i].posterPath = results[i];
      targets[i].backdropPath = results[i];
    } else {
      delete targets[i].posterPath;
      delete targets[i].backdropPath;
    }
  }
  for (var j = limit; j < items.length; j++) {
    delete items[j].posterPath;
    delete items[j].backdropPath;
  }
  return items;
}

async function guaListPage(url, params) {
  var html = await guaFetch(url, params);
  var items = guaParseList(html);
  return await guaAttachCovers(items, params);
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
    if (detail.cover && guaCoverLimit(guaCoverMode(params)) > 0) {
      var coverUri = await guaCoverDataUri(guaAbs(detail.cover, site));
      if (coverUri) {
        result.posterPath = coverUri;
        result.backdropPath = coverUri;
      }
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
