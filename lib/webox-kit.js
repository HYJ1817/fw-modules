/* WeBox 插件移植公共桥接工具（纯 JS）
 * 本文件不单独分发：由 scripts/build-dsp91.js 与 scripts/build-av91.js 内联进入口层。
 *
 * 91 系 WeBox 插件（91短视频 / 91AV）的接口是加密信封：
 *   - 请求/响应 AES-CBC / AES-CFB128，签名 md5(sha256(base + key))
 *   - 封面是 AES-128-CBC + PKCS7 密文，靠宿主原生 imageDecoder 解密
 * Forward 的 widget 运行时没有 WebCrypto，也没有保证提供 TextEncoder / atob 等全局对象，
 * 所以这里自带一套等价实现；测试里与 node:crypto 逐项交叉校验。
 */

/* ============================ 字节 / 编码 ============================ */

function wkToArray(bytes) {
  if (!bytes) return [];
  if (Array.isArray(bytes)) return bytes;
  var out = [];
  for (var i = 0; i < bytes.length; i++) out.push(bytes[i] & 255);
  return out;
}

function wkUtf8Bytes(text) {
  var s = String(text === undefined || text === null ? "" : text), out = [], i, code;
  for (i = 0; i < s.length; i++) {
    code = s.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      var low = s.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) { code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00); i++; }
    }
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return out;
}

function wkUtf8Text(bytes) {
  var data = wkToArray(bytes), out = "", i = 0, code;
  while (i < data.length) {
    var b = data[i++];
    if (b < 0x80) code = b;
    else if (b >= 0xf0) code = ((b & 7) << 18) | ((data[i++] & 63) << 12) | ((data[i++] & 63) << 6) | (data[i++] & 63);
    else if (b >= 0xe0) code = ((b & 15) << 12) | ((data[i++] & 63) << 6) | (data[i++] & 63);
    else code = ((b & 31) << 6) | (data[i++] & 63);
    if (code > 0xffff) {
      code -= 0x10000;
      out += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 1023));
    } else out += String.fromCharCode(code);
  }
  return out;
}

function wkHexToBytes(hex) {
  var clean = String(hex || "").replace(/[^0-9a-fA-F]/g, ""), out = [];
  for (var i = 0; i + 1 < clean.length; i += 2) out.push(parseInt(clean.substr(i, 2), 16));
  return out;
}

function wkBytesToHex(bytes) {
  var data = wkToArray(bytes), out = "";
  for (var i = 0; i < data.length; i++) out += (data[i] < 16 ? "0" : "") + (data[i] & 255).toString(16);
  return out;
}

function wkAsciiBytes(text) {
  var s = String(text || ""), out = [];
  for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 255);
  return out;
}

var WK_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function wkBytesToB64(bytes) {
  var data = wkToArray(bytes), chunks = [], i, n, len = data.length;
  for (i = 0; i + 2 < len; i += 3) {
    n = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    chunks.push(WK_B64[(n >> 18) & 63] + WK_B64[(n >> 12) & 63] + WK_B64[(n >> 6) & 63] + WK_B64[n & 63]);
  }
  var left = len - i;
  if (left === 1) {
    n = data[i] << 16;
    chunks.push(WK_B64[(n >> 18) & 63] + WK_B64[(n >> 12) & 63] + "==");
  } else if (left === 2) {
    n = (data[i] << 16) | (data[i + 1] << 8);
    chunks.push(WK_B64[(n >> 18) & 63] + WK_B64[(n >> 12) & 63] + WK_B64[(n >> 6) & 63] + "=");
  }
  return chunks.join("");
}

function wkB64ToBytes(text) {
  var s = String(text || "").replace(/[\r\n\s]/g, "").replace(/-/g, "+").replace(/_/g, "/");
  var out = [], buffer = 0, bits = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === "=") break;
    var index = WK_B64.indexOf(c);
    if (index < 0) throw new Error("invalid base64");
    buffer = ((buffer << 6) | index) & 0xffffff;
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 255); }
  }
  return out;
}

