/**
 * 91AV（WeBox 移植版）单测
 *
 * 1. 纯 JS crypto（SHA-256 / MD5 / AES-CBC / PKCS7）与 node:crypto 交叉校验
 * 2. 链接编解码、元信息
 * 3. 加密 PWA 信封端到端：假站点用 node:crypto 当服务端，验证签名、AES-256-CBC 请求解密、响应加密
 * 4. 封面 AES-128-CBC 解密成 data URI
 * 5. 守卫：聚合开关关闭 / 坏链接 / 空关键词
 *
 * 测试 VM 刻意不提供 TextEncoder / TextDecoder / atob / btoa / escape，
 * 与 Forward 的裸 JS 运行时保持一致。
 */
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

const AES_KEY = "f1b97d6206b8ccd91b75f90d97cb11ea";
const AES_IV = "bbb5e8de80737ee0";
const SIGN_KEY = "f479a05f2c1b6688aed5c4a5213fcdfe";
const IMG_KEY = Buffer.from("f5d965df75336270", "utf8");
const IMG_IV = Buffer.from("97b60394abc2fbe1", "utf8");

function cbcEncrypt(text) {
  const c = crypto.createCipheriv("aes-256-cbc", Buffer.from(AES_KEY, "utf8"), Buffer.from(AES_IV, "utf8"));
  return Buffer.concat([c.update(text, "utf8"), c.final()]).toString("base64");
}
function cbcDecrypt(b64) {
  const d = crypto.createDecipheriv("aes-256-cbc", Buffer.from(AES_KEY, "utf8"), Buffer.from(AES_IV, "utf8"));
  return Buffer.concat([d.update(Buffer.from(b64, "base64")), d.final()]).toString("utf8");
}

function makeCover(buf) {
  const pad = 16 - (buf.length % 16);
  const padded = Buffer.concat([buf, Buffer.alloc(pad, pad)]);
  const c = crypto.createCipheriv("aes-128-cbc", IMG_KEY, IMG_IV);
  return Buffer.concat([c.update(padded), c.final()]);
}

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(253, 0x42)]);
const COVER_ENC = makeCover(JPEG);

function serverHandlers() {
  const mv = { id: 1347025, title: "测试影片一", duration: 647, publisher: "", tags_name: "标签A,标签B", play_count: 4083948,
    _id: "d025300d", cover_thumb: '{"ori":"https://img.example/a.png","360":"https://img.example/a!360.png"}',
    cover_full: '{"ori":"https://img.example/a.png"}', m3u8: "https://cdn.example/v.m3u8?auth_key=1", preview_url: "https://cdn.example/p.m3u8" };
  return {
    "element:getElementByIdSecondPage": () => ({ banner: [], data: [mv] }),
    "element:getElementById": () => ({ value: [mv] }),
    "mv:search": () => ({ data: [mv] }),
    "mv:detail": () => ({ mv: mv }),
  };
}

function load(options) {
  options = options || {};
  const handlers = serverHandlers();
  const requests = [];
  const filename = path.join(ROOT, "widgets", "av91.js");
  const source = fs.readFileSync(filename, "utf8");
  const ctx = {
    console: { log() {} },
    URL, Date, JSON, Promise, Math, encodeURIComponent, decodeURIComponent, setTimeout,
    Widget: {
      http: {
        get: async (url) => {
          requests.push(["GET", url]);
          if (options.coverBroken) throw new Error("network down");
          return { status: 200, headers: {}, data: COVER_ENC };
        },
        post: async (url, body) => {
          requests.push(["POST", url]);
          const m = /^client=pwa&data=([^&]*)&timestamp=(\d+)&sign=([0-9a-f]{32})$/.exec(String(body));
          if (!m) return { status: 200, data: JSON.stringify({ errcode: 1 }) };
          const base = "client=pwa&data=" + m[1] + "&timestamp=" + m[2];
          const want = crypto.createHash("md5").update(crypto.createHash("sha256").update(base + SIGN_KEY).digest("hex")).digest("hex");
          if (m[3] !== want) return { status: 200, data: JSON.stringify({ errcode: 1 }) };
          const inner = JSON.parse(cbcDecrypt(m[1]));
          const handler = handlers[inner.mod + ":" + inner.code];
          if (!handler) return { status: 200, data: JSON.stringify({ errcode: 1 }) };
          const plain = JSON.stringify({ status: 1, data: handler(inner) });
          return { status: 200, data: JSON.stringify({ errcode: 0, data: cbcEncrypt(plain) }) };
        },
      },
      sharedCache: null,
      storage: null,
    },
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename });
  ctx.__requests = requests;
  return ctx;
}

function testMetadata() {
  const w = load();
  const meta = w.WidgetMetadata;
  assert.strictEqual(meta.id, "hyj1817.av91.home");
  assert.ok(meta.icon.startsWith("https://"));
  assert.strictEqual(typeof w.loadDetail, "function");
  assert.ok(meta.modules.some((m) => m.id === "categories"));
  const streams = meta.modules.filter((m) => m.type === "stream");
  assert.strictEqual(streams.length, 1);
  assert.strictEqual(streams[0].id, "loadResource");
  assert.ok(meta.globalParams.some((p) => p.name === "multiSource"));
  assert.ok(meta.search && meta.search.functionName === "search");
}

