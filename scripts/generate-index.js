"use strict";
/**
 * 生成四份按内容分组的订阅清单：
 *   fw-hentai.fwd（里番）/ fw-drama.fwd（短剧）/ fw-av.fwd（AV）/ fw-movie.fwd（影视）
 * 全量清单与四合一子集已下线；分组之间互不重叠，合起来等于全部可分发组件。
 * ---------------------------------------------------------------------------
 * 相比早期版本的三处修正：
 *   1. 自动发现 widgets/*.js，不再维护硬编码文件列表。
 *      早期硬编码列表只有 7 个文件，比实际清单少 4 条 —— 跑一次就会把
 *      hentaimama 与 missav 的条目从清单里删掉，且不会有任何报错。
 *   2. 保留清单中已存在的额外字段（如 type: "url"）。这些字段生成器不产出，
 *      早期版本重新生成时会把它们全部丢失。
 *   3. 先校验全部分组、删除的 ID 和提交内容，再暂存写入；失败时回滚。
 *
 * 用法：node scripts/generate-index.js [--allow-shrink]
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

/** 四份互不重叠的分组订阅。 */
const GROUP_OUTPUTS = [
  {
    file: path.join(ROOT, "fw-hentai.fwd"),
    title: "里番",
    description: "Hentaimama / HStream / YinHentai / Hanime / girigiri 动漫的首页与播放源（9 个组件）",
    files: ["hentaimama.js", "hentaimama-resource.js", "hstream.js", "hstream-resource.js", "yinhentai.js", "yinhentai-resource.js", "hanime.js", "hanime-resource.js", "girigiri.js"],
  },
  {
    file: path.join(ROOT, "fw-drama.fwd"),
    title: "短剧",
    description: "黄果短剧与黑桃短剧的首页、播放源（3 个组件）",
    files: ["huangguo.js", "huangguo-resource.js", "heitao.js"],
  },
  {
    file: path.join(ROOT, "fw-av.fwd"),
    title: "AV",
    description: "MissAV / Jable / XChina / Avbebe / SupJav / JAVDay / 91Porn / 碧池直播 / 51吃瓜 / 91短视频 / 91AV / 涩里番 / 足控社 / 夜未央 / 欢爱视频 / MemoJav / 123AV / NewAV / 糖心 Vlog（站点直连）/ GetAV 原生接口与四合一第三方模块（27 个组件）",
    files: ["missav.js", "missav-resource.js", "jable.js", "jable-resource.js", "xchina.js", "xchina-resource.js", "avbebe.js", "avbebe-resource.js", "supjav-webox.js", "javday.js", "porn91.js", "bitchlives.js", "gua51.js", "dsp91.js", "av91.js", "serifan.js", "zukong.js", "yeweiyang.js", "huanai.js", "memojav.js", "av123.js", "newav.js", "tangxin.js", "getav.js", "one.js", "perverzija.js", "supjav.js"],
  },
  {
    file: path.join(ROOT, "fw-movie.fwd"),
    title: "影视",
    description: "4KVM 播放源与苹果CMS 聚合源（2 个组件）",
    files: ["4kvm-resource.js", "maccms-source.js"],
  },
];

const { execFileSync } = require("child_process");
const OWNER = "HYJ1817";
const REPOSITORY = "fw-modules";

/** 不进入正式清单的文件：构建产物与独立诊断模块，按设计走单独的 Raw 链接。 */
const EXCLUDED_FILES = new Set([
  "fw-diagnostics.js",
  "fw-sourcecheck.js",
  "fw-probe.js",
  "control.js",
  "getav.js",
  "one.js",
  "perverzija.js",
  "supjav.js",
]);

/** 生成器负责产出的字段；其余字段从现有清单继承，避免丢失手工配置。 */
const GENERATED_FIELDS = new Set(["id", "title", "description", "requiredVersion", "version", "author", "url"]);

function metadataFromFile(filename, root) {
  const fullPath = path.join(root, "widgets", filename);
  const context = vm.createContext({
    Widget: { http: {}, storage: null, sharedCache: null },
    console: { log() {}, error() {}, warn() {} },
    URL, setTimeout, clearTimeout, Uint8Array, DataView, ArrayBuffer, WebAssembly,
  });
  vm.runInContext(fs.readFileSync(fullPath, "utf8"), context, { filename: fullPath, timeout: 5000 });
  const item = context.WidgetMetadata;
  if (!item || !item.id || !item.title || !item.version) throw new Error("WidgetMetadata 无效: " + filename);
  return { file: filename, entry: {
    id: item.id, title: item.title, description: item.description || "",
    requiredVersion: item.requiredVersion || "0.0.1", version: item.version,
    author: item.author || OWNER,
  } };
}