function wkB64UrlEncode(text) {
  return wkBytesToB64(wkUtf8Bytes(text)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function wkB64UrlDecode(text) {
  var t = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
  while (t.length % 4) t += "=";
  return wkUtf8Text(wkB64ToBytes(t));
}

/* ---- 兼容 Forward 运行时没有提供的全局对象 ---- */

function wkAtob(value) {
  var text = String(value || "").replace(/[^A-Za-z0-9+/=]/g, "").replace(/=+$/, "");
  var bytes = wkB64ToBytes(text), out = "";
  for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function wkBtoa(value) {
  var s = String(value || ""), bytes = [];
  for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 255);
  return wkBytesToB64(bytes);
}

function WkTextEncoder() {}
WkTextEncoder.prototype.encode = function (text) { return new Uint8Array(wkUtf8Bytes(text)); };

function WkTextDecoder() {}
WkTextDecoder.prototype.decode = function (bytes) { return wkUtf8Text(bytes); };

function wkEscape(value) {
  var s = String(value || ""), out = "", i, code, ch;
  for (i = 0; i < s.length; i++) {
    code = s.charCodeAt(i);
    if (code < 0x80 && /[A-Za-z0-9@*_+\-./]/.test(s.charAt(i))) out += s.charAt(i);
    else if (code < 256) out += "%" + (code < 16 ? "0" : "") + code.toString(16).toUpperCase();
    else if (code < 0x10000) out += "%u" + ("000" + code.toString(16).toUpperCase()).slice(-4);
    else {
      code -= 0x10000;
      ch = 0xd800 + (code >> 10);
      out += "%u" + ("000" + ch.toString(16).toUpperCase()).slice(-4);
      ch = 0xdc00 + (code & 1023);
      out += "%u" + ("000" + ch.toString(16).toUpperCase()).slice(-4);
    }
  }
  return out;
}

function wkUnescape(value) {
  var s = String(value || ""), out = "";
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === "%") {
      if (s.charAt(i + 1) === "u") {
        out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16));
        i += 5;
      } else {
        out += String.fromCharCode(parseInt(s.substr(i + 1, 2), 16));
        i += 2;
      }
    } else out += c;
  }
  return out;
}

/* ============================ SHA-256 / MD5 ============================ */

