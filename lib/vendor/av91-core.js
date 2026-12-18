

const DEFAULT_HOST = "https://api3.lmqtqhiho.cc/";
const API_PATH = "api.php";

/* 请求信封 */
const AES_KEY = "f1b97d6206b8ccd91b75f90d97cb11ea";  // 32 字节 → AES-256-CBC
const AES_IV = "bbb5e8de80737ee0";                    // 16 字节
const SIGN_KEY = "f479a05f2c1b6688aed5c4a5213fcdfe";
const OAUTH_ID = "8X5CLgmXrHhDEsxG_1784029458860";    // 站点内置游客身份
const BUNDLE_ID = "com.pwa.jyav";
const API_VERSION = "4.5.1";
const USER_AGENT = "Dart/3.9 (dart:io)";

/* 内置封面密钥（AES-128-CBC + PKCS7，key/iv 为 16 字符 ASCII） */
const IMG_KEY_TEXT = "f5d965df75336270";
const IMG_IV_TEXT = "97b60394abc2fbe1";

/* 分类 = 视频区块（id 为该区块的 element id，cid 为其所属构造 id） */
const FILTER_BLOCKS = [
  { id: 10, cid: 3, name: "最新创作" },
  { id: 14, cid: 4, name: "热门影片" },
  { id: 17, cid: 5, name: "VIP专区" },
  { id: 20, cid: 7, name: "暗网猎奇" },
  { id: 24, cid: 9, name: "最新上市" },
  { id: 25, cid: 9, name: "日本热门" },
  { id: 23, cid: 9, name: "东京热无码" },
  { id: 29, cid: 9, name: "无码一本道" },
  { id: 30, cid: 9, name: "无码流出" },
  { id: 31, cid: 9, name: "中文字幕" },
  { id: 4, cid: 2, name: "果冻传媒" },
  { id: 5, cid: 2, name: "91制片厂" },
  { id: 12, cid: 2, name: "扣扣传媒" },
  { id: 34, cid: 12, name: "禁漫天堂" }
];

const MAX_TITLE = 240;
const PAGE_SIZE = 24;

/* ==========================================================================
 * 编码 / 基础工具
 * ========================================================================== */

function b64urlEncode(text) {
  return btoa(unescape(encodeURIComponent(String(text))))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(text) {
  const s = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "====".slice(s.length % 4) : "";
  return decodeURIComponent(escape(atob(s + pad)));
}

function makeId(id, title, thumb) {
  const payload = { i: String(id), n: String(title || "").slice(0, 80), p: thumb || "" };
  let s = "a1" + b64urlEncode(JSON.stringify(payload));
  if (s.length > 1000) { delete payload.p; s = "a1" + b64urlEncode(JSON.stringify(payload)); }
  if (s.length > 1000) { delete payload.n; s = "a1" + b64urlEncode(JSON.stringify(payload)); }
  return s;
}

function makeDiagId(text) { return "diag:" + b64urlEncode(String(text || "").slice(0, 400)); }
function isDiagId(id) { return String(id || "").indexOf("diag:") === 0; }
function diagTextOf(id) { try { return b64urlDecode(String(id).slice(5)); } catch (e) { return ""; } }

function diagCard(ctx, text) {
  const first = String(text || "").split("\n")[0].slice(0, 60);
  return {
    id: makeDiagId(text),
    title: "⚠ " + (first || "加载失败"),
    kind: "unknown",
    subtitle: "点开查看原因与排障建议"
  };
}

function parseId(id) {
  const s = String(id || "");
  if (s.slice(0, 2) !== "a1") throw new Error("内容标识无效");
  const v = JSON.parse(b64urlDecode(s.slice(2)));
  if (!v || !v.i) throw new Error("内容标识解析失败");
  return v;
}

function cursorPage(cursor) {
  if (cursor === null || cursor === undefined) return 1;
  if (typeof cursor !== "string" || !/^[1-9][0-9]*$/.test(cursor)) throw new Error("分页游标无效");
  return Number(cursor);
}

function fmtDuration(seconds) {
  const total = Number(seconds) || 0;
  if (total <= 0) return "";
  const m = Math.floor(total / 60), s = total % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

function fmtCount(n) {
  const v = Number(n) || 0;
  if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  return v > 0 ? String(v) : "";
}

/* thumb / cover 字段是 {"ori","360","720"} 的 JSON 字符串 */
function pickImage(value) {
  if (!value) return "";
  if (typeof value === "object") return String(value["720"] || value["360"] || value.ori || "");
  const raw = String(value).trim();
  if (raw.slice(0, 4) === "http") return raw;
  if (raw.charAt(0) === "{") {
    try {
      const o = JSON.parse(raw);
      return String(o["720"] || o["360"] || o.ori || "");
    } catch (e) { return ""; }
  }
  return raw;
}

function textHex(text) {
  let s = "";
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i) & 0xff;
    s += (c < 16 ? "0" : "") + c.toString(16);
  }
  return s;
}