function readPrevious(groups) {
  const previous = [], extras = new Map();
  for (const group of groups) {
    let data;
    try { data = JSON.parse(fs.readFileSync(group.file, "utf8")); }
    catch (error) {
      if (error.code === "ENOENT") continue;
      throw new Error("旧清单不可读，拒绝覆盖：" + group.file, { cause: error });
    }
    if (!Array.isArray(data.widgets)) throw new Error("旧清单缺少 widgets：" + group.file);
    for (const widget of data.widgets) {
      previous.push(widget.id);
      const extra = {};
      for (const key of Object.keys(widget)) if (!GENERATED_FIELDS.has(key)) extra[key] = widget[key];
      if (!extras.has(widget.id)) extras.set(widget.id, extra);
    }
  }
  return { previous, extras };
}

// Stage every output before replacing any manifest. If replacement fails,
// restore the previous files; this is rollback, not a cross-file atomic rename.
function writeManifests(outputs, io = fs) {
  const staged = [], replaced = [];
  try {
    for (let i = 0; i < outputs.length; i++) {
      const item = outputs[i];
      const before = io.existsSync(item.file) ? io.readFileSync(item.file, "utf8") : null;
      if (before === item.text) continue;
      const temporary = item.file + ".tmp-" + process.pid + "-" + i;
      const stage = { ...item, before, temporary };
      staged.push(stage);
      io.writeFileSync(temporary, item.text, "utf8");
    }
    for (const item of staged) {
      io.renameSync(item.temporary, item.file);
      replaced.push(item);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const item of replaced.reverse()) {
      try {
        if (item.before === null) io.unlinkSync(item.file);
        else {
          io.writeFileSync(item.temporary, item.before, "utf8");
          io.renameSync(item.temporary, item.file);
        }
      } catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
    }
    if (rollbackErrors.length) throw new Error("清单写入失败，部分回滚失败：" + rollbackErrors.join("; "), { cause: error });
    throw error;
  } finally {
    for (const item of staged) if (io.existsSync(item.temporary)) io.unlinkSync(item.temporary);
  }
}

function generateIndex(options = {}) {
  const root = options.root || ROOT;
  const groups = options.groups || GROUP_OUTPUTS.map(group => ({ ...group, file: path.join(root, path.basename(group.file)) }));
  const files = fs.readdirSync(path.join(root, "widgets")).filter(name => name.endsWith(".js") && !EXCLUDED_FILES.has(name)).sort();
  if (!files.length) throw new Error("widgets/ 下没有可用的组件文件");
  const { previous, extras } = readPrevious(groups);
  const seenFiles = new Set(), seenIds = new Set();
  const parsed = new Map();
  function metadata(file) {
    if (!parsed.has(file)) parsed.set(file, metadataFromFile(file, root));
    return parsed.get(file);
  }
  const prepared = groups.map(group => {
    const entries = group.files.map(file => {
      if (seenFiles.has(file)) throw new Error("分组清单文件重复：" + file);
      seenFiles.add(file);
      const { entry } = metadata(file);
      if (seenIds.has(entry.id)) throw new Error("组件 ID 重复：" + entry.id);
      seenIds.add(entry.id);
      return { ...entry, ...(extras.get(entry.id) || {}), file };
    });
    return { group, entries };
  });
  const missing = files.filter(file => !seenFiles.has(file));
  if (missing.length) throw new Error("以下组件没有归入任何分组：" + missing.join(", "));
  const removed = [...new Set(previous)].filter(id => !seenIds.has(id));
  if (removed.length && !options.allowShrink) throw new Error("拒绝删除已有组件：" + removed.join(", ") + "；确认删除时使用 --allow-shrink");

  const commit = options.commit || execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  if (!/^[0-9a-f]{40}$/i.test(commit)) throw new Error("必须使用有效的完整提交 SHA");
  if (options.checkPinned !== false) {
    for (const relative of [...seenFiles].map(file => "widgets/" + file).concat("icon.png")) {
      let committed;
      try { committed = execFileSync("git", ["show", commit + ":" + relative], { cwd: root, maxBuffer: 16 * 1024 * 1024 }); }
      catch (error) { throw new Error("目标提交缺少组件：" + relative, { cause: error }); }
      if (!committed.equals(fs.readFileSync(path.join(root, relative)))) {
        throw new Error("组件尚未提交或与目标提交不同，请先提交产物：" + relative);
      }
    }
  }
  const base = "https://cdn.jsdelivr.net/gh/" + OWNER + "/" + REPOSITORY + "@" + commit;
  const outputs = prepared.map(({ group, entries }) => ({ file: group.file, text: JSON.stringify({
    title: group.title, description: group.description, icon: base + "/icon.png",
    widgets: entries.map(({ file, ...entry }) => ({ ...entry, url: base + "/widgets/" + encodeURIComponent(file) })),
  }, null, 2) + "\n" }));
  writeManifests(outputs, options.io || fs);
  return { files: outputs.map(output => path.relative(root, output.file)), widgets: seenIds.size, commit, removed };
}

if (require.main === module) {
  try {
    const result = generateIndex({ allowShrink: process.argv.includes("--allow-shrink") });
    console.log("Generated " + result.files.join(", ") + " (" + result.widgets + " widgets @ " + result.commit + ")");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { generateIndex, writeManifests };
