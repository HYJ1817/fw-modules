

const PWA_KEY = "cc88ddc9357ff461e08f047aedee692b"; // 32 字节 → AES-256
const PWA_USER_AGENT = "Dart/3.9 (dart:io)";
const PWA_IV = "e89225cfbbimgkcu";                  // 16 字节
const DEFAULT_HOST = "https://api4.cdpebyuwy.cc/";  // 主接口主机
// 备用 API 主机（主线路不可达时轮换）
const FALLBACK_HOSTS = [
  "https://api4.cdpebyuwy.cc/",
  "https://api4.gphphyshf.cc/"
];

/* 首页 tab（system/index 的 nav_list 快照，仅作 filters 兜底） */
const FALLBACK_NAV = [
  { id: 1, name: "推荐" }, { id: 6, name: "热点" }, { id: 2, name: "原创" },
  { id: 4, name: "最新" }, { id: 13, name: "乱伦" }, { id: 29, name: "黑料" },
  { id: 10, name: "自制" }, { id: 11, name: "网黄" }, { id: 3, name: "传媒" },
  { id: 15, name: "偷拍" }, { id: 16, name: "SM" }, { id: 9, name: "日本" },
  { id: 30, name: "女优" }, { id: 21, name: "海外" }
];

const SBOX_HEX =
  "637c777bf26b6fc53001672bfed7ab76ca82c97dfa5947f0add4a2af9ca472c0" +
  "b7fd9326363ff7cc34a5e5f171d8311504c723c31896059a071280e2eb27b275" +
  "09832c1a1b6e5aa0523bd6b329e32f8453d100ed20fcb15b6acbbe394a4c58cf" +
  "d0efaafb434d338545f9027f503c9fa851a3408f929d38f5bcb6da2110fff3d2" +
  "cd0c13ec5f974417c4a77e3d645d197360814fdc222a908846eeb814de5e0bdb" +
  "e0323a0a4906245cc2d3ac629195e479e7c8376d8dd54ea96c56f4ea657aae08" +
  "ba78252e1ca6b4c6e8dd741f4bbd8b8a703eb5664803f60e613557b986c11d9e" +
  "e1f8981169d98e949b1e87e9ce5528df8ca1890dbfe6426841992d0fb054bb16";

/* ==========================================================================
 * 字节 / 编码 / AES-256-CFB128
 * ========================================================================== */

