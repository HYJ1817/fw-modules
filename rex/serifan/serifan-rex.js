/* 涩里番 · Rex 0.1.0
 * 直连站点 API，游客会话独立；不读取、不上传用户账号凭据。
 * 列表、搜索、详情与多线路播放；封面为站点加密图，暂不展示。
 */
var WidgetMetadata = {
  id: "hyj1817.serifan.rex",
  title: "涩里番",
  version: "0.1.4",
  requiredVersion: "0.0.2",
  author: "HYJ1817",
  description: "热门、分类、搜索、详情与多线路播放。直接读取站点 API，游客会话独立。",
  site: "https://dvfu3r1d1g0kn.cloudfront.net",
  detailCacheDuration: 0,
  globalParams: [
    { name: "multiSource", title: "聚合播放", type: "enumeration", value: "enabled", enumOptions: [
      { title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }
    ] },
    { name: "coverMode", title: "封面", type: "enumeration", value: "first6", enumOptions: [
      { title: "前 6 条", value: "first6" }, { title: "前 3 条", value: "first3" },
      { title: "全部（较慢）", value: "all" }, { title: "关闭", value: "off" }
    ] }
  ],
  modules: [
    { id: "hot", title: "热门", functionName: "loadHot", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "latest", title: "最新", functionName: "loadLatest", type: "video", cacheDuration: 0,
      params: [{ name: "page", title: "页码", type: "page", value: "1" }] },
    { id: "categories", title: "分类", functionName: "loadCategory", type: "video", cacheDuration: 0,
      params: [
        { name: "mediaType", title: "类型", type: "enumeration", value: "1", enumOptions: [
          { title: "视频", value: "1" }, { title: "抖音", value: "2" }, { title: "动漫", value: "3" },
          { title: "短剧", value: "8" }
        ] },
        { name: "sort", title: "排序", type: "enumeration", value: "1", enumOptions: [
          { title: "最新上架", value: "1" }, { title: "最多观看", value: "2" }, { title: "最多收藏", value: "3" }
        ] },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "searchVideos", title: "搜索", functionName: "search", type: "video", cacheDuration: 0,
      params: [
        { name: "keyword", title: "关键词", type: "input" },
        { name: "page", title: "页码", type: "page", value: "1" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0, params: [] }
  ],
  search: { id: "search", title: "涩里番搜索", functionName: "search",
    params: [
      { name: "keyword", title: "关键词", type: "input" },
      { name: "page", title: "页码", type: "page", value: "1" }
    ] }
};

var SLF_BASE = "https://dvfu3r1d1g0kn.cloudfront.net";
var SLF_UA = "DevType=ayase mobile;SysType=h5_android;Ver=2.1.2;BuildID=Chrome 156.0.8078.47";
var SLF_RESP_KEY = "vEukA&w15z4VAD3kAY#fkL#rBnU!WDhN";
var SLF_REQ_KEY = "jR6dO6fT1yD9zY7u";
var SLF_LINK = "slf:";
var SLF_IMG_HOST = "https://wiycpic.xqzrsn.cn/";
var SLF_IMG_KEY = [50, 48, 49, 57, 121, 115, 97, 112, 112, 55, 53, 50, 55];
var slfTokenCache = null;

function slfClean(value, max) {
  var text = String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return max ? text.slice(0, max) : text;
}
function slfId(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  var id = String(value).trim();
  return /^[0-9]{1,18}$/.test(id) ? id : "";
}
function slfLink(id) { return SLF_LINK + id; }
function slfParseLink(value) {
  if (typeof value !== "string") return "";
  var text = value.trim();
  if (/^slf%3a/i.test(text)) {
    try { text = decodeURIComponent(text); } catch (e) { return ""; }
  }
  return text.indexOf(SLF_LINK) === 0 ? slfId(text.slice(SLF_LINK.length)) : "";
}
function slfPage(params) {
  var raw = String(params && params.page != null ? params.page : "1").trim();
  return /^[1-9][0-9]{0,6}$/.test(raw) ? raw : "1";
}
function slfError(message) { return new Error("涩里番：" + message); }
function slfHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\/[^\s/?#@]+(?:[/?#][^\s]*)?$/i.test(value) && !/[\u0000-\u001f\u007f]/.test(value);
}

var SLF_B64MAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function slfB64Decode(str) {
    var idx = [], i, ch, p, n, out = [], v, rem, sig;
    for (i = 0; i < str.length; i++) {
      ch = str.charAt(i);
      if (ch === '=') break;
      p = SLF_B64MAP.indexOf(ch);
      if (p < 0) break;
      idx.push(p);
    }
    sig = Math.floor(idx.length * 6 / 8);
    n = Math.floor(idx.length / 4) * 4;
    for (i = 0; i < n; i += 4) {
      v = (idx[i] << 18) | (idx[i + 1] << 12) | (idx[i + 2] << 6) | idx[i + 3];
      out.push((v >> 16) & 255, (v >> 8) & 255, v & 255);
    }
    rem = idx.length % 4;
    if (rem === 2) {
      v = (idx[idx.length - 2] << 18) | (idx[idx.length - 1] << 12);
      out.push((v >> 16) & 255);
    } else if (rem === 3) {
      v = (idx[idx.length - 3] << 18) | (idx[idx.length - 2] << 12) | (idx[idx.length - 1] << 6);
      out.push((v >> 16) & 255, (v >> 8) & 255);
    }
    return out.slice(0, sig);
  }

  function slfB64Encode(bytes) {
    var out = '', i, v;
    for (i = 0; i < bytes.length; i += 3) {
      v = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += SLF_B64MAP.charAt((v >> 18) & 63) + SLF_B64MAP.charAt((v >> 12) & 63);
      out += i + 1 < bytes.length ? SLF_B64MAP.charAt((v >> 6) & 63) : '=';
      out += i + 2 < bytes.length ? SLF_B64MAP.charAt(v & 63) : '=';
    }
    return out;
  }

  
  var SLF_K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function slfSha256(bytes) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var len = bytes.length, total, m, i, j, w = new Array(64);
    var a, b, c, d, e, f, g, h, S0, S1, ch, maj, t1, t2;
    total = Math.ceil((len + 9) / 64) * 64;
    m = new Uint8Array(total);
    for (i = 0; i < len; i++) m[i] = bytes[i];
    m[len] = 0x80;
    var bits = len * 8;
    m[total - 1] = bits & 255;
    m[total - 2] = (bits >>> 8) & 255;
    m[total - 3] = (bits >>> 16) & 255;
    m[total - 4] = (bits >>> 24) & 255;
    for (i = 0; i < total; i += 64) {
      for (j = 0; j < 16; j++) {
        w[j] = (m[i + j * 4] << 24) | (m[i + j * 4 + 1] << 16) | (m[i + j * 4 + 2] << 8) | m[i + j * 4 + 3];
      }
      for (j = 16; j < 64; j++) {
        S0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        S1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + S0 + w[j - 7] + S1) | 0;
      }
      a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
      for (j = 0; j < 64; j++) {
        S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        ch = (e & f) ^ (~e & g);
        t1 = (h + S1 + ch + SLF_K256[j] + w[j]) | 0;
        S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        maj = (a & b) ^ (a & c) ^ (b & c);
        t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) {
      out[i * 4] = (H[i] >>> 24) & 255; out[i * 4 + 1] = (H[i] >>> 16) & 255;
      out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255;
    }
    return out;
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  
  var SLF_SBOX = null, SLF_INV_SBOX = null, SLF_RCON = null;
  var SLF_M9 = null, SLF_M11 = null, SLF_M13 = null, SLF_M14 = null;

  function slfInitAesTables() {
    if (SLF_SBOX) return;
    SLF_SBOX = new Uint8Array(256);
    SLF_INV_SBOX = new Uint8Array(256);
    SLF_RCON = new Uint8Array(11);
    var p = 1, q = 1, i, x, s, t;
    do {
      p = (p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;
      if (q & 0x80) q ^= 0x09;
      x = q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4);
      SLF_SBOX[p] = (x ^ 0x63) & 0xff;
    } while (p !== 1);
    SLF_SBOX[0] = 0x63;
    for (i = 0; i < 256; i++) SLF_INV_SBOX[SLF_SBOX[i]] = i;
    SLF_RCON[1] = 0x01;
    for (i = 2; i <= 10; i++) SLF_RCON[i] = (SLF_RCON[i - 1] << 1) ^ (SLF_RCON[i - 1] & 0x80 ? 0x11b : 0);
    SLF_M9 = new Uint8Array(256);
    SLF_M11 = new Uint8Array(256);
    SLF_M13 = new Uint8Array(256);
    SLF_M14 = new Uint8Array(256);
    for (i = 0; i < 256; i++) {
      SLF_M9[i] = slfMul(i, 9);
      SLF_M11[i] = slfMul(i, 11);
      SLF_M13[i] = slfMul(i, 13);
      SLF_M14[i] = slfMul(i, 14);
    }
  }

  function rotl8(x, n) { return ((x << n) | (x >>> (8 - n))) & 0xff; }
  function slfXtime(b) { return ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff; }
  function slfMul(a, b) {
    var r = 0;
    while (b) { if (b & 1) r ^= a; a = slfXtime(a); b >>= 1; }
    return r;
  }

  function slfExpandKey(key) {
    var Nk = key.length / 4, Nr = Nk + 6, i, t, s;
    var w = new Uint8Array(16 * (Nr + 1));
    w.set(key);
    for (i = Nk; i < 4 * (Nr + 1); i++) {
      t = [(i - 1) * 4, (i - 1) * 4 + 1, (i - 1) * 4 + 2, (i - 1) * 4 + 3];
      if (i % Nk === 0) {
        s = w[t[0]];
        w[i * 4] = w[(i - Nk) * 4] ^ SLF_SBOX[w[t[1]]] ^ SLF_RCON[i / Nk];
        w[i * 4 + 1] = w[(i - Nk) * 4 + 1] ^ SLF_SBOX[w[t[2]]];
        w[i * 4 + 2] = w[(i - Nk) * 4 + 2] ^ SLF_SBOX[w[t[3]]];
        w[i * 4 + 3] = w[(i - Nk) * 4 + 3] ^ SLF_SBOX[s];
      } else if (Nk > 6 && i % Nk === 4) {
        w[i * 4] = w[(i - Nk) * 4] ^ SLF_SBOX[w[t[0]]];
        w[i * 4 + 1] = w[(i - Nk) * 4 + 1] ^ SLF_SBOX[w[t[1]]];
        w[i * 4 + 2] = w[(i - Nk) * 4 + 2] ^ SLF_SBOX[w[t[2]]];
        w[i * 4 + 3] = w[(i - Nk) * 4 + 3] ^ SLF_SBOX[w[t[3]]];
      } else {
        w[i * 4] = w[(i - Nk) * 4] ^ w[t[0]];
        w[i * 4 + 1] = w[(i - Nk) * 4 + 1] ^ w[t[1]];
        w[i * 4 + 2] = w[(i - Nk) * 4 + 2] ^ w[t[2]];
        w[i * 4 + 3] = w[(i - Nk) * 4 + 3] ^ w[t[3]];
      }
    }
    return { w: w, Nr: Nr };
  }

  function slfDecryptBlock(block, ks) {
    var s = new Uint8Array(block), r, i, t, a0, a1, a2, a3;
    for (i = 0; i < 16; i++) s[i] ^= ks.w[ks.Nr * 16 + i];
    for (r = ks.Nr - 1; r >= 1; r--) {
      
      t = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = t;
      t = s[2]; s[2] = s[10]; s[10] = t;
      t = s[6]; s[6] = s[14]; s[14] = t;
      t = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = t;
      
      for (i = 0; i < 16; i++) s[i] = SLF_INV_SBOX[s[i]];
      
      for (i = 0; i < 16; i++) s[i] ^= ks.w[r * 16 + i];
      
      for (i = 0; i < 4; i++) {
        a0 = s[i * 4]; a1 = s[i * 4 + 1]; a2 = s[i * 4 + 2]; a3 = s[i * 4 + 3];
        s[i * 4] = SLF_M14[a0] ^ SLF_M11[a1] ^ SLF_M13[a2] ^ SLF_M9[a3];
        s[i * 4 + 1] = SLF_M9[a0] ^ SLF_M14[a1] ^ SLF_M11[a2] ^ SLF_M13[a3];
        s[i * 4 + 2] = SLF_M13[a0] ^ SLF_M9[a1] ^ SLF_M14[a2] ^ SLF_M11[a3];
        s[i * 4 + 3] = SLF_M11[a0] ^ SLF_M13[a1] ^ SLF_M9[a2] ^ SLF_M14[a3];
      }
    }
   
    t = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = t;
    t = s[2]; s[2] = s[10]; s[10] = t;
    t = s[6]; s[6] = s[14]; s[14] = t;
    t = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = t;
    for (i = 0; i < 16; i++) s[i] = SLF_INV_SBOX[s[i]];
    for (i = 0; i < 16; i++) s[i] ^= ks.w[i];
    return s;
  }

  function slfAesCbcDecrypt(key, iv, ct) {
    slfInitAesTables();
    var ks = slfExpandKey(key);
    var prev = iv.slice(0), out = [], i, j, blk, plain, n;
    n = Math.floor(ct.length / 16);
    for (i = 0; i < n; i++) {
      blk = ct.slice(i * 16, i * 16 + 16);
      plain = slfDecryptBlock(blk, ks);
      for (j = 0; j < 16; j++) out.push(plain[j] ^ prev[j]);
      prev = blk;
    }
    return out;
  }

  
  function slfUriBytes(P) {
    var C = encodeURIComponent(P), D = [], R, U, hi;
    for (R = 0; R < C.length; R++) {
      U = C.charAt(R);
      if (U === '%') { D.push(parseInt(C.charAt(R + 1) + C.charAt(R + 2), 16)); R += 2; }
      else D.push(U.charCodeAt(0));
    }
    return D;
  }

  function slfUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      var u = new TextEncoder().encode(str), o = [], i;
      for (i = 0; i < u.length; i++) o.push(u[i]);
      return o;
    }
    var r = unescape(encodeURIComponent(str)), p = [], k;
    for (k = 0; k < r.length; k++) p.push(r.charCodeAt(k));
    return p;
  }

  function slfStripPad(bytes) {
    if (!bytes.length) return bytes;
    var pad = bytes[bytes.length - 1], i;
    if (pad < 1 || pad > 16) return bytes;
    for (i = bytes.length - pad; i < bytes.length; i++) if (bytes[i] !== pad) return bytes;
    return bytes.slice(0, bytes.length - pad);
  }

  
  function slfDecrypt(e) {
    var raw = slfB64Decode(e);
    var o = raw.slice(0, 12);
    var rest = raw.slice(12);

    var s = slfUriBytes(SLF_RESP_KEY).concat(o);
    var a = Math.floor(s.length / 2);

    var d1 = slfSha256(s).subarray(8, 24);
    var h = Array.prototype.slice.call(d1).concat(s.slice(0, a));
    var sRest = s.slice(a);

    var m2 = slfSha256(h);
    var m3 = slfSha256(sRest.concat(Array.prototype.slice.call(d1)));

    var key = Array.prototype.slice.call(m2, 0, 8)
      .concat(Array.prototype.slice.call(m3, 8, 24))
      .concat(Array.prototype.slice.call(m2, 24, 32));

    var iv = Array.prototype.slice.call(m3, 0, 4)
      .concat(Array.prototype.slice.call(m2, 12, 16))
      .concat(Array.prototype.slice.call(m2, 16, 20))
      .concat(Array.prototype.slice.call(m3, 28, 32));

    var plain = slfStripPad(slfAesCbcDecrypt(key, iv, rest));

    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(new Uint8Array(plain));
    var str = '', i;
    for (i = 0; i < plain.length; i++) str += String.fromCharCode(plain[i]);
    try { return decodeURIComponent(escape(str)); } catch (x) { return str; }
  }

/* SHA-1 / HMAC-SHA1，用于站点 x-api-key 签名 */
function slfSha1(bytes) {
  var ml = bytes.length, w = [], i;
  for (i = 0; i < ml; i++) w[i >> 2] = (w[i >> 2] || 0) | (bytes[i] << (24 - (i % 4) * 8));
  w[ml >> 2] = (w[ml >> 2] || 0) | (0x80 << (24 - (ml % 4) * 8));
  var n = (((ml + 8) >> 6) + 1) * 16;
  w[n - 1] = ml * 8;
  var h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
  var a, b, c, d, e, f, k, t, x, j;
  for (j = 0; j < n; j += 16) {
    a = h0; b = h1; c = h2; d = h3; e = h4;
    for (i = 0; i < 80; i++) {
      if (i < 16) x = w[j + i] | 0;
      else {
        x = w[j + ((i + 13) % 16)] ^ w[j + ((i + 8) % 16)] ^ w[j + ((i + 2) % 16)] ^ w[j + (i % 16)];
        x = ((x << 1) | (x >>> 31)) | 0;
        w[j + (i % 16)] = x;
      }
      if (i < 20) { f = (b & c) | ((~b) & d); k = 0x5A827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
      else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      t = (((a << 5) | (a >>> 27)) + f + e + k + x) | 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  var out = [], hs = [h0, h1, h2, h3, h4];
  for (i = 0; i < 5; i++) out.push((hs[i] >>> 24) & 255, (hs[i] >>> 16) & 255, (hs[i] >>> 8) & 255, hs[i] & 255);
  return out;
}
function slfHmacSha1Hex(keyText, message) {
  var key = slfUtf8Bytes(keyText), i;
  if (key.length > 64) key = slfSha1(key);
  while (key.length < 64) key.push(0);
  var ipad = [], opad = [];
  for (i = 0; i < 64; i++) { ipad.push(key[i] ^ 0x36); opad.push(key[i] ^ 0x5C); }
  var inner = slfSha1(ipad.concat(slfUtf8Bytes(message)));
  var outer = slfSha1(opad.concat(inner));
  var hex = "";
  for (i = 0; i < outer.length; i++) hex += (outer[i] < 16 ? "0" : "") + outer[i].toString(16);
  return hex;
}
function slfNonce() {
  var s = "", i;
  for (i = 0; i < 32; i++) s += "0123456789abcdef".charAt(Math.floor(Math.random() * 16));
  s = s.slice(0, 12) + "4" + s.slice(13, 16) + ((parseInt(s.charAt(16), 16) & 3) | 8).toString(16) + s.slice(17);
  return s.slice(0, 8) + "-" + s.slice(8, 12) + "-" + s.slice(12, 16) + "-" + s.slice(16, 20) + "-" + s.slice(20);
}
function slfSign(token, path, ua) {
  var ts = Math.floor(Date.now() / 1000);
  var nonce = slfNonce();
  var msg = (token || "") + "&" + path + "&" + (ua || "") + "&" + ts + "&" + nonce;
  return "timestamp=" + ts + ";sign=" + slfHmacSha1Hex(SLF_REQ_KEY, msg) + ";nonce=" + nonce;
}

async function slfPost(path, body, token, ua) {
  if (typeof ua !== "string") ua = SLF_UA;
  var headers = {
    "Content-Type": "application/json",
    "X-User-Agent": ua,
    "Authorization": token || "",
    "x-api-key": slfSign(token || "", path, ua)
  };
  var response;
  try {
    response = await Widget.http.post(SLF_BASE + path, JSON.stringify(body || {}), { headers: headers, timeout: 20000 });
  } catch (e) {
    throw slfError("请求失败，请检查网络或代理");
  }
  var status = Number(response && response.statusCode);
  if (status >= 400) throw slfError("接口返回 HTTP " + status);
  var data = response && response.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data.replace(/^\uFEFF/, "")); }
    catch (e) { throw slfError("响应不是 JSON"); }
  }
  if (!data || typeof data !== "object") throw slfError("响应格式不符");
  if (data.hash === true && typeof data.data === "string") {
    try { data.data = JSON.parse(slfDecrypt(data.data)); data.hash = false; }
    catch (e) { throw slfError("响应解密失败，站点密钥可能已更新"); }
  }
  return data;
}

async function slfGuest() {
  if (slfTokenCache && slfTokenCache.exp > Date.now()) return slfTokenCache.token;
  var r = await slfPost("/api/app/login/guest", { devID: "slf-rex-" + Date.now(), affCode: "{}" }, "");
  if (!r || r.code !== 200 || !r.data || !r.data.token) throw slfError("游客登录失败");
  slfTokenCache = { token: r.data.token, exp: Date.now() + 20 * 60 * 1000 };
  return slfTokenCache.token;
}

async function slfApi(path, body) {
  var token = await slfGuest();
  var r = await slfPost(path, body, token);
  if (r.code === 1002) {
    slfTokenCache = null;
    token = await slfGuest();
    r = await slfPost(path, body, token);
  }
  if (r.code !== 200) throw slfError(slfClean(r.tip || r.msg || ("接口错误 " + r.code), 160));
  return r.data;
}

function slfToBytes(value) {
  if (!value) return null;
  if (typeof Uint8Array !== "undefined" && value instanceof Uint8Array) return value;
  if (typeof ArrayBuffer !== "undefined" && value instanceof ArrayBuffer) return new Uint8Array(value);
  if (value && typeof value === "object" && typeof value.length === "number" && typeof value.subarray === "function") return value;
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object" && Array.isArray(value.data)) return value.data;
  if (typeof value === "string") {
    try { return slfB64Decode(value.replace(/^data:[^,]*,/, "")); } catch (e) { return null; }
  }
  return null;
}
function slfImageMime(bytes) {
  if (!bytes || bytes.length < 12) return "";
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return "";
}
function slfDecryptImage(bytes) {
  if (!bytes || bytes.length < 6) return bytes;
  if (bytes[0] === 0x88 && bytes[1] === 0xA8 && bytes[2] === 0x30 && bytes[3] === 0xCB && bytes[4] === 0x10 && bytes[5] === 0x76) {
    var n = 6;
    while (n < bytes.length && n % 4 !== 0) { bytes[n] ^= 0xA3; n++; }
    var words = Math.floor((bytes.length - n) / 4);
    for (var w = 0; w < words; w++) {
      var o = n + w * 4;
      bytes[o] ^= 0xA3; bytes[o + 1] ^= 0xA3; bytes[o + 2] ^= 0xA3; bytes[o + 3] ^= 0xA3;
    }
    n += words * 4;
    while (n < bytes.length) { bytes[n] ^= 0xA3; n++; }
    return bytes.subarray ? bytes.subarray(6) : Array.prototype.slice.call(bytes, 6);
  }
  if (!slfImageMime(bytes)) {
    var limit = Math.min(100, bytes.length);
    for (var i = 0; i < limit; i++) bytes[i] ^= SLF_IMG_KEY[i % SLF_IMG_KEY.length];
  }
  return bytes;
}
function slfB64Fast(bytes) {
  if (!bytes || !bytes.length) return "";
  var len = bytes.length, i, v, out = [];
  if (typeof btoa === "function") {
    var chunk = 0x8000, parts = [];
    for (i = 0; i < len; i += chunk) {
      var sub = bytes.subarray ? bytes.subarray(i, i + chunk) : Array.prototype.slice.call(bytes, i, i + chunk);
      parts.push(String.fromCharCode.apply(null, sub));
    }
    return btoa(parts.join(""));
  }
  var cap = Math.ceil(len / 3) * 4;
  var buf = new Uint8Array(cap), p = 0;
  for (i = 0; i + 2 < len; i += 3) {
    v = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 18) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 12) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 6) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt(v & 63);
  }
  var rem = len - i;
  if (rem === 1) {
    v = bytes[i] << 16;
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 18) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 12) & 63);
    buf[p++] = 61; buf[p++] = 61;
  } else if (rem === 2) {
    v = (bytes[i] << 16) | (bytes[i + 1] << 8);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 18) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 12) & 63);
    buf[p++] = SLF_B64MAP.charCodeAt((v >> 6) & 63);
    buf[p++] = 61;
  }
  var text = "", chunkOut = 0x8000;
  for (i = 0; i < p; i += chunkOut) text += String.fromCharCode.apply(null, buf.subarray(i, i + chunkOut));
  return text;
}
async function slfCoverDataUri(path) {
  if (!path || typeof path !== "string") return "";
  var url = /^https?:\/\//i.test(path) ? path : SLF_IMG_HOST + path.replace(/^\/+/, "");
  var response;
  try {
    response = await Widget.http.get(url, { headers: { Accept: "image/*" }, responseType: "arraybuffer", timeout: 15000 });
  } catch (e) {
    try {
      response = await Widget.http.get(url, { headers: { Accept: "image/*" }, timeout: 15000 });
    } catch (e2) {
      return "";
    }
  }
  var raw = response && (response.data !== undefined ? response.data : response);
  if (response && typeof response.base64Data === "string") raw = response.base64Data;
  if (raw && typeof raw === "object" && typeof raw.base64Data === "string") raw = raw.base64Data;
  var bytes = slfToBytes(raw);
  if (!bytes || bytes.length < 32) return "";
  if (bytes.length > 300000) return "";
  bytes = slfDecryptImage(bytes);
  var mime = slfImageMime(bytes);
  if (!mime) return "";
  return "data:" + mime + ";base64," + slfB64Fast(bytes);
}
async function slfAttachCovers(items, raws, params, detail) {
  var mode = String((params && params.coverMode) || "first6");
  var limit = detail ? 1 : (mode === "all" ? items.length : mode === "first3" ? 3 : mode === "off" ? 0 : 6);
  var jobs = [];
  for (var i = 0; i < items.length && i < limit; i++) {
    (function (item, raw) {
      if (!item || !raw || !raw.coverImg) return;
      jobs.push(slfCoverDataUri(raw.coverImg).then(function (uri) {
        if (uri) { item.posterPath = uri; if (detail) item.detailPoster = uri; }
      }).catch(function () {}));
    })(items[i], raws[i]);
  }
  if (jobs.length) await Promise.all(jobs);
  return items;
}

function slfItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = slfId(raw.id), title = slfClean(raw.title, 240);
  if (!id || !title) return null;
  var item = { id: slfLink(id), type: "url", mediaType: "tv", title: title, link: slfLink(id) };
  var desc = slfClean(raw.desc || raw.description, 1000);
  if (desc) item.description = desc;
  var duration = Number(raw.playTime);
  if (isFinite(duration) && duration > 0) item.duration = duration;
  return item;
}
function slfItems(list) {
  var out = [], seen = {}, i;
  if (!Array.isArray(list)) return out;
  for (i = 0; i < list.length; i++) {
    var item = slfItem(list[i]);
    if (item && !seen[item.id]) { seen[item.id] = true; out.push(item); }
  }
  return out;
}
function slfItemsWithRaw(list) {
  var items = [], raws = [], seen = {}, i;
  if (!Array.isArray(list)) return { items: items, raws: raws };
  for (i = 0; i < list.length; i++) {
    var item = slfItem(list[i]);
    if (item && !seen[item.id]) { seen[item.id] = true; items.push(item); raws.push(list[i]); }
  }
  return { items: items, raws: raws };
}

async function slfVideoList(mediaType, sort, params) {
  var page = slfPage(params);
  var data = await slfApi("/api/app/media/video/list", {
    pageSize: 24, pageNum: Number(page), mediaType: Number(mediaType),
    sort: Number(sort), tagId: 0, payType: 1, mediaTime: 4
  });
  var pair = slfItemsWithRaw(data.mediaList || []);
  await slfAttachCovers(pair.items, pair.raws, params);
  return pair.items;
}