function testCrypto() {
  const w = load();
  for (const text of ["", "abc", "91AV 测试", "y".repeat(200)]) {
    assert.strictEqual(w.wkSha256Hex(w.wkUtf8Bytes(text)), crypto.createHash("sha256").update(text, "utf8").digest("hex"));
    assert.strictEqual(w.wkMd5Hex(text), crypto.createHash("md5").update(text, "utf8").digest("hex"));
  }
  for (const keyLen of [16, 24, 32]) {
    const key = crypto.randomBytes(keyLen), iv = crypto.randomBytes(16), pt = crypto.randomBytes(16 * (1 + (keyLen % 3)));
    const c = crypto.createCipheriv("aes-" + keyLen * 8 + "-cbc", key, iv);
    c.setAutoPadding(false);
    const enc = Buffer.concat([c.update(pt), c.final()]);
    const out = w.wkAesCbcDecrypt(Array.from(key), Array.from(iv), Array.from(enc));
    assert.ok(Buffer.from(out).equals(pt), "AES-" + keyLen * 8 + " CBC 解密要与 node:crypto 一致");
  }
  const pt = "hello 世界";
  const b64 = w.wkCrypto.aesEncrypt(pt, AES_KEY, AES_IV,
    { mode: "CBC", padding: "Pkcs7", keyEncoding: "utf8", ivEncoding: "utf8", inputEncoding: "utf8", outputEncoding: "base64" });
  assert.strictEqual(b64, cbcEncrypt(pt));
  const back = w.wkCrypto.aesDecrypt(b64, AES_KEY, AES_IV,
    { mode: "CBC", padding: "Pkcs7", keyEncoding: "utf8", ivEncoding: "utf8", inputEncoding: "base64", outputEncoding: "utf8" });
  assert.strictEqual(back, pt);
}

function testLinkCodec() {
  const w = load();
  assert.strictEqual(w.avMakeLink("a1abc"), "av91:a1abc");
  const link = w.avMakeLink("a1abc", "main", "v");
  assert.strictEqual(link, "av91:a1abc:main:v");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.avParseLink(link))), { contentId: "a1abc", groupId: "main", episodeId: "v" });
  assert.strictEqual(w.avParseLink(encodeURIComponent(link)).contentId, "a1abc");
  assert.strictEqual(w.avParseLink("dsp91:d1abc"), null);
  assert.strictEqual(w.avParseLink("av91:notice"), null);
}

async function testListing() {
  const w = load();
  const latest = await w.loadLatest({ page: "1", cover: "first3" });
  assert.strictEqual(latest.length, 1);
  assert.strictEqual(latest[0].title, "测试影片一");
  assert.ok(/^av91:a1/.test(latest[0].link));
  assert.ok(/^data:image\/jpeg;base64,/.test(latest[0].posterPath), "封面应解成 data URI");
  assert.ok(/408\.4万 播放/.test(latest[0].description), "副标题带播放量");
  assert.ok(w.__requests.some(([m, u]) => m === "POST" && u === "https://api3.lmqtqhiho.cc/api.php"));

  const cat = await w.loadCategory({ category: "14", page: "1" });
  assert.strictEqual(cat.length, 1);
  const found = await w.search({ keyword: "测试", page: "1" });
  assert.strictEqual(found.length, 1);
}

async function testDetailAndPlay() {
  const w = load();
  const latest = await w.loadLatest({ page: "1", cover: "off" });
  assert.strictEqual(latest[0].posterPath, undefined, "封面关闭时不显示");
  const detail = await w.loadDetail(latest[0].link);
  assert.ok(detail);
  assert.strictEqual(detail.title, "测试影片一");
  assert.strictEqual(detail.episodeItems.length, 1);
  assert.strictEqual(detail.episodeItems[0].episodeName, "正片");
  assert.ok(/标签A,标签B/.test(detail.description || ""));

  const sources = await w.loadResource({ link: detail.episodeItems[0].link });
  assert.strictEqual(sources.length, 1);
  assert.strictEqual(sources[0].url, "https://cdn.example/v.m3u8?auth_key=1");
  assert.strictEqual(sources[0].playerType, "app");
  assert.strictEqual(sources[0].description, "HLS");
}

async function testGuards() {
  const w = load();
  assert.strictEqual((await w.loadResource({ multiSource: "disabled", link: "av91:a1abc:main:v" })).length, 0);
  assert.strictEqual((await w.loadResource({ link: "bad" })).length, 0);
  assert.strictEqual(await w.loadDetail("bad"), null);
  assert.strictEqual((await w.search({ keyword: "  " })).length, 0);
  const broken = load({ coverBroken: true });
  const items = await broken.loadLatest({ page: "1", cover: "first3" });
  assert.strictEqual(items.length, 1, "封面失败也要返回列表");
  assert.strictEqual(items[0].posterPath, undefined);
}

(async () => {
  testMetadata();
  testCrypto();
  testLinkCodec();
  await testListing();
  await testDetailAndPlay();
  await testGuards();
  console.log("av91 tests passed");
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