function hexToBytes(hex) {
  const clean = String(hex).replace(/[^0-9a-fA-F]/g, "");
  const out = new Uint8Array(clean.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

function bytesToHex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  return s;
}

function utf8Bytes(text) { return new TextEncoder().encode(String(text)); }
function utf8Text(bytes) { return new TextDecoder().decode(bytes); }

const SBOX = hexToBytes(SBOX_HEX);

function xtime(x) { return ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff; }
function mul3(x) { return xtime(x) ^ x; }

function aesExpandKey(key) {
  const nk = key.length / 4;
  const nr = nk + 6;
  const w = new Uint8Array(16 * (nr + 1));
  w.set(key);
  let rcon = 0x01;
  for (let i = nk; i < 4 * (nr + 1); i++) {
    let t0 = w[(i - 1) * 4], t1 = w[(i - 1) * 4 + 1];
    let t2 = w[(i - 1) * 4 + 2], t3 = w[(i - 1) * 4 + 3];
    if (i % nk === 0) {
      const first = t0;
      t0 = SBOX[t1] ^ rcon; t1 = SBOX[t2]; t2 = SBOX[t3]; t3 = SBOX[first];
      rcon = xtime(rcon);
    } else if (nk > 6 && i % nk === 4) {
      t0 = SBOX[t0]; t1 = SBOX[t1]; t2 = SBOX[t2]; t3 = SBOX[t3];
    }
    const j = (i - nk) * 4, k = i * 4;
    w[k] = w[j] ^ t0;
    w[k + 1] = w[j + 1] ^ t1;
    w[k + 2] = w[j + 2] ^ t2;
    w[k + 3] = w[j + 3] ^ t3;
  }
  return { w: w, rounds: nr };
}

function aesEncryptBlock(expanded, input, out) {
  const s = new Uint8Array(16);
  s.set(input);
  const w = expanded.w;
  for (let c = 0; c < 4; c++) {
    const k = 4 * c;
    for (let r = 0; r < 4; r++) s[k + r] ^= w[k + r];
  }
  for (let round = 1; round <= expanded.rounds; round++) {
    // SubBytes
    for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
    // ShiftRows（状态按列存放：s[row + 4*col]）
    let t = s[1]; s[1] = s[5]; s[5] = s[9]; s[9] = s[13]; s[13] = t;
    let a = s[2], b = s[6]; s[2] = s[10]; s[6] = s[14]; s[10] = a; s[14] = b;
    let c3 = s[15]; s[15] = s[11]; s[11] = s[7]; s[7] = s[3]; s[3] = c3;
    if (round !== expanded.rounds) {
      // MixColumns
      for (let c = 0; c < 4; c++) {
        const i = 4 * c;
        const a0 = s[i], a1 = s[i + 1], a2 = s[i + 2], a3 = s[i + 3];
        s[i] = xtime(a0) ^ mul3(a1) ^ a2 ^ a3;
        s[i + 1] = a0 ^ xtime(a1) ^ mul3(a2) ^ a3;
        s[i + 2] = a0 ^ a1 ^ xtime(a2) ^ mul3(a3);
        s[i + 3] = mul3(a0) ^ a1 ^ a2 ^ xtime(a3);
      }
    }
    const base = 16 * round;
    for (let c = 0; c < 4; c++) {
      const k = base + 4 * c;
      for (let r = 0; r < 4; r++) s[4 * c + r] ^= w[k + r];
    }
  }
  out.set(s);
}

/* CFB128：加解密都用 AES 加密方向的分组函数 */
function aesCfb128(keyBytes, ivBytes, data, decrypt) {
  const expanded = aesExpandKey(keyBytes);
  const out = new Uint8Array(data.length);
  const prev = new Uint8Array(16);
  prev.set(ivBytes.subarray(0, 16));
  const stream = new Uint8Array(16);
  for (let off = 0; off < data.length; off += 16) {
    aesEncryptBlock(expanded, prev, stream);
    const n = Math.min(16, data.length - off);
    for (let i = 0; i < n; i++) out[off + i] = data[off + i] ^ stream[i];
    prev.fill(0);
    if (decrypt) {
      for (let i = 0; i < n; i++) prev[i] = data[off + i];
    } else {
      for (let i = 0; i < n; i++) prev[i] = out[off + i];
    }
  }
  return out;
}

/* ==========================================================================
 * 身份与展示
 * ========================================================================== */

function b64urlEncode(text) {
  const bytes = utf8Bytes(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(text) {
  let t = String(text).replace(/-/g, "+").replace(/_/g, "/");
  while (t.length % 4) t += "=";
  const bin = atob(t);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return utf8Text(bytes);
}

function thumbUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.charAt(0) === "{") {
    try {
      const o = JSON.parse(s);
      return String(o["360"] || o["720"] || o.ori || "");
    } catch (e) { return ""; }
  }
  return s;
}

function makeId(kind, id, title, thumb) {
  // 卡片 id 上限 1024：只存封面 URL，并逐级裁剪保证不超限
  const payload = {
    k: kind,
    i: String(id),
    n: String(title || "").slice(0, 80),
    p: thumbUrl(thumb)
  };
  let s = "d1" + b64urlEncode(JSON.stringify(payload));
  if (s.length > 1000) { delete payload.p; s = "d1" + b64urlEncode(JSON.stringify(payload)); }
  if (s.length > 1000) { delete payload.n; s = "d1" + b64urlEncode(JSON.stringify(payload)); }
  return s;
}

function makeDiagId(text) {
  return "diag:" + b64urlEncode(String(text || "").slice(0, 400));
}

function isDiagId(id) { return String(id || "").indexOf("diag:") === 0; }

function diagTextOf(id) {
  try { return b64urlDecode(String(id).slice(5)); } catch (e) { return ""; }
}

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
  if (s.slice(0, 2) !== "d1") throw new Error("内容标识无效");
  const v = JSON.parse(b64urlDecode(s.slice(2)));
  if (!v || !v.i) throw new Error("内容标识解析失败");
  return v;
}

function cursorPage(cursor) {
  if (cursor === null || cursor === undefined) return 1;
  if (typeof cursor !== "string" || !/^[1-9][0-9]*$/.test(cursor)) {
    throw new Error("分页游标无效");
  }
  return Number(cursor);
}