var WK_K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function wkSha256Hex(bytes) {
  var data = wkToArray(bytes);
  var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var len = data.length, total = Math.ceil((len + 9) / 64) * 64;
  var buf = new Array(total);
  for (var i = 0; i < total; i++) buf[i] = 0;
  for (i = 0; i < len; i++) buf[i] = data[i] & 255;
  buf[len] = 0x80;
  var bits = len * 8;
  buf[total - 4] = (bits >>> 24) & 255; buf[total - 3] = (bits >>> 16) & 255;
  buf[total - 2] = (bits >>> 8) & 255; buf[total - 1] = bits & 255;
  var w = new Array(64), a, b, c, d, e, f, g, k, s0, s1, ch, maj, t1, t2, t, j;
  for (var off = 0; off < total; off += 64) {
    for (t = 0; t < 16; t++) {
      j = off + t * 4;
      w[t] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) | 0;
    }
    for (t = 16; t < 64; t++) {
      var x = w[t - 15], y = w[t - 2];
      s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    a = h[0]; b = h[1]; c = h[2]; d = h[3]; e = h[4]; f = h[5]; g = h[6]; k = h[7];
    for (t = 0; t < 64; t++) {
      s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      ch = (e & f) ^ (~e & g);
      maj = (a & b) ^ (a & c) ^ (b & c);
      t1 = (k + s1 + ch + WK_K256[t] + w[t]) | 0;
      t2 = (s0 + maj) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
  }
  var out = [];
  for (i = 0; i < 8; i++) out.push((h[i] >>> 24) & 255, (h[i] >>> 16) & 255, (h[i] >>> 8) & 255, h[i] & 255);
  return wkBytesToHex(out);
}

function wkMd5Hex(text) {
  function add32(a, b) { return (a + b) & 0xffffffff; }
  function rol(n, c) { return (n << c) | (n >>> (32 - c)); }
  var bytes = wkUtf8Bytes(text), bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var low = bitLen & 0xffffffff, high = Math.floor(bitLen / 0x100000000);
  bytes.push(low & 255, (low >>> 8) & 255, (low >>> 16) & 255, (low >>> 24) & 255);
  bytes.push(high & 255, (high >>> 8) & 255, (high >>> 16) & 255, (high >>> 24) & 255);
  var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  var S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  var K = [];
  for (var i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
  for (var off = 0; off < bytes.length; off += 64) {
    var M = [];
    for (var j = 0; j < 16; j++) M.push(bytes[off + j * 4] | (bytes[off + j * 4 + 1] << 8) | (bytes[off + j * 4 + 2] << 16) | (bytes[off + j * 4 + 3] << 24));
    var A = a0, B = b0, C = c0, D = d0;
    for (var k = 0; k < 64; k++) {
      var F, g;
      if (k < 16) { F = (B & C) | (~B & D); g = k; }
      else if (k < 32) { F = (D & B) | (~D & C); g = (5 * k + 1) % 16; }
      else if (k < 48) { F = B ^ C ^ D; g = (3 * k + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * k) % 16; }
      var tmp = D;
      D = C; C = B;
      B = add32(B, rol(add32(add32(A, F | 0), add32(K[k], M[g] | 0)), S[(k >> 4) * 4 + (k % 4)]));
      A = tmp;
    }
    a0 = add32(a0, A); b0 = add32(b0, B); c0 = add32(c0, C); d0 = add32(d0, D);
  }
  function hex(n) {
    var out = "";
    for (var i = 0; i < 4; i++) out += ((n >>> (i * 8)) & 255).toString(16).padStart(2, "0");
    return out;
  }
  return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}

/* ============================ AES-CBC（16/24/32 字节密钥） ============================ */

var WK_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36, 0x6c, 0xd8, 0xab, 0x4d];
var WK_SBOX = null;
var WK_INV_SBOX = null;

function wkAesTables() {
  if (WK_SBOX) return { sbox: WK_SBOX, inv: WK_INV_SBOX };
  var sbox = new Array(256), inv = new Array(256), p = 1, q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0)) & 255;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255;
    if (q & 0x80) q ^= 0x09;
    sbox[p] = (q ^ ((q << 1) | (q >>> 7)) ^ ((q << 2) | (q >>> 6)) ^ ((q << 3) | (q >>> 5)) ^ ((q << 4) | (q >>> 4)) ^ 0x63) & 255;
  } while (p !== 1);
  sbox[0] = 0x63;
  for (var i = 0; i < 256; i++) inv[sbox[i]] = i;
  WK_SBOX = sbox;
  WK_INV_SBOX = inv;
  return { sbox: sbox, inv: inv };
}

function wkXtime(x) { return ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 255; }

var WK_MUL = {};
function wkMulTable(factor) {
  if (WK_MUL[factor]) return WK_MUL[factor];
  var table = new Array(256), i, a, b, p;
  for (i = 0; i < 256; i++) {
    a = i; b = factor; p = 0;
    while (b) { if (b & 1) p ^= a; a = wkXtime(a); b >>= 1; }
    table[i] = p & 255;
  }
  WK_MUL[factor] = table;
  return table;
}
var WK_MUL2 = wkMulTable(2), WK_MUL3 = wkMulTable(3);
var WK_MUL9 = wkMulTable(9), WK_MUL11 = wkMulTable(11), WK_MUL13 = wkMulTable(13), WK_MUL14 = wkMulTable(14);

function wkAesExpandKey(keyBytes) {
  var sbox = wkAesTables().sbox, key = wkToArray(keyBytes), nk = key.length / 4, nr = nk + 6, w = [], i;
  if (nk !== 4 && nk !== 6 && nk !== 8) throw new Error("AES key length invalid");
  for (i = 0; i < nk; i++) w.push([key[i * 4], key[i * 4 + 1], key[i * 4 + 2], key[i * 4 + 3]]);
  for (i = nk; i < 4 * (nr + 1); i++) {
    var t = w[i - 1].slice();
    if (i % nk === 0) {
      t = [sbox[t[1]] ^ WK_RCON[i / nk - 1], sbox[t[2]], sbox[t[3]], sbox[t[0]]];
    } else if (nk > 6 && i % nk === 4) {
      t = [sbox[t[0]], sbox[t[1]], sbox[t[2]], sbox[t[3]]];
    }
    w.push([w[i - nk][0] ^ t[0], w[i - nk][1] ^ t[1], w[i - nk][2] ^ t[2], w[i - nk][3] ^ t[3]]);
  }
  return { w: w, nr: nr };
}

