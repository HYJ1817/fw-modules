/* TX cover adapter 1.0; concatenate INSIDE the bridge IIFE, before run().
 * No auto-run, API/login calls, logs, remote code, or guest credential access.
 * create().url(item.img) is synchronous and performs zero network requests.
 * Tokens encode ONLY a pinned-host index and restricted path, not credentials.
 * They are NOT encrypted/authenticated URLs; never log tokens or source URLs.
 * Sources: upstream /js/image.js (AES-ECB, UTF-8 key, PKCS#7), Rex official
 * https://modules.rexnow.app/guide/ and QX official sample-bytes-rewrite.js.
 * Requires QX >= 1.0.21 build 535 (iOS 13+) or >= 1.0.19 build 480 (iOS 14+).
 */
var TxCoverCore = (function () {
  'use strict';
  var ROOT = 'https://txscript.pages.dev/tx-rex/v1/cover';
  // EXACT host list. No *.cloudfront.net, user-supplied host, or CDN discovery.
  var HOSTS = ['d22i72z1otaemb.cloudfront.net'];
  var STORE = 'tx-rex-cover-key-v1';
  var MAX = 3 * 1024 * 1024, PATH_MAX = 512, TOKEN_MAX = 720;
  function fail() { throw new Error('Cover unavailable'); }
  function array(value) {
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    if (Array.isArray(value)) {
      if (value.length > MAX || value.some(function (v) { return !Number.isInteger(v) || v < 0 || v > 255; })) fail();
      return new Uint8Array(value);
    }
    fail();
  }
  function words(C, a) {
    var w = []; for (var i = 0; i < a.length; i++) w[i >>> 2] = (w[i >>> 2] || 0) | (a[i] << (24 - i % 4 * 8));
    return C.lib.WordArray.create(w, a.length);
  }
  function unpack(w) {
    var a = new Uint8Array(w.sigBytes);
    for (var i = 0; i < a.length; i++) a[i] = w.words[i >>> 2] >>> (24 - i % 4 * 8) & 255;
    return a;
  }
  function pathOK(p) {
    if (typeof p !== 'string' || p.length < 6 || p.length > PATH_MAX || !/^\/[A-Za-z0-9_./-]+\.(?:bnc|jpe?g|png|webp)$/.test(p)) return false;
    // Reject normalization, escapes, query strings, fragments, and empty segments.
    return p.split('/').slice(1).every(function (s) { return s && s !== '.' && s !== '..'; });
  }
  function descriptor(u) {
    if (typeof u !== 'string' || u.length > PATH_MAX + 100) return null;
    var m = /^https:\/\/([a-z0-9.-]+)(\/[^?#]*)$/.exec(u);
    if (!m || HOSTS.indexOf(m[1]) < 0 || !pathOK(m[2])) return null;
    return [HOSTS.indexOf(m[1]), m[2]];
  }
  function be32(a, i) { return ((a[i] * 0x1000000) + (a[i + 1] << 16) + (a[i + 2] << 8) + a[i + 3]) >>> 0; }
  function le32(a, i) { return (a[i] + (a[i + 1] << 8) + (a[i + 2] << 16) + a[i + 3] * 0x1000000) >>> 0; }
  function le24(a, i) { return a[i] + (a[i + 1] << 8) + (a[i + 2] << 16); }
  function str(a, i, n) { var s = ''; for (var j = 0; j < n; j++) s += String.fromCharCode(a[i + j]); return s; }
  function dimensions(mime, w, h) {
    if (!w || !h || w > 8192 || h > 8192 || w * h > 16000000) fail();
    return { mime: mime, width: w, height: h };
  }
  // Header/container validation, NOT a full image decoder. Never renders media.
  function inspect(value) {
    var a = array(value), n = a.length, i, len, tag, w, h, found = false;
    if (n < 12 || n > MAX) fail();
    if (str(a, 0, 8) === '\x89PNG\r\n\x1a\n') {
      if (n < 45 || be32(a, 8) !== 13 || str(a, 12, 4) !== 'IHDR') fail();
      w = be32(a, 16); h = be32(a, 20); i = 8;
      while (i + 12 <= n) {
        len = be32(a, i); tag = str(a, i + 4, 4);
        if (len > MAX || i + 12 + len > n || tag === 'acTL') fail();
        if (tag === 'IDAT' && len > 0) found = true;
        if (tag === 'IEND') {
          if (len || i + 12 !== n || !found) fail();
          return dimensions('image/png', w, h);
        }
        i += len + 12;
      }
      fail();
    }
    if (a[0] === 255 && a[1] === 216 && a[n - 2] === 255 && a[n - 1] === 217) {
      i = 2;
      while (i + 3 < n) {
        if (a[i++] !== 255) fail();
        while (a[i] === 255) i++;
        tag = a[i++];
        if (tag === 0 || tag === 216 || tag === 217) fail();
        if (tag === 1 || tag >= 208 && tag <= 215) continue;
        if (i + 2 > n) fail();
        len = (a[i] << 8) | a[i + 1];
        if (len < 2 || i + len > n) fail();
        if (tag >= 192 && tag <= 207 && tag !== 196 && tag !== 200 && tag !== 204) {
          if (len < 8) fail();
          h = (a[i + 3] << 8) | a[i + 4]; w = (a[i + 5] << 8) | a[i + 6];
        }
        if (tag === 218) { if (!w || len < 6) fail(); return dimensions('image/jpeg', w, h); }
        i += len;
      }
      fail();
    }
    if (str(a, 0, 4) === 'RIFF' && str(a, 8, 4) === 'WEBP') {
      if (le32(a, 4) + 8 !== n) fail();
      i = 12;
      while (i + 8 <= n) {
        tag = str(a, i, 4); len = le32(a, i + 4); var p = i + 8;
        if (len > MAX || p + len + (len % 2) > n || tag === 'ANIM' || tag === 'ANMF') fail();
        if (tag === 'VP8X') {
          if (len !== 10 || (a[p] & 2)) fail();
          w = le24(a, p + 4) + 1; h = le24(a, p + 7) + 1;
        } else if (tag === 'VP8 ') {
          if (len < 10 || (a[p] & 1) || str(a, p + 3, 3) !== '\x9d\x01\x2a') fail();
          var vw = (a[p + 6] | a[p + 7] << 8) & 16383, vh = (a[p + 8] | a[p + 9] << 8) & 16383;
          if (w && (w !== vw || h !== vh)) fail();
          w = vw; h = vh; found = true;
        } else if (tag === 'VP8L') {
          if (len < 5 || a[p] !== 47 || (a[p + 4] & 224)) fail();
          var lw = 1 + (a[p + 1] | (a[p + 2] & 63) << 8);
          var lh = 1 + ((a[p + 2] >>> 6) | a[p + 3] << 2 | (a[p + 4] & 15) << 10);
          if (w && (w !== lw || h !== lh)) fail();
          w = lw; h = lh; found = true;
        }
        i = p + len + len % 2;
      }
      if (i !== n || !found) fail();
      return dimensions('image/webp', w, h);
    }
    fail();
  }
  function create(options) {
    options = options || {};
    var C = options.CryptoJS || (typeof CryptoJS !== 'undefined' ? CryptoJS : null);
    var prefs = options.prefs || (typeof $prefs !== 'undefined' ? $prefs : null);
    var fetcher = options.fetch || function (r) { return $task.fetch(r); };
    var timeout = options.timeoutMs == null ? 8000 : options.timeoutMs;
    if (!C || !prefs || !Number.isInteger(timeout) || timeout < 1 || timeout > 10000) fail();
    function validKey(k) {
      return typeof k === 'string' && [16, 24, 32].indexOf(k.length) >= 0 && /^[\x21-\x7e]+$/.test(k);
    }
    var KEY_TTL = 24 * 60 * 60 * 1000;
    var keyCache, keyAt = 0;
    function loadKey() {
      if (keyCache !== undefined) return keyCache;
      keyCache = '';
      try {
        var saved = JSON.parse(prefs.valueForKey(STORE) || 'null');
        if (saved && saved.v === 1 && validKey(saved.key)) {
          keyCache = saved.key;
          keyAt = typeof saved.t === 'number' && isFinite(saved.t) ? saved.t : 0;
        }
      } catch (_) {}
      return keyCache;
    }
    function key() { return loadKey(); }
    function isFresh() {
      if (!loadKey()) return false;
      var age = Date.now() - keyAt;
      // Legacy records have no timestamp; invalid or future times must refresh too.
      return keyAt > 0 && age >= 0 && age < KEY_TTL;
    }
    function setSystem(system) {
      // Pass the data returned by api('/system/info'), NOT the outer envelope.
      var k = system && system.img_key;
      if (!validKey(k)) return false;
      var now = Date.now();
      if (key() === k && isFresh()) return true;
      if (prefs.setValueForKey(JSON.stringify({ v: 1, key: k, t: now }), STORE) === false) return false;
      keyCache = k;
      keyAt = now;
      return true;
    }
    function b64(s) {
      return C.enc.Base64.stringify(C.enc.Utf8.parse(s)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    }
    function token(d) { return b64(String(d[0]) + ':' + d[1]); }
    function read(t) {
      if (typeof t !== 'string' || t.length < 10 || t.length > TOKEN_MAX || !/^[A-Za-z0-9_-]+$/.test(t)) fail();
      var raw = t.replace(/-/g, '+').replace(/_/g, '/');
      while (raw.length % 4) raw += '=';
      var s = C.enc.Utf8.stringify(C.enc.Base64.parse(raw));
      var m = /^(0):(.+)$/.exec(s);
      if (!m || !pathOK(m[2])) fail();
      var d = [Number(m[1]), m[2]];
      if (token(d) !== t) fail(); // Reject noncanonical base64 and hidden suffixes.
      return d;
    }
    function url(img) {
      var d = descriptor(img);
      if (!d || /\.bnc$/.test(d[1]) && !key()) return '';
      return ROOT + '?t=' + token(d);
    }
    function decrypt(value, k) {
      var a = array(value);
      if (!validKey(k) || !a.length || a.length > MAX || a.length % 16) fail();
      // UTF-8 bytes of the key string, NOT Hex.parse even for hex-looking keys.
      var plain = unpack(C.AES.decrypt({ ciphertext: words(C, a) }, C.enc.Utf8.parse(k), {
        mode: C.mode.ECB, padding: C.pad.NoPadding
      }));
      var pad = plain[plain.length - 1];
      if (pad < 1 || pad > 16 || pad > plain.length) fail();
      for (var i = plain.length - pad; i < plain.length; i++) if (plain[i] !== pad) fail();
      var result = plain.subarray(0, plain.length - pad);
      return { bytes: result, info: inspect(result) };
    }
    function isRequest(u) { return typeof u === 'string' && (u === ROOT || u.indexOf(ROOT + '?') === 0); }
    function response(code, body, mime) {
      var reasons = { 200: 'OK', 400: 'Bad Request', 405: 'Method Not Allowed', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
      var headers = { 'Content-Type': mime || 'text/plain; charset=utf-8', 'Cache-Control': code === 200 ? 'private, max-age=86400' : 'no-store', 'X-Content-Type-Options': 'nosniff' };
      if (code === 405) headers.Allow = 'GET';
      var r = { status: 'HTTP/1.1 ' + code + ' ' + reasons[code], headers: headers };
      if (body) r.bodyBytes = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
      else r.body = '';
      return r;
    }
    async function handle(request) {
      var d, u, timer = null, timedOut = false;
      if (!request || String(request.method || 'GET').toUpperCase() !== 'GET') return response(405);
      try {
        u = String(request.url || '');
        if (!isRequest(u) || u.length > ROOT.length + TOKEN_MAX + 3) fail();
        var suffix = u.slice(ROOT.length);
        if (!/^\?t=[A-Za-z0-9_-]+$/.test(suffix)) fail();
        d = read(suffix.slice(3));
      } catch (_) { return response(400); }
      var encrypted = /\.bnc$/.test(d[1]), k = encrypted ? key() : '';
      if (encrypted && !k) return response(503);
      var source = 'https://' + HOSTS[d[0]] + d[1];
      try {
        // No cookie, credentials, Referer, redirect, retries, or arbitrary headers.
        var job = fetcher({ url: source, method: 'GET', headers: { Accept: 'application/octet-stream' },
          opts: { redirection: false, 'skip-cert-verify': false, 'auto-cookie': false } });
        var r = await Promise.race([job, new Promise(function (_, reject) {
          timer = setTimeout(function () { timedOut = true; reject(new Error('timeout')); }, timeout);
        })]);
        if (!r || Number(r.statusCode) !== 200 || r.url && r.url !== source) fail();
        var headers = r.headers || {};
        Object.keys(headers).forEach(function (name) {
          if (name.toLowerCase() === 'content-length') {
            var v = String(headers[name]);
            if (!/^\d+$/.test(v) || Number(v) > MAX) fail();
          }
        });
        var raw = array(r.bodyBytes);
        if (!raw.length || raw.length > MAX) fail();
        var out = encrypted ? decrypt(raw, k) : { bytes: raw, info: inspect(raw) };
        return response(200, out.bytes, out.info.mime);
      } catch (_) { return response(timedOut ? 504 : 502); }
      finally { if (timer !== null) clearTimeout(timer); }
    }
    return { url: url, handle: handle, isRequest: isRequest, setSystem: setSystem,
      hasKey: function () { return !!key(); }, isFresh: isFresh, inspect: inspect, decrypt: decrypt };
  }
  return { create: create };
})();
