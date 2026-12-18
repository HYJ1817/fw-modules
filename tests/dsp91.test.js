/**
 * 91短视频（WeBox 移植版）单测
 *
 * 1. 纯 JS crypto（SHA-256 / MD5 / AES-CBC / PKCS7）与 node:crypto 交叉校验
 * 2. 链接编解码、元信息
 * 3. 加密 PWA 信封端到端：假站点用 node:crypto 当服务端，验证签名、请求解密、响应加密
 * 4. 封面 AES-128-CBC 解密（js 内解密成 data URI）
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

const PWA_KEY = Buffer.from("cc88ddc9357ff461e08f047aedee692b", "utf8");
const PWA_IV = Buffer.from("e89225cfbbimgkcu", "utf8");
const IMG_KEY = Buffer.from("f5d965df75336270", "utf8");
const IMG_IV = Buffer.from("97b60394abc2fbe1", "utf8");

function cfb128(key, iv, data, decrypt) {
  const ecb = crypto.createCipheriv("aes-256-ecb", key, null);
  ecb.setAutoPadding(false);
  const out = Buffer.alloc(data.length);
  let prev = Buffer.from(iv);
  for (let off = 0; off < data.length; off += 16) {
    const stream = ecb.update(prev);
    const n = Math.min(16, data.length - off);
    for (let i = 0; i < n; i++) out[off + i] = data[off + i] ^ stream[i];
    prev = Buffer.alloc(16);
    if (decrypt) data.copy(prev, 0, off, off + n);
    else out.copy(prev, 0, off, off + n);
  }
  return out;
}

function makeCover(buf) {
  const pad = 16 - (buf.length % 16);
  const padded = Buffer.concat([buf, Buffer.alloc(pad, pad)]);
  const c = crypto.createCipheriv("aes-128-cbc", IMG_KEY, IMG_IV);
  return Buffer.concat([c.update(padded), c.final()]);
}

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(253, 0x41)]);
const COVER_ENC = makeCover(JPEG);

function serverHandlers() {
  const video = { id: 1, uuid: "u1", title: "测试视频一", duration: 60, nickName: "作者", video_tag_name: "标签", coins: 0,
    thumbImg: '{"ori":"https://img.example/a.jpg","360":"https://img.example/a!360.jpg"}', thumb: '{"ori":"https://img.example/b.jpg"}' };
  const drama = { id: 2325, title: "测试短剧", update_status: "已完结", total_episodes: 2, coins: 5, cover: '{"ori":"https://img.example/d.jpg"}' };
  return {
    "index:home": () => ({ status: 1, data: [video] }),
    "system:index": () => ({ status: 1, data: { nav_list: [{ id: 1, name: "推荐" }, { id: 6, name: "热点" }] } }),
    "element:getConstructById": () => ({ status: 1, data: [{ list: [{ id: 2, uuid: "u2", title: "分类视频", thumbImg: '{"360":"https://img.example/c.jpg"}' }] }] }),
    "aidrama:home": () => ({ status: 1, data: { list: [drama], has_more: false } }),
    "index:search_v1": () => ({ status: 1, data: [{ id: 3, uuid: "u3", title: "搜索结果", thumbImg: '{"360":"https://img.example/e.jpg"}' }] }),
    "index:detail_v1": (inner) => ({ status: 1, data: { id: inner.id, title: "详情标题", duration: 120, nickName: "作者X",
      playUrl: "https://cdn.example/play.m3u8?auth_key=1", preview_sources: { url_264: "https://cdn.example/preview.m3u8" } } }),
    "aidrama:episodes": () => ({ status: 1, data: { list: [{ id: 1, title: "第1集", full_m3u8: "https://cdn.example/ep1.m3u8" }, { id: 2, title: "第2集", is_locked: true }] } }),
  };
}

function load(options) {
  options = options || {};
  const handlers = serverHandlers();
  const requests = [];
  const filename = path.join(ROOT, "widgets", "dsp91.js");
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
          const want = crypto.createHash("md5").update(crypto.createHash("sha256").update(base + PWA_KEY.toString("utf8")).digest("hex")).digest("hex");
          if (m[3] !== want) return { status: 200, data: JSON.stringify({ errcode: 1 }) };
          const inner = JSON.parse(cfb128(PWA_KEY, PWA_IV, Buffer.from(m[1], "hex"), true).toString("utf8"));
          const handler = handlers[inner.mod + ":" + inner.code];
          if (!handler) return { status: 200, data: JSON.stringify({ errcode: 1 }) };
          const plain = JSON.stringify(handler(inner));
          const cipher = cfb128(PWA_KEY, PWA_IV, Buffer.from(plain, "utf8"), false);
          return { status: 200, data: JSON.stringify({ errcode: 0, data: cipher.toString("hex") }) };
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
  assert.strictEqual(meta.id, "hyj1817.dsp91.home");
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
  for (const text of ["", "abc", "91短视频 测试", "x".repeat(200)]) {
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
  const b64 = w.wkCrypto.aesEncrypt(pt, "f1b97d6206b8ccd91b75f90d97cb11ea", "bbb5e8de80737ee0",
    { mode: "CBC", padding: "Pkcs7", keyEncoding: "utf8", ivEncoding: "utf8", inputEncoding: "utf8", outputEncoding: "base64" });
  const c = crypto.createCipheriv("aes-256-cbc", Buffer.from("f1b97d6206b8ccd91b75f90d97cb11ea"), Buffer.from("bbb5e8de80737ee0"));
  assert.strictEqual(b64, Buffer.concat([c.update(pt, "utf8"), c.final()]).toString("base64"));
  const back = w.wkCrypto.aesDecrypt(b64, "f1b97d6206b8ccd91b75f90d97cb11ea", "bbb5e8de80737ee0",
    { mode: "CBC", padding: "Pkcs7", keyEncoding: "utf8", ivEncoding: "utf8", inputEncoding: "base64", outputEncoding: "utf8" });
  assert.strictEqual(back, pt);
  assert.strictEqual(w.wkB64UrlDecode(w.wkB64UrlEncode("中文 a+b")), "中文 a+b");
  assert.strictEqual(w.wkUnescape(w.wkEscape("中文 A+")), "中文 A+");
}

function testLinkCodec() {
  const w = load();
  assert.strictEqual(w.dpMakeLink("d1abc"), "dsp91:d1abc");
  const link = w.dpMakeLink("d1abc", "main", "v");
  assert.strictEqual(link, "dsp91:d1abc:main:v");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.dpParseLink(link))), { contentId: "d1abc", groupId: "main", episodeId: "v" });
  assert.strictEqual(w.dpParseLink(encodeURIComponent(link)).contentId, "d1abc");
  assert.strictEqual(w.dpParseLink("huangguo:1"), null);
  assert.strictEqual(w.dpParseLink("dsp91:notice"), null);
}

async function testBareRuntime() {
  const w = load();
  assert.strictEqual(typeof w.TextEncoder, "function", "裸运行时也要有 TextEncoder 兜底");
  assert.strictEqual(typeof w.atob, "function");
  assert.strictEqual(typeof w.btoa, "function");
}

async function testListing() {
  const w = load();
  const items = await w.loadHome({ page: "1", cover: "first3" });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].title, "测试视频一");
  assert.ok(/^dsp91:d1/.test(items[0].link));
  assert.ok(items[0].description.indexOf("1:00") === 0, "副标题带时长");
  assert.ok(/^data:image\/jpeg;base64,/.test(items[0].posterPath), "封面应解成 data URI");
  assert.ok(w.__requests.some(([m, u]) => m === "POST" && u === "https://api4.cdpebyuwy.cc/pwa.php"));

  const nav = await w.loadCategory({ category: "nav:6", page: "1" });
  assert.strictEqual(nav.length, 1);
  assert.strictEqual(nav[0].title, "分类视频");
  const drama = await w.loadCategory({ category: "drama", page: "1" });
  assert.strictEqual(drama.length, 1);
  assert.strictEqual(drama[0].title, "测试短剧");

  const found = await w.search({ keyword: "测试", page: "1" });
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].title, "搜索结果");
}

async function testDetailAndPlay() {
  const w = load();
  const items = await w.loadHome({ page: "1", cover: "off" });
  assert.strictEqual(items[0].posterPath, undefined, "封面关闭时不显示");
  const detail = await w.loadDetail(items[0].link);
  assert.ok(detail);
  assert.strictEqual(detail.title, "详情标题");
  assert.strictEqual(detail.episodeItems.length, 1);
  assert.strictEqual(detail.episodeItems[0].episodeName, "正片");

  const sources = await w.loadResource({ link: detail.episodeItems[0].link });
  assert.strictEqual(sources.length, 1);
  assert.strictEqual(sources[0].url, "https://cdn.example/play.m3u8?auth_key=1");
  assert.strictEqual(sources[0].playerType, "app");
  assert.strictEqual(sources[0].description, "HLS");

  const drama = await w.loadCategory({ category: "drama", page: "1" });
  const dramaDetail = await w.loadDetail(drama[0].link);
  assert.strictEqual(dramaDetail.title, "测试短剧");
  assert.strictEqual(dramaDetail.episodeItems.length, 2);
  assert.ok(/需解锁/.test(dramaDetail.episodeItems[1].episodeName));
  const ep1 = await w.loadResource({ link: dramaDetail.episodeItems[0].link });
  assert.strictEqual(ep1[0].url, "https://cdn.example/ep1.m3u8");
}

async function testGuards() {
  const w = load();
  assert.strictEqual((await w.loadResource({ multiSource: "disabled", link: "dsp91:d1abc:main:v" })).length, 0);
  assert.strictEqual((await w.loadResource({ link: "bad" })).length, 0);
  assert.strictEqual(await w.loadDetail("bad"), null);
  assert.strictEqual((await w.search({ keyword: "  " })).length, 0);
  const notice = await w.loadHome({ page: "1", host: "https://api4.cdpebyuwy.cc/" });
  assert.ok(notice.length >= 1, "正常请求应返回条目");
  // 封面拉取失败不影响列表
  const broken = load({ coverBroken: true });
  const items = await broken.loadHome({ page: "1", cover: "first3" });
  assert.strictEqual(items.length, 1, "封面失败也要返回列表");
  assert.strictEqual(items[0].posterPath, undefined);
}

(async () => {
  testMetadata();
  testCrypto();
  testLinkCodec();
  await testBareRuntime();
  await testListing();
  await testDetailAndPlay();
  await testGuards();
  console.log("dsp91 tests passed");
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