function wkAesEncryptBlock(ks, input) {
  var sbox = wkAesTables().sbox, st = wkToArray(input).slice(0, 16), w = ks.w, nr = ks.nr, i, r, c, round;
  for (i = 0; i < 4; i++) for (r = 0; r < 4; r++) st[i * 4 + r] ^= w[i][r];
  for (round = 1; round <= nr; round++) {
    for (i = 0; i < 16; i++) st[i] = sbox[st[i]];
    var t = st.slice();
    for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) st[c * 4 + r] = t[((c + r) % 4) * 4 + r];
    if (round !== nr) {
      for (c = 0; c < 4; c++) {
        var a0 = st[c * 4], a1 = st[c * 4 + 1], a2 = st[c * 4 + 2], a3 = st[c * 4 + 3];
        st[c * 4] = WK_MUL2[a0] ^ WK_MUL3[a1] ^ a2 ^ a3;
        st[c * 4 + 1] = a0 ^ WK_MUL2[a1] ^ WK_MUL3[a2] ^ a3;
        st[c * 4 + 2] = a0 ^ a1 ^ WK_MUL2[a2] ^ WK_MUL3[a3];
        st[c * 4 + 3] = WK_MUL3[a0] ^ a1 ^ a2 ^ WK_MUL2[a3];
      }
    }
    for (i = 0; i < 4; i++) for (r = 0; r < 4; r++) st[i * 4 + r] ^= w[round * 4 + i][r];
  }
  return st;
}

var WK_DTABLES = null;
function wkAesDecryptTables() {
  if (WK_DTABLES) return WK_DTABLES;
  var inv = wkAesTables().inv, m14 = wkMulTable(14), m11 = wkMulTable(11), m13 = wkMulTable(13), m9 = wkMulTable(9);
  var d0 = new Array(256), d1 = new Array(256), d2 = new Array(256), d3 = new Array(256), i, b;
  for (i = 0; i < 256; i++) {
    b = inv[i];
    d0[i] = ((m14[b] << 24) | (m9[b] << 16) | (m13[b] << 8) | m11[b]) >>> 0;
    d1[i] = ((m11[b] << 24) | (m14[b] << 16) | (m9[b] << 8) | m13[b]) >>> 0;
    d2[i] = ((m13[b] << 24) | (m11[b] << 16) | (m14[b] << 8) | m9[b]) >>> 0;
    d3[i] = ((m9[b] << 24) | (m13[b] << 16) | (m11[b] << 8) | m14[b]) >>> 0;
  }
  WK_DTABLES = { d0: d0, d1: d1, d2: d2, d3: d3, inv: inv };
  return WK_DTABLES;
}

function wkWordOf(arr, i) { return ((arr[i] << 24) | (arr[i + 1] << 16) | (arr[i + 2] << 8) | arr[i + 3]) >>> 0; }

/** 解密轮密钥：按 AES 规范对中间轮做 InvMixColumns，首尾轮原样 */
function wkDecryptSchedule(ks) {
  var nr = ks.nr, w = ks.w, dk = [], r, base, c, word, b0, b1, b2, b3;
  var m14 = wkMulTable(14), m11 = wkMulTable(11), m13 = wkMulTable(13), m9 = wkMulTable(9);
  dk.push([wkWordOf(w[nr * 4], 0), wkWordOf(w[nr * 4 + 1], 0), wkWordOf(w[nr * 4 + 2], 0), wkWordOf(w[nr * 4 + 3], 0)]);
  for (r = 1; r < nr; r++) {
    base = (nr - r) * 4;
    var round = [];
    for (c = 0; c < 4; c++) {
      word = wkWordOf(w[base + c], 0);
      b0 = (word >>> 24) & 255; b1 = (word >>> 16) & 255; b2 = (word >>> 8) & 255; b3 = word & 255;
      round.push(((m14[b0] ^ m11[b1] ^ m13[b2] ^ m9[b3]) << 24 | (m9[b0] ^ m14[b1] ^ m11[b2] ^ m13[b3]) << 16 |
        (m13[b0] ^ m9[b1] ^ m14[b2] ^ m11[b3]) << 8 | (m11[b0] ^ m13[b1] ^ m9[b2] ^ m14[b3])) >>> 0);
    }
    dk.push(round);
  }
  dk.push([wkWordOf(w[0], 0), wkWordOf(w[1], 0), wkWordOf(w[2], 0), wkWordOf(w[3], 0)]);
  return dk;
}