async function loadHot(params) { return await slfVideoList("1", "2", params); }
async function loadLatest(params) { return await slfVideoList("1", "1", params); }
async function loadCategory(params) {
  var type = slfClean(params && params.mediaType, 8) || "1";
  var sort = slfClean(params && params.sort, 8) || "1";
  if (["1", "2", "3", "8"].indexOf(type) < 0) throw slfError("未知分类");
  if (["1", "2", "3"].indexOf(sort) < 0) throw slfError("未知排序");
  return await slfVideoList(type, sort, params);
}

async function search(params) {
  params = params || {};
  var keyword = slfClean(params.keyword, 80);
  if (!keyword) return [];
  var data = await slfApi("/api/app/search/details", {
    pageSize: 24, pageNum: Number(slfPage(params)), sort: 0, content: keyword, mediaType: 1
  });
  var pair = slfItemsWithRaw(data.mediaList || []);
  await slfAttachCovers(pair.items, pair.raws, params);
  return pair.items;
}

async function slfPlay(id) {
  var data = await slfApi("/api/app/media/play", { id: Number(id) });
  if (!data || typeof data !== "object" || !data.mediaInfo) throw slfError("详情为空");
  return data;
}
function slfM3u8(videoUrl, line) {
  if (!slfTokenCache || !slfTokenCache.token) throw slfError("会话未就绪");
  var path = "/api/app/media/h5/m3u8/" + videoUrl;
  var sig = slfSign(slfTokenCache.token, path, "");
  var url = SLF_BASE + path + "?token=" + encodeURIComponent(slfTokenCache.token) + "&" + sig.replace(/;/g, "&");
  if (line != null && line !== "") url += "&line=" + encodeURIComponent(String(line));
  return url;
}