function imageDecodeSpec(ctx) {
  const key = String(ctx.settings.imgKey || "").trim();
  const iv = String(ctx.settings.imgIv || "").trim();
  if (/^[0-9a-fA-F]+$/.test(key) && [32, 48, 64].indexOf(key.length) >= 0 &&
      /^[0-9a-fA-F]{32}$/.test(iv)) {
    const padding = String(ctx.settings.imgPadding || "pkcs7");
    return { algorithm: "aes-cbc", key: key.toLowerCase(), iv: iv.toLowerCase(), padding: padding === "none" ? "none" : "pkcs7" };
  }
  return { algorithm: "aes-cbc", key: textHex(IMG_KEY_TEXT), iv: textHex(IMG_IV_TEXT), padding: "pkcs7" };
}

function posterOf(ctx, item) {
  if (String(ctx.settings.posterMode || "url") !== "url") return undefined;
  const candidates = item ? [item.cover_thumb, item.cover_full, item.cover] : [];
  for (const raw of candidates) {
    const url = pickImage(raw);
    if (!/^https?:\/\//i.test(url) || url.length > 8192 || /[\x00-\x20\x7f]/.test(url)) continue;
    return { url: url, decode: imageDecodeSpec(ctx) };
  }
  return undefined;
}

function failureInfo(error) {
  return { code: (error && error.code) || "ERROR", message: String((error && error.message) || error || "未知错误"), details: (error && error.details) || {} };
}
function failureCode(error) { return (error && typeof error.code === "string") ? error.code : ""; }
function checkCancelled(ctx, error) {
  ctx.signal.throwIfAborted();
  if (failureCode(error) === "CANCELLED" || (error && error.name === "AbortError")) throw error;
}

/* ==========================================================================
 * 接口
 * ========================================================================== */

function sha256Hex(ctx, text) {
  try { return ctx.crypto.hash("SHA256", text); }
  catch (e) { return ctx.crypto.hash("sha256", text); }
}

function hostOf(ctx) {
  const manual = String(ctx.settings.host || "").trim();
  let h = manual || DEFAULT_HOST;
  if (!/^https?:\/\//.test(h)) h = "https://" + h;
  return h.replace(/\/+$/, "") + "/";
}

function buildBody(ctx, biz) {
  const ts = Date.now();
  const inner = {
    oauth_id: String(ctx.settings.oauthId || OAUTH_ID),
    bundleId: BUNDLE_ID,
    oauth_type: "pwa",
    version: API_VERSION,
    language: "zh",
    timestamp: ts
  };
  Object.keys(biz).forEach(function (k) { inner[k] = biz[k]; });
  const data = ctx.crypto.aesEncrypt(JSON.stringify(inner), AES_KEY, AES_IV, {
    mode: "CBC", padding: "Pkcs7",
    keyEncoding: "utf8", ivEncoding: "utf8",
    inputEncoding: "utf8", outputEncoding: "base64"
  });
  const base = "client=pwa&data=" + data + "&timestamp=" + String(ts);
  const sign = ctx.crypto.md5(sha256Hex(ctx, base + SIGN_KEY));
  return base + "&sign=" + sign;
}

function decryptData(ctx, b64) {
  const text = ctx.crypto.aesDecrypt(String(b64 || ""), AES_KEY, AES_IV, {
    mode: "CBC", padding: "Pkcs7",
    keyEncoding: "utf8", ivEncoding: "utf8",
    inputEncoding: "base64", outputEncoding: "utf8"
  });
  return JSON.parse(text);
}

async function apiCall(ctx, biz) {
  const host = hostOf(ctx);
  let resp;
  try {
    resp = await ctx.http.post(host + API_PATH, {
      text: buildBody(ctx, biz),
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
      responseType: "text",
      timeoutMs: 15000,
      maxResponseBytes: 4 * 1024 * 1024
    });
  } catch (e) {
    checkCancelled(ctx, e);
    ctx.fail("NETWORK", "无法连接接口：" + host, { recoverable: true });
  }
  ctx.signal.throwIfAborted();
  if (!resp || resp.status < 200 || resp.status >= 300) {
    ctx.fail("NETWORK", "接口请求失败（HTTP " + String(resp && resp.status) + "）：" + host, { httpStatus: resp && resp.status });
  }
  let outer = resp.data;
  if (typeof outer === "string") {
    const txt = outer.trim();
    if (!txt) ctx.fail("INVALID_RESPONSE", "接口返回空响应（HTTP " + resp.status + "，正文 0 字节）", { stage: "empty_response", httpStatus: resp.status, recoverable: true });
    try { outer = JSON.parse(txt); } catch (e) { ctx.fail("INVALID_RESPONSE", "接口返回非 JSON"); }
  }
  outer = outer || {};
  if (Number(outer.errcode) !== 0) {
    ctx.fail("INVALID_RESPONSE", "接口鉴权失败（errcode=" + String(outer.errcode) + "）");
  }
  let inner;
  try { inner = decryptData(ctx, outer.data); }
  catch (e) { ctx.fail("INVALID_RESPONSE", "接口响应解密失败"); }
  if (!inner || Number(inner.status) !== 1) {
    const msg = String((inner && inner.msg) || "接口返回异常");
    if (/不存在|已下架|删除/.test(msg)) ctx.fail("NOT_FOUND", msg);
    if (/VIP|会员|付费|解锁|登录|权限/.test(msg)) ctx.fail("AUTH_REQUIRED", msg);
    ctx.fail("INVALID_RESPONSE", msg);
  }
  return inner.data;
}

/* ---------------- 业务接口 ---------------- */

async function blockPage(ctx, blockId, constructId, page) {
  const data = await apiCall(ctx, {
    mod: "element", code: "getElementByIdSecondPage",
    id: blockId, construct_id: constructId,
    _hash: Math.floor(Date.now() / 1000),
    page: page, limit: PAGE_SIZE
  });
  return (data && Array.isArray(data.data)) ? data.data : [];
}

async function blockFirst(ctx, blockId) {
  const data = await apiCall(ctx, { mod: "element", code: "getElementById", id: blockId });
  return (data && Array.isArray(data.value)) ? data.value : [];
}

async function searchPage(ctx, keyword, page) {
  const data = await apiCall(ctx, { mod: "mv", code: "search", keywords: keyword, page: page, limit: 30 });
  return (data && Array.isArray(data.data)) ? data.data : [];
}

async function videoDetail(ctx, videoId) {
  const data = await apiCall(ctx, { mod: "mv", code: "detail", id: Number(videoId) });
  return (data && data.mv) ? data.mv : null;
}

/* ==========================================================================
 * 卡片
 * ========================================================================== */

function isVideo(v) {
  return !!v && v.id !== undefined && v.title !== undefined && v.type !== 0;
}

function videoCard(ctx, v) {
  const poster = posterOf(ctx, v);
  const out = {
    id: makeId(v.id, v.title),
    title: String(v.title || "未命名").slice(0, MAX_TITLE),
    kind: "movie"
  };
  const bits = [];
  const dur = fmtDuration(v.duration);
  if (dur) bits.push(dur);
  const pub = String(v.publisher || "").trim();
  if (pub) bits.push(pub);
  const tags = String(v.tags_name || v.tags || "").trim();
  if (tags) bits.push(tags);
  const plays = fmtCount(v.play_count);
  if (plays) bits.push(plays + " 播放");
  if (bits.length) out.subtitle = bits.join(" · ").slice(0, 1024);
  if (poster) out.poster = poster;
  return out;
}

/* ==========================================================================
 * 源定义
 * ========================================================================== */

async function listImpl(ctx, cat, page) {
  const block = FILTER_BLOCKS.filter(function (b) { return String(b.id) === cat; })[0];
  if (!block) ctx.fail("INVALID_RESPONSE", "分类已失效，请重新选择分类");
  let rows = await blockPage(ctx, block.id, block.cid, page);
  if (!rows.length && page === 1) rows = await blockFirst(ctx, block.id);
  const items = rows.filter(isVideo).map(function (v) { return videoCard(ctx, v); });
  ctx.log("info", "list cat=" + cat + " page=" + page + " items=" + items.length + " host=" + hostOf(ctx));
  if (!items.length && page === 1 && ctx.settings.diag !== false) {
    return {
      items: [diagCard(ctx,
        "第 1 页返回 0 条。\n分类=" + block.name + "（element " + block.id + "）" +
        "\n线路=" + hostOf(ctx) +
        "\n若该区块本身为空可忽略；否则请检查网络/身份 ID。")],
      nextCursor: null
    };
  }
  return { items: items, nextCursor: items.length && page < 200 ? String(page + 1) : null };
}

WeBox.define({
  api: "1.5",
  id: "dev.av91.official",
  name: "91AV",
  icon: "data:image/png;base64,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",
  version: "1.0.1",
  requires: ["crypto", "imageDecoder"],
  cache: { list: 120, detail: 60, filters: 3600 },

  settings: { fields: [
    { key: "host", label: "接口地址（留空用默认）", type: "url", default: "",
      help: "默认" },
    { key: "oauthId", label: "身份 ID（可留空）", type: "text", default: "", maxLength: 64,
      help: "留空使用内置游客身份；填错会导致「服务器异常」" },
    { key: "diag", label: "诊断提示", type: "boolean", default: true,
      help: "列表为空或请求失败时，用一张提示卡显示原因（排查后可关闭）" },
    { key: "posterMode", label: "封面", type: "select", default: "url",
      options: [
        { label: "显示（内置密钥，推荐）", value: "url" },
        { label: "不显示", value: "off" }
      ],
      help: "源站封面为 AES-128-CBC 密文（key/iv 已内置）" },
    { key: "imgKey", label: "图片密钥覆盖 key（hex，可留空）", type: "text", default: "",
      maxLength: 64, showWhen: { key: "posterMode", equals: "url" },
      help: "仅当内置密钥失效时填写；32/48/64 位十六进制（格式无效时回退内置值）" },
    { key: "imgIv", label: "图片 IV（hex）", type: "text", default: "",
      maxLength: 32, showWhen: { key: "posterMode", equals: "url" },
      help: "32 位十六进制（16 字节 ASCII 的 hex）；请与 key 成对填写" },
    { key: "imgPadding", label: "图片填充", type: "select", default: "pkcs7",
      showWhen: { key: "posterMode", equals: "url" },
      options: [
        { label: "PKCS7", value: "pkcs7" },
        { label: "无填充", value: "none" }
      ] }
  ] },

  async filters(ctx, req) {
    return [{
      key: "category", label: "分类", type: "select", default: String(FILTER_BLOCKS[0].id),
      searchable: true,
      options: FILTER_BLOCKS.map(function (b) { return { label: b.name, value: String(b.id) }; })
    }];
  },

  async list(ctx, req) {
    const cat = String((req.filters && req.filters.category) || FILTER_BLOCKS[0].id);
    let page = 1;
    try { page = cursorPage(req.cursor); }
    catch (e) { ctx.fail("INVALID_RESPONSE", "分页游标无效"); }
    try {
      return await listImpl(ctx, cat, page);
    } catch (e) {
      checkCancelled(ctx, e);
      const info = failureInfo(e);
      const msg = "[" + failureCode(e) + "] " + info.message +
        "\n分类=" + cat + "  页=" + page +
        "\n线路=" + hostOf(ctx) +
        (info.details && info.details.stage ? "\n阶段=" + info.details.stage : "");
      ctx.log("error", msg);
      if (ctx.settings.diag === false) throw e;
      return { items: [diagCard(ctx, msg)], nextCursor: null };
    }
  },

  async search(ctx, req) {
    const query = String(req.query || "").trim();
    if (!query) return { items: [], nextCursor: null };
    const page = cursorPage(req.cursor);
    const rows = await searchPage(ctx, query, page);
    const items = rows.filter(isVideo).map(function (v) { return videoCard(ctx, v); });
    return { items: items, nextCursor: items.length && page < 100 ? String(page + 1) : null };
  },

  async detail(ctx, req) {
    if (isDiagId(req.id)) {
      return {
        id: req.id,
        title: "加载诊断",
        kind: "unknown",
        summary: (diagTextOf(req.id) || "无详细信息") +
          "\n\n排障建议：\n" +
          "1. 下拉刷新重试；\n" +
          "2. 身份 ID 留空（使用内置游客身份）；\n" +
          "3. 接口地址默认 https://api3.lmqtqhiho.cc/，不要填错；\n" +
          "4. 分类区块调整时，需要更新脚本里的分类快照。",
        groups: []
      };
    }
    const v = parseId(req.id);
    const d = await videoDetail(ctx, v.i);
    if (!d) {
      return {
        id: req.id, title: v.n || undefined, kind: "movie",
        groups: [{ id: "main", name: "播放", episodes: [{ id: "v", name: "正片" }] }]
      };
    }
    const out = {
      id: req.id,
      title: String(d.title || v.n || "未命名").slice(0, MAX_TITLE),
      kind: "movie",
      groups: [{ id: "main", name: "播放", episodes: [{ id: "v", name: "正片" }] }]
    };
    const bits = [];
    const dur = fmtDuration(d.duration);
    if (dur) bits.push(dur);
    const actors = String(d.actors || "").trim();
    if (actors) bits.push(actors);
    const pub = String(d.publisher || "").trim();
    if (pub) bits.push(pub);
    const code = String(d._id || "").trim();
    if (code && code !== d.id) bits.push(code);
    if (bits.length) out.subtitle = bits.join(" · ").slice(0, 1024);
    const desc = [String(d.tags_name || "").trim(), String(d.category || "").trim()].filter(Boolean).join(" · ");
    if (desc || d.created_at) out.summary = [desc, d.created_at].filter(Boolean).join("\n").slice(0, 65536);
    const poster = posterOf(ctx, d);
    if (poster) out.poster = poster;
    return out;
  },

  async play(ctx, req) {
    if (req.groupId && String(req.groupId) !== "main") {
      ctx.fail("NOT_FOUND", "线路不存在，请重新打开详情");
    }
    const v = parseId(req.contentId);
    // 播放地址是一次性签名，必须重新取
    const d = await videoDetail(ctx, v.i);
    if (!d) ctx.fail("NOT_FOUND", "视频不存在或已下架");
    let url = String(d.m3u8 || "");
    let name = "正片";
    if (!url && d.preview_url) {
      url = String(d.preview_url);
      name = "试看";
    }
    if (!url) ctx.fail("AUTH_REQUIRED", "该视频需要 VIP 或登录后播放");
    return { sources: [{
      id: "main", name: name, url: url, mime: "application/vnd.apple.mpegurl"
    }] };
  }
});