/** 解密一个分组（T 表实现，比逐字节 MixColumns 快两个数量级） */
function wkAesDecryptBlock(tables, dk, nr, input) {
  var d0 = tables.d0, d1 = tables.d1, d2 = tables.d2, d3 = tables.d3, inv = tables.inv, k = dk[0], t0, t1, t2, r;
  var s0 = (((input[0] << 24) | (input[1] << 16) | (input[2] << 8) | input[3]) ^ k[0]) >>> 0;
  var s1 = (((input[4] << 24) | (input[5] << 16) | (input[6] << 8) | input[7]) ^ k[1]) >>> 0;
  var s2 = (((input[8] << 24) | (input[9] << 16) | (input[10] << 8) | input[11]) ^ k[2]) >>> 0;
  var s3 = (((input[12] << 24) | (input[13] << 16) | (input[14] << 8) | input[15]) ^ k[3]) >>> 0;
  for (r = 1; r < nr; r++) {
    k = dk[r];
    t0 = (d0[s0 >>> 24] ^ d1[(s3 >>> 16) & 255] ^ d2[(s2 >>> 8) & 255] ^ d3[s1 & 255] ^ k[0]) >>> 0;
    t1 = (d0[s1 >>> 24] ^ d1[(s0 >>> 16) & 255] ^ d2[(s3 >>> 8) & 255] ^ d3[s2 & 255] ^ k[1]) >>> 0;
    t2 = (d0[s2 >>> 24] ^ d1[(s1 >>> 16) & 255] ^ d2[(s0 >>> 8) & 255] ^ d3[s3 & 255] ^ k[2]) >>> 0;
    s3 = (d0[s3 >>> 24] ^ d1[(s2 >>> 16) & 255] ^ d2[(s1 >>> 8) & 255] ^ d3[s0 & 255] ^ k[3]) >>> 0;
    s0 = t0; s1 = t1; s2 = t2;
  }
  k = dk[nr];
  var o0 = (((inv[s0 >>> 24] << 24) | (inv[(s3 >>> 16) & 255] << 16) | (inv[(s2 >>> 8) & 255] << 8) | inv[s1 & 255]) ^ k[0]) >>> 0;
  var o1 = (((inv[s1 >>> 24] << 24) | (inv[(s0 >>> 16) & 255] << 16) | (inv[(s3 >>> 8) & 255] << 8) | inv[s2 & 255]) ^ k[1]) >>> 0;
  var o2 = (((inv[s2 >>> 24] << 24) | (inv[(s1 >>> 16) & 255] << 16) | (inv[(s0 >>> 8) & 255] << 8) | inv[s3 & 255]) ^ k[2]) >>> 0;
  var o3 = (((inv[s3 >>> 24] << 24) | (inv[(s2 >>> 16) & 255] << 16) | (inv[(s1 >>> 8) & 255] << 8) | inv[s0 & 255]) ^ k[3]) >>> 0;
  return [(o0 >>> 24) & 255, (o0 >>> 16) & 255, (o0 >>> 8) & 255, o0 & 255,
    (o1 >>> 24) & 255, (o1 >>> 16) & 255, (o1 >>> 8) & 255, o1 & 255,
    (o2 >>> 24) & 255, (o2 >>> 16) & 255, (o2 >>> 8) & 255, o2 & 255,
    (o3 >>> 24) & 255, (o3 >>> 16) & 255, (o3 >>> 8) & 255, o3 & 255];
}