/* thumb 字段常是 {"ori","360","720"} 的 JSON 字符串 */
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
  return "";
}

function fmtDuration(seconds) {
  const total = Number(seconds) || 0;
  if (total <= 0) return "";
  const m = Math.floor(total / 60), s = total % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

/* 内置图片密钥：AES-128-CBC + PKCS7，key/iv 为 16 字符 ASCII */
const IMG_KEY_TEXT = "f5d965df75336270";
const IMG_IV_TEXT = "97b60394abc2fbe1";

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
  return {
    algorithm: "aes-cbc",
    key: textHex(IMG_KEY_TEXT),
    iv: textHex(IMG_IV_TEXT),
    padding: "pkcs7"
  };
}

function posterOf(ctx, item) {
  if (String(ctx.settings.posterMode || "url") !== "url") return undefined;
  const candidates = item ? [item.thumbImg, item.thumb, item.cover, item.cover_thumb] : [];
  for (const raw of candidates) {
    const url = pickImage(raw);
    if (!/^https?:\/\//i.test(url) || url.length > 8192 || /[\x00-\x20\x7f]/.test(url)) continue;
    try { ctx.url.origin(url); } catch (_) { continue; }
    // 传图片对象交给宿主原生解密
    return { url: url, decode: imageDecodeSpec(ctx) };
  }
  return undefined;
}

function failureInfo(error) {
  try { return JSON.parse(String(error && error.message || "").split("WBX_ERROR:")[1]); } catch (_) {
    return { code: error && error.code || "ERROR", message: String(error && error.message || error || "未知错误"), details: error && error.details || {} };
  }
}
function failureCode(error) {
  if (error && typeof error.code === "string") return error.code;
  try { return JSON.parse(String(error && error.message || "").split("WBX_ERROR:")[1]).code || ""; } catch (_) { return ""; }
}
function checkCancelled(ctx, error) {
  ctx.signal.throwIfAborted();
  if (failureCode(error) === "CANCELLED" || error && error.name === "AbortError") throw error;
}

/* ==========================================================================
 * HTTP / pwa 封装
 * ========================================================================== */

function sha256Hex(ctx, text) {
  try { return ctx.crypto.hash("SHA256", text); }
  catch (e) { return ctx.crypto.hash("sha256", text); }
}

function buildPwaBody(ctx, biz, oauthId) {
  const ts = Date.now();
  const inner = {
    oauth_type: "pwa", trace_id: "", aff_x_code: "", version: "7.6.2",
    timestamp: ts, oauth_id: oauthId
  };
  Object.keys(biz).forEach(function (k) { inner[k] = biz[k]; });
  const plain = JSON.stringify(inner);
  const cipher = aesCfb128(utf8Bytes(PWA_KEY), utf8Bytes(PWA_IV), utf8Bytes(plain), false);
  const dataHex = bytesToHex(cipher);
  const base = "client=pwa&data=" + dataHex + "&timestamp=" + String(ts);
  const sign = ctx.crypto.md5(sha256Hex(ctx, base + PWA_KEY));
  return base + "&sign=" + sign;
}

function decryptPwaData(ctx, outer) {
  const hex = String((outer && outer.data) || "");
  if (!hex) throw new Error("响应缺少 data");
  const plain = aesCfb128(utf8Bytes(PWA_KEY), utf8Bytes(PWA_IV), hexToBytes(hex), true);
  return JSON.parse(utf8Text(plain).trim());
}

async function pwaCallOnce(ctx, host, biz) {
  const oauth = String(ctx.settings.oauthId || "1").trim();
  if (!/^[0-9]+$/.test(oauth)) {
    ctx.fail("CONFIG_REQUIRED", "oauthId 需填写服务端存在的数字用户 id（默认 1）", { fields: ["oauthId"] });
  }
  ctx.signal.throwIfAborted();
  const body = buildPwaBody(ctx, biz, oauth);
  let resp;
  try {
    resp = await ctx.http.post(host.replace(/\/+$/, "") + "/pwa.php", {
      text: body,
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": PWA_USER_AGENT },
      responseType: "text",
      timeoutMs: 15000, maxResponseBytes: 4 * 1024 * 1024
    });
  } catch (e) {
    // 取消必须原样抛出，其余网络/解析异常统一映射为 NETWORK
    checkCancelled(ctx, e);
    ctx.fail("NETWORK", "无法连接接口：" + host, { recoverable: true });
  }
  ctx.signal.throwIfAborted();
  if (!resp || resp.status < 200 || resp.status >= 300) {
    ctx.fail("NETWORK", "接口请求失败（HTTP " + String(resp && resp.status) + "）：" + host,
      { httpStatus: resp && resp.status });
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
  try {
    inner = decryptPwaData(ctx, outer);
  } catch (e) {
    ctx.fail("INVALID_RESPONSE", "接口响应解密失败");
  }
  return inner || {};
}

/* 网络失败或成功状态空响应时轮换；明确鉴权、业务错误不切换。 */
async function pwaCall(ctx, host, biz) {
  const manual = String(ctx.settings.host || "").trim();
  const candidates = [];
  const push = function (h) {
    if (!h) return;
    let u = h;
    if (!/^https?:\/\//.test(u)) u = "https://" + u;
    u = u.replace(/\/+$/, "") + "/";
    if (candidates.indexOf(u) < 0) candidates.push(u);
  };
  push(host);
  if (!manual) {
    for (let i = 0; i < FALLBACK_HOSTS.length; i++) push(FALLBACK_HOSTS[i]);
  }
  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    if (i > 0) ctx.log("warn", "接口线路切换 → " + candidates[i]);
    try {
      const inner = await pwaCallOnce(ctx, candidates[i], biz);
      if (i > 0) resolvedHost = candidates[i];
      return inner;
    } catch (e) {
      lastErr = e;
      checkCancelled(ctx, e);
      const info = failureInfo(e);
      if (failureCode(e) !== "NETWORK" && !(failureCode(e) === "INVALID_RESPONSE" && info.details && info.details.stage === "empty_response")) throw e;
      if (i === candidates.length - 1) throw e;
    }
  }
  throw lastErr;
}

function expectOk(ctx, inner, fallback) {
  if (!inner || Number(inner.status) !== 1) {
    const msg = inner && inner.msg ? String(inner.msg) : (fallback || "接口返回异常");
    if (/不存在|已下架|删除/.test(msg)) ctx.fail("NOT_FOUND", msg);
    if (/服务器异常/.test(msg)) {
      ctx.fail("AUTH_REQUIRED", "服务端拒绝请求：请检查配置中的身份 ID（oauthId）是否为可用数字用户", {
        fields: ["oauthId"], recoverable: true
      });
    }
    if (/付费|解锁|登录|权限/.test(msg)) ctx.fail("AUTH_REQUIRED", msg);
    ctx.fail("INVALID_RESPONSE", msg);
  }
  return inner.data;
}

/* ---------------- 业务接口 ---------------- */

async function systemConfig(ctx, host) {
  const inner = await pwaCall(ctx, host, { mod: "system", code: "index", data: {} });
  try { return expectOk(ctx, inner); } catch (e) { checkCancelled(ctx, e); return null; }
}

async function feedPage(ctx, host, page) {
  const inner = await pwaCall(ctx, host, { mod: "index", code: "home", page: page });
  const data = expectOk(ctx, inner, "推荐流加载失败");
  return Array.isArray(data) ? data : [];
}

async function navBlocks(ctx, host, navId, page) {
  const inner = await pwaCall(ctx, host, {
    limit: 20, page: page, id: navId, mod: "element", code: "getConstructById"
  });
  const data = expectOk(ctx, inner, "分类列表加载失败");
  return Array.isArray(data) ? data : [];
}

async function dramaPage(ctx, host, page) {
  const inner = await pwaCall(ctx, host, {
    limit: 20, page: page, pay_type: "all", sort: "all",
    category_ids: "", mod: "aidrama", code: "home"
  });
  const data = expectOk(ctx, inner, "短剧列表加载失败");
  return data && typeof data === "object" ? data : {};
}

async function videoDetail(ctx, host, videoId) {
  const inner = await pwaCall(ctx, host, {
    mod: "index", code: "detail_v1", id: Number(videoId), ik: "id",
    time: 0, token: "", host: host.replace(/\/+$/, "") + "/"
  });
  if (!inner || Number(inner.status) !== 1) {
    const msg = String((inner && inner.msg) || "");
    if (/不存在|已下架|删除/.test(msg)) return null;
    expectOk(ctx, inner, "视频详情加载失败");
  }
  return inner.data;
}

async function dramaEpisodes(ctx, host, dramaId) {
  const inner = await pwaCall(ctx, host, {
    mod: "aidrama", code: "episodes", drama_id: Number(dramaId), ik: "drama_id"
  });
  const data = expectOk(ctx, inner, "剧集加载失败");
  return (data && Array.isArray(data.list)) ? data.list : [];
}

/* ==========================================================================
 * 主机解析
 * ========================================================================== */

let resolvedHost = null;

async function getHost(ctx) {
  const manual = String(ctx.settings.host || "").trim();
  if (manual) {
    let h = /^https?:\/\//.test(manual) ? manual : "https://" + manual;
    return h.slice(-1) === "/" ? h : h + "/";
  }
  if (!resolvedHost) resolvedHost = DEFAULT_HOST;
  return resolvedHost;
}

/* ==========================================================================
 * 卡片
 * ========================================================================== */

function isVideo(v) {
  return !!v && v.id !== undefined && v.uuid !== undefined && v.title !== undefined;
}

const MAX_TITLE = 240;

function videoCard(ctx, v) {
  const out = {
    id: makeId("v", v.id, v.title, pickImage(v.thumbImg) || v.thumb),
    title: String(v.title || "未命名").slice(0, MAX_TITLE),
    kind: "movie"
  };
  const bits = [];
  const dur = fmtDuration(v.duration);
  if (dur) bits.push(dur);
  if (v.nickName) bits.push(String(v.nickName));
  if (v.video_tag_name) bits.push(String(v.video_tag_name));
  if (Number(v.coins) > 0) bits.push("付费 " + String(v.coins) + " 金币");
  if (bits.length) out.subtitle = bits.join(" · ").slice(0, 1024);
  const poster = posterOf(ctx, v);
  if (poster) out.poster = poster;
  return out;
}

function dramaCard(ctx, d) {
  const out = {
    id: makeId("d", d.id, d.title, pickImage(d.thumbImg) || d.cover || d.thumb),
    title: String(d.title || "未命名短剧").slice(0, MAX_TITLE),
    kind: "series"
  };
  const bits = [];
  if (d.update_status) bits.push(String(d.update_status));
  if (Number(d.total_episodes) > 0) bits.push("共 " + String(d.total_episodes) + " 集");
  if (Number(d.coins) > 0) bits.push(String(d.coins) + " 金币/集");
  if (bits.length) out.subtitle = bits.join(" · ").slice(0, 1024);
  const poster = posterOf(ctx, d);
  if (poster) out.poster = poster;
  return out;
}

function flattenVideos(blocks) {
  const seen = Object.create(null);
  const rows = [];
  for (let i = 0; i < blocks.length; i++) {
    const list = (blocks[i] && blocks[i].list) || [];
    for (let j = 0; j < list.length; j++) {
      const v = list[j];
      if (!isVideo(v) || v.is_hide) continue;
      if (seen[String(v.id)]) continue;
      seen[String(v.id)] = 1;
      rows.push(v);
    }
  }
  return rows;
}

/* ==========================================================================
 * 源定义
 * ========================================================================== */

async function listImpl(ctx, cat, page) {
  const host = await getHost(ctx);
  let items = [];
  let next = null;

  if (cat === "drama") {
    const data = await dramaPage(ctx, host, page);
    const rows = Array.isArray(data.list) ? data.list : [];
    items = rows.map(function (d) { return dramaCard(ctx, d); });
    const more = data.has_more !== undefined ? !!data.has_more : (rows.length > 0 && page < 200);
    next = more && rows.length ? String(page + 1) : null;
  } else if (cat.indexOf("nav:") === 0) {
    const navId = Number(cat.slice(4));
    if (!Number.isSafeInteger(navId) || navId <= 0) ctx.fail("INVALID_RESPONSE", "分类参数无效");
    const blocks = await navBlocks(ctx, host, navId, page);
    const rows = flattenVideos(blocks);
    items = rows.map(function (v) { return videoCard(ctx, v); });
    next = blocks.length && page < 30 ? String(page + 1) : null;
  } else {
    if (cat !== "home") ctx.fail("INVALID_RESPONSE", "分类已失效，请重新选择分类");
    const rows = await feedPage(ctx, host, page);
    items = rows.filter(isVideo).map(function (v) { return videoCard(ctx, v); });
    next = rows.length && page < 50 ? String(page + 1) : null;
  }

  ctx.log("info", "list cat=" + cat + " page=" + page + " items=" + items.length +
    " host=" + (resolvedHost || host));
  if (!items.length && page === 1 && ctx.settings.diag !== false) {
    return {
      items: [diagCard(ctx,
        "第 1 页返回 0 条。\n分类=" + cat +
        "\n线路=" + (resolvedHost || host) +
        "\noauth_id=" + String(ctx.settings.oauthId || "1") +
        "\n若分类本身为空可忽略；否则请检查网络/身份 ID。")],
      nextCursor: null
    };
  }
  return { items: items, nextCursor: next };
}

WeBox.define({
  api: "1.5",
  id: "dev.dsp91.official",
  name: "91短视频",
  version: "1.0.0",
  requires: ["crypto", "imageDecoder"],
  cache: { list: 120, detail: 60, filters: 3600 },

  settings: { fields: [
    { key: "host", label: "接口地址（留空用默认）", type: "url", default: "",
      help: "默认 https://api4.cdpebyuwy.cc/，不可达时自动轮换备用主机 https://api4.gphphyshf.cc/" },
    { key: "oauthId", label: "身份 ID（oauth_id）", type: "text", default: "1", maxLength: 20,
      help: "必须是服务端存在的数字用户 id；默认 1 为游客身份。非数字会报服务器异常" },
    { key: "searchScope", label: "搜索范围", type: "select", default: "short",
      options: [{ label: "短视频", value: "short" }, { label: "长视频", value: "long" }] },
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
      help: "仅当内置密钥失效时填写；32/48/64 位十六进制（ASCII 密钥转为 hex；格式无效或 key/iv 不成对时回退内置值）" },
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
    let navs = FALLBACK_NAV;
    try {
      const host = await getHost(ctx);
      const conf = await systemConfig(ctx, host);
      const list = (conf && conf.nav_list) || [];
      if (list.length) {
        navs = list.map(function (n) { return { id: n.id, name: String(n.name || "") }; });
      }
    } catch (e) {
      checkCancelled(ctx, e);
      // 配置不可用时用内置分类，不阻断浏览
    }
    const options = [{ label: "推荐", value: "home" }];
    for (let i = 0; i < navs.length; i++) {
      const n = navs[i];
      if (Number(n.id) === 1) continue; // 推荐已用首页流，避免重复
      if (!n.name) continue;
      options.push({ label: n.name.slice(0, 80), value: "nav:" + String(n.id) });
    }
    options.push({ label: "短剧", value: "drama" });
    return [{
      key: "category", label: "分类", type: "select", default: "home",
      searchable: true, options: options
    }];
  },

  async list(ctx, req) {
    const cat = String((req.filters && req.filters.category) || "home");
    let page = 1;
    try {
      page = cursorPage(req.cursor);
    } catch (e) {
      ctx.fail("INVALID_RESPONSE", "分页游标无效");
    }
    try {
      return await listImpl(ctx, cat, page);
    } catch (e) {
      checkCancelled(ctx, e);
      const info = failureInfo(e);
      const msg = "[" + failureCode(e) + "] " + info.message +
        "\n分类=" + cat + "  页=" + page +
        "\n线路=" + (resolvedHost || "(未确定)") +
        (info.details && info.details.stage ? "\n阶段=" + info.details.stage : "");
      ctx.log("error", msg);
      if (ctx.settings.diag === false) throw e;
      return { items: [diagCard(ctx, msg)], nextCursor: null };
    }
  },

  async search(ctx, req) {
    const query = String(req.query || "").trim();
    if (!query) return { items: [], nextCursor: null };
    const host = await getHost(ctx);
    const page = cursorPage(req.cursor);
    const type = String(ctx.settings.searchScope) === "long" ? 7 : 6;
    const inner = await pwaCall(ctx, host, {
      limit: 30, mod: "index", code: "search_v1", page: page, type: type, key: query
    });
    const data = expectOk(ctx, inner, "搜索失败");
    const rows = Array.isArray(data) ? data : [];
    const items = rows.filter(isVideo).map(function (v) { return videoCard(ctx, v); });
    return { items: items, nextCursor: rows.length && page < 100 ? String(page + 1) : null };
  },

  async detail(ctx, req) {
    if (isDiagId(req.id)) {
      const msg = diagTextOf(req.id);
      return {
        id: req.id,
        title: "加载诊断",
        kind: "unknown",
        summary: (msg || "无详细信息") +
          "\n\n排障建议：\n" +
          "1. 下拉刷新重试；\n" +
          "2. 配置 → 身份 ID 填 1（必须是服务端存在的数字用户 id）；\n" +
          "3. 主线路不可达时会自动切换备用线路（api4.gphphyshf.cc）；\n" +
          "4. 仍失败可在配置里手动填接口地址：https://api4.gphphyshf.cc/",
        groups: []
      };
    }
    const v = parseId(req.id);
    const host = await getHost(ctx);

    if (v.k === "d") {
      let eps = [];
      try {
        const list = await dramaEpisodes(ctx, host, v.i);
        eps = list.map(function (e, i) {
          const name = String(e.title || ("第" + (i + 1) + "集")).slice(0, MAX_TITLE);
          return { id: String(e.id), name: e.is_locked ? name + " · 需解锁" : name };
        });
      } catch (e) {
        checkCancelled(ctx, e);
        throw e;
      }
      const out = {
        id: req.id, title: v.n || undefined, kind: "series",
        groups: eps.length ? [{ id: "main", name: "剧集", episodes: eps }] : []
      };
      if (!out.title) delete out.title;
      const poster = posterOf(ctx, { thumb: v.p });
      if (poster) out.poster = poster;
      return out;
    }

    const d = await videoDetail(ctx, host, v.i);
    if (!d) {
      return {
        id: req.id, title: v.n || undefined, kind: "movie",
        groups: [{ id: "main", name: "正片", episodes: [{ id: "v", name: "正片" }] }]
      };
    }
    const previewOnly = !d.playUrl && !d.full_m3u8;
    const out = {
      id: req.id, title: String(d.title || v.n || "未命名").slice(0, MAX_TITLE), kind: "movie",
      groups: [{
        id: "main", name: "线路",
        episodes: [{ id: "v", name: previewOnly ? "试看（完整版需解锁）" : "正片" }]
      }]
    };
    const bits = [];
    const dur = fmtDuration(d.duration);
    if (dur) bits.push(dur);
    if (d.nickName) bits.push(String(d.nickName));
    if (d.video_tag_name) bits.push(String(d.video_tag_name));
    if (Number(d.coins) > 0) bits.push(Number(d.coins) + " 金币");
    if (bits.length) out.subtitle = bits.join(" · ").slice(0, 1024);
    if (d.descriptions) out.summary = String(d.descriptions).slice(0, 65536);
    const poster = posterOf(ctx, d);
    if (poster) out.poster = poster;
    return out;
  },

  async play(ctx, req) {
    if (req.groupId && String(req.groupId) !== "main") {
      ctx.fail("NOT_FOUND", "线路不存在，请重新打开详情");
    }
    const v = parseId(req.contentId);
    const host = await getHost(ctx);

    if (v.k === "d") {
      const list = await dramaEpisodes(ctx, host, v.i);
      let ep = null;
      for (let i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(req.episodeId)) { ep = list[i]; break; }
      }
      if (!ep) ctx.fail("NOT_FOUND", "该集已下架，请重新打开详情");
      const url = String(ep.full_m3u8 || "");
      if (!url) ctx.fail("AUTH_REQUIRED", "该集需在官方 App 内解锁后播放");
      return { sources: [{
        id: "main", name: String(ep.title || "正片").slice(0, MAX_TITLE),
        url: url, mime: "application/vnd.apple.mpegurl"
      }] };
    }

    // 播放地址是一次性签名，必须重新取（refresh 与普通播放一致处理）
    const d = await videoDetail(ctx, host, v.i);
    if (!d) ctx.fail("NOT_FOUND", "视频不存在或已下架");
    // full_m3u8 优先，playUrl 回退
    let url = String(d.full_m3u8 || d.playUrl || "");
    let name = "正片";
    if (!url) {
      const pv = d.preview_sources || {};
      url = String(pv.url_264 || pv.url_265 || "");
      name = "试看（无完整地址）";
    }
    if (!url) ctx.fail("AUTH_REQUIRED", "该视频需购买或登录后播放");
    return { sources: [{
      id: "main", name: name, url: url, mime: "application/vnd.apple.mpegurl"
    }] };
  }
});