async function loadDetail(link) {
  var id = slfParseLink(link);
  if (!id) throw slfError("无法识别的详情链接");
  var data = await slfPlay(id);
  var mi = data.mediaInfo || {};
  var item = slfItem({ id: mi.id || id, title: mi.title, desc: mi.desc, playTime: mi.playTime });
  if (!item) throw slfError("详情缺少必要字段");
  item.episodeItems = [];
  if (mi.videoUrl && slfTokenCache) {
    var lines = Array.isArray(data.lines) ? data.lines : [];
    var url = slfM3u8(mi.videoUrl, lines.length ? lines[0].id : null);
    item.videoUrl = url;
    item.episodeItems.push({ id: item.id, type: "url", mediaType: "tv", title: "正片", episode: 1, link: item.id, videoUrl: url });
  }
  await slfAttachCovers([item], [mi], null, true);
  return item;
}

async function loadResource(params) {
  params = params || {};
  if (String(params.multiSource || "").toLowerCase() === "disabled") return [];
  var raw = params.link || params.id;
  var id = (typeof raw === "number") ? slfId(raw) : (slfParseLink(raw) || slfId(raw));
  if (!id) throw slfError("没有有效的资源链接");
  var data = await slfPlay(id);
  var mi = data.mediaInfo || {};
  if (!mi.videoUrl) throw slfError("没有可用播放地址");
  var lines = Array.isArray(data.lines) && data.lines.length ? data.lines : [{ id: 1, name: "线路一" }];
  var out = [], i;
  for (i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (!line || line.id == null) continue;
    out.push({ name: slfClean(line.name, 60) || ("线路 " + (i + 1)), url: slfM3u8(mi.videoUrl, line.id) });
  }
  if (!out.length) throw slfError("没有可用播放线路");
  return out;
}