function wkAesCbcDecrypt(keyBytes, ivBytes, cipherBytes) {
  var ks = wkAesExpandKey(keyBytes), tables = wkAesDecryptTables(), dk = wkDecryptSchedule(ks), nr = ks.nr;
  var prev = wkToArray(ivBytes).slice(0, 16), data = wkToArray(cipherBytes), out = [], i, off;
  if (data.length % 16 !== 0) throw new Error("cipher length must be multiple of 16");
  for (off = 0; off < data.length; off += 16) {
    var block = data.slice(off, off + 16);
    var p = wkAesDecryptBlock(tables, dk, nr, block);
    for (i = 0; i < 16; i++) out.push((p[i] ^ prev[i]) & 255);
    prev = block;
  }
  return out;
}

function wkAesCbcEncrypt(keyBytes, ivBytes, plainBytes) {
  var ks = wkAesExpandKey(keyBytes), prev = wkToArray(ivBytes).slice(0, 16), data = wkToArray(plainBytes), out = [], i, off;
  if (data.length % 16 !== 0) throw new Error("cipher input length must be multiple of 16");
  for (off = 0; off < data.length; off += 16) {
    var block = [];
    for (i = 0; i < 16; i++) block.push((data[off + i] ^ prev[i]) & 255);
    var c = wkAesEncryptBlock(ks, block);
    for (i = 0; i < 16; i++) out.push(c[i]);
    prev = c;
  }
  return out;
}

function wkPkcs7Pad(bytes) {
  var data = wkToArray(bytes), n = 16 - (data.length % 16), out = data.slice();
  for (var i = 0; i < n; i++) out.push(n);
  return out;
}

function wkPkcs7Unpad(bytes) {
  var data = wkToArray(bytes), n = data[data.length - 1];
  if (!n || n > 16 || n > data.length) return null;
  for (var i = data.length - n; i < data.length; i++) if (data[i] !== n) return null;
  return data.slice(0, data.length - n);
}

/* ============================ ctx.crypto 兼容层 ============================ */

function wkBytesFrom(text, encoding) {
  var enc = String(encoding || "utf8").toLowerCase();
  if (enc === "hex") return wkHexToBytes(String(text || ""));
  if (enc === "base64") return wkB64ToBytes(String(text || ""));
  return wkUtf8Bytes(String(text || ""));
}

function wkTextFrom(bytes, encoding) {
  var enc = String(encoding || "utf8").toLowerCase();
  if (enc === "hex") return wkBytesToHex(bytes);
  if (enc === "base64") return wkBytesToB64(bytes);
  return wkUtf8Text(bytes);
}

var wkCrypto = {
  hash: function (alg, text) { return wkSha256Hex(wkUtf8Bytes(text)); },
  md5: function (text) { return wkMd5Hex(text); },
  aesEncrypt: function (text, key, iv, options) {
    options = options || {};
    if (options.mode && String(options.mode).toUpperCase() !== "CBC") throw new Error("unsupported AES mode");
    var keyBytes = wkBytesFrom(key, options.keyEncoding);
    var ivBytes = wkBytesFrom(iv, options.ivEncoding);
    var input = wkBytesFrom(text, options.inputEncoding);
    if (String(options.padding || "Pkcs7").toLowerCase() !== "none") input = wkPkcs7Pad(input);
    else if (input.length % 16 !== 0) throw new Error("input length must be multiple of 16 when padding is none");
    return wkTextFrom(wkAesCbcEncrypt(keyBytes, ivBytes, input), options.outputEncoding || "base64");
  },
  aesDecrypt: function (text, key, iv, options) {
    options = options || {};
    if (options.mode && String(options.mode).toUpperCase() !== "CBC") throw new Error("unsupported AES mode");
    var keyBytes = wkBytesFrom(key, options.keyEncoding);
    var ivBytes = wkBytesFrom(iv, options.ivEncoding);
    var input = wkBytesFrom(text, options.inputEncoding || "base64");
    var plain = wkAesCbcDecrypt(keyBytes, ivBytes, input);
    if (String(options.padding || "Pkcs7").toLowerCase() !== "none") {
      var unpadded = wkPkcs7Unpad(plain);
      if (!unpadded) throw new Error("AES padding invalid");
      plain = unpadded;
    }
    return wkTextFrom(plain, options.outputEncoding || "utf8");
  }
};

/* ============================ 二进制与封面 ============================ */

/** 宿主返回的二进制响应 -> 字节数组（兼容 ArrayBuffer / Uint8Array / base64 字符串 / 原始字节串） */
function wkToBytes(data) {
  if (!data) return [];
  if (typeof data === "string") {
    if (data.length > 24 && /^[A-Za-z0-9+/=\s]+$/.test(data)) return wkB64ToBytes(data);
    return wkAsciiBytes(data);
  }
  if (Array.isArray(data)) return data.slice();
  if (typeof Uint8Array !== "undefined") {
    if (data instanceof Uint8Array) return wkToArray(data);
    if (data instanceof ArrayBuffer) return wkToArray(new Uint8Array(data));
    if (data.buffer) return wkToArray(new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength || data.length));
  }
  return [];
}

function wkImageMime(bytes) {
  var b = wkToArray(bytes);
  if (b.length < 4) return "";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b.length > 12 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return "";
}

/** 拉一张 AES-CBC(PKCS7) 密文封面并解成 data URI；keyHex / ivHex 为十六进制；失败返回空串 */
async function wkCoverDataUri(url, keyHex, ivHex, userAgent, padding) {
  try {
    var keyBytes = wkHexToBytes(keyHex), ivBytes = wkHexToBytes(ivHex);
    if (keyBytes.length !== 16 && keyBytes.length !== 24 && keyBytes.length !== 32) return "";
    if (ivBytes.length !== 16) return "";
    var headers = {};
    if (userAgent) headers["User-Agent"] = userAgent;
    var response = await Widget.http.get(String(url), { headers: headers, responseType: "arraybuffer", timeout: 15000 });
    var bytes = wkToBytes(response && (response.data !== undefined ? response.data : response));
    if (bytes.length < 32 || bytes.length % 16 !== 0) return "";
    var plain = wkAesCbcDecrypt(keyBytes, ivBytes, bytes);
    if (String(padding || "pkcs7").toLowerCase() !== "none") {
      plain = wkPkcs7Unpad(plain);
      if (!plain) return "";
    }
    if (!plain || plain.length < 16) return "";
    var mime = wkImageMime(plain);
    if (!mime) return "";
    return "data:" + mime + ";base64," + wkBytesToB64(plain);
  } catch (_) {
    return "";
  }
}

function wkOrigin(url) {
  var match = /^(https?):\/\/([^/?#]+)/i.exec(String(url || ""));
  return match ? match[1].toLowerCase() + "://" + match[2].toLowerCase() : "";
}

/* ============================ 运行时全局兜底 ============================ */
/* Forward 的 widget 运行时没有保证提供 atob / btoa / TextEncoder / TextDecoder / escape；
 * 上游插件用到这些 Web 全局，这里按「有原生用原生，没有就用上面的等价实现」补齐。 */

var wkGlobalObject = (typeof globalThis !== "undefined") ? globalThis : null;
var atob = (wkGlobalObject && typeof wkGlobalObject.atob === "function") ? wkGlobalObject.atob : wkAtob;
var btoa = (wkGlobalObject && typeof wkGlobalObject.btoa === "function") ? wkGlobalObject.btoa : wkBtoa;
var TextEncoder = (wkGlobalObject && typeof wkGlobalObject.TextEncoder === "function") ? wkGlobalObject.TextEncoder : WkTextEncoder;
var TextDecoder = (wkGlobalObject && typeof wkGlobalObject.TextDecoder === "function") ? wkGlobalObject.TextDecoder : WkTextDecoder;
var escape = (wkGlobalObject && typeof wkGlobalObject.escape === "function") ? wkGlobalObject.escape : wkEscape;
var unescape = (wkGlobalObject && typeof wkGlobalObject.unescape === "function") ? wkGlobalObject.unescape : wkUnescape;
