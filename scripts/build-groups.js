#!/usr/bin/env node
"use strict";
/**
 * 分组聚合模块：把同一分组的多个站点内联成一个文件，首页一栏就能看全组内容。
 *
 *   fw-drama-all.js    短剧聚合（黄果 + 黑桃）
 *   fw-hentai-all.js   里番聚合（Hentaimama / HStream / YinHentai / Hanime）
 *   fw-av-all.js       AV 聚合（MissAV / Jable / JAVDay / 91Porn / 碧池直播）
 *
 * 思路与早期 fw-all 一致：每个源包进一个命名空间 IIFE，聚合层按 link 前缀或域名
 * 路由 detail 与 resource。体积上限约 240 KB，超了会警告。
 *
 *   npm run build:groups
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const WIDGETS = path.join(ROOT, "widgets");
const MAX_BYTES = 240 * 1024;

const GROUPS = [
  {
    key: "drama",
    out: "fw-drama-all.js",
    title: "短剧聚合",
    description: "黄果短剧 + 黑桃短剧，一栏看两站最新",
    sources: ["huangguo.js", "huangguo-resource.js", "heitao.js"],
    routes: [{ prefix: ["huangguo:"] }, { prefix: ["heitao:"] }],
  },
  {
    key: "hentai",
    out: "fw-hentai-all.js",
    title: "里番聚合",
    description: "Hentaimama / HStream / YinHentai / Hanime，一栏看四站",
    sources: [
      "hentaimama.js", "hentaimama-resource.js",
      "hstream.js", "hstream-resource.js",
      "yinhentai.js", "yinhentai-resource.js",
      "hanime.js", "hanime-resource.js",
    ],
    routes: [{ prefix: ["hentaimama:"] }, { prefix: ["hstream:"] }, { prefix: ["yinhentai:"] }, { prefix: ["hanime:"] }],
  },
  {
    key: "av",
    out: "fw-av-all.js",
    title: "AV 聚合",
    description: "MissAV / Jable / JAVDay / 91Porn / 碧池直播，一栏看五站",
    // Jable 的元信息带 185 个分类枚举，内联后体积会翻倍，因此不进聚合，单独保留
    sources: ["missav.js", "missav-resource.js", "javday.js", "porn91.js", "bitchlives.js"],
    routes: [
      { prefix: ["missav:"] },
      { host: ["jable.tv", "fs1.app"] },
      { host: ["javday.app", "javday.homes"] },
      { host: ["91porn.com"] },
      { host: ["maiyoux.com", "xn--ypzw80d.com"] },
    ],
  },
];

function vmContext() {
  return {
    console: { log() {}, error() {}, warn() {} },
    URL, Date, JSON, Math, Object, Array, String, Number, Boolean, RegExp, Promise, Error,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, setTimeout, clearTimeout,
    Widget: { http: { get: async () => ({ data: "", status: 200 }), post: async () => ({ data: "", status: 200 }) }, html: { load: () => ({}) }, storage: null, sharedCache: null },
  };
}

function readSource(file) {
  const source = fs.readFileSync(path.join(WIDGETS, file), "utf8").replace(/\r\n/g, "\n");
  const context = vmContext();
  vm.createContext(context);
  vm.runInContext(source, context, { filename: file });
  const meta = context.WidgetMetadata;
  if (!meta || !Array.isArray(meta.modules)) throw new Error(`Invalid WidgetMetadata: ${file}`);
  return { file, source, meta };
}

function namespaceBlock(ns, source) {
  return `var ${ns} = (function () {\nvar WidgetMetadata;\n${source}\nreturn {\nmetadata: WidgetMetadata,\nref: function (name) { return typeof eval(name) === "function" ? eval(name) : null; },\n${""}};\n})();`;
}

function main() {
  for (const group of GROUPS) {
    const sources = group.sources.map(readSource);
    const blocks = [];
    const moduleDefs = [];
    const wrappers = [];
    const routeEntries = [];
    const searchFns = [];

    sources.forEach((item, index) => {
      const ns = `NS_${group.key.toUpperCase()}_${index}`;
      const exported = [];
      // 暴露所有顶层函数：metadata 里声明的 + 常见的 detail/resource 名字
      const names = new Set();
      item.meta.modules.forEach((m) => { if (m && m.functionName) names.add(m.functionName); });
      ["loadDetail", "loadResource", "search", "getList", "loadPage"].forEach((n) => {
        if (new RegExp(`(?:async\\s+)?function\\s+${n}\\s*\\(`).test(item.source)) names.add(n);
      });
      const exposed = [...names].map((n) => `    ${JSON.stringify(n)}: typeof ${n} === "function" ? ${n} : null`).join(",\n");
      blocks.push(`var ${ns} = (function () {\nvar WidgetMetadata;\n${item.source}\nreturn {\n  metadata: WidgetMetadata,\n${exposed}\n};\n})();`);
      exported.push(ns);

      const isResource = item.meta.modules.every((m) => m && m.type === "stream");
      if (!isResource) {
        item.meta.modules.forEach((module, mIndex) => {
          if (!module || module.type === "stream") return;
          const fnName = `${group.key}_${index}_m${mIndex}`;
          wrappers.push(`async function ${fnName}(params) {\n  return ${ns}[${JSON.stringify(module.functionName)}](params || {});\n}`);
          moduleDefs.push({
            id: `${group.key}-${index}-${mIndex}`,
            title: `[${item.meta.title}] ${module.title}`,
            description: module.description || "",
            functionName: fnName,
            type: "video",
            cacheDuration: module.cacheDuration || 600,
            params: JSON.parse(JSON.stringify(module.params || [])),
          });
        });
        if (item.meta.search && item.meta.search.functionName) {
          searchFns.push(`${ns}[${JSON.stringify(item.meta.search.functionName)}]`);
        }
      }
    });

    // 路由：把每个源按配置的 prefix / host 关联到它自己的 detail 与 resource
    group.routes.forEach((route, rIndex) => {
      const home = sources.find((s) => s.meta.modules.some((m) => m && m.type !== "stream") &&
        ((route.prefix && route.prefix.some((p) => JSON.stringify(s.meta).includes(p))) ||
         (route.host && route.host.some((h) => JSON.stringify(s.meta).includes(h)))));
      if (!home) return;
      const nsHome = `NS_${group.key.toUpperCase()}_${sources.indexOf(home)}`;
      const resourceSource = sources.find((s) => s.meta.modules.every((m) => m && m.type === "stream"));
      const nsRes = resourceSource ? `NS_${group.key.toUpperCase()}_${sources.indexOf(resourceSource)}` : null;
      routeEntries.push({ ...route, nsHome, nsRes });
    });

    const meta = {
      id: `hyj1817.${group.key}.all`,
      title: group.title,
      description: group.description,
      author: "HYJ1817",
      icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
      site: "https://github.com/HYJ1817/fw-modules",
      version: "1.0.0",
      requiredVersion: "0.0.2",
      detailCacheDuration: 60,
      globalParams: [
        { name: "multiSource", title: "是否启用聚合搜索", type: "enumeration", value: "enabled", enumOptions: [{ title: "启用", value: "enabled" }, { title: "禁用", value: "disabled" }] },
      ],
      modules: moduleDefs.concat([{
        id: "loadResource",
        title: `${group.title} 播放源`,
        functionName: "loadResource",
        type: "stream",
        cacheDuration: 0,
        params: [],
      }]),
      search: {
        title: `${group.title} 搜索`,
        functionName: "searchAll",
        params: [
          { name: "keyword", title: "关键词", type: "input" },
          { name: "page", title: "页码", type: "page", value: "1" },
        ],
      },
    };

    const routeCode = routeEntries.map((route) => {
      const test = route.prefix
        ? `route.prefix.some(function (p) { return value.indexOf(p) === 0; })`
        : `route.host.some(function (h) { return value.toLowerCase().indexOf("://" + h + "/") >= 0 || value.toLowerCase().indexOf("://www." + h + "/") >= 0; })`;
      return `  { prefix: ${JSON.stringify(route.prefix || null)}, host: ${JSON.stringify(route.host || null)},
    test: function (value) { return ${test}; },
    detail: ${route.nsHome}["loadDetail"] || null,
    resource: ${route.nsRes ? `${route.nsRes}["loadResource"]` : "null"} }`;
    }).join(",\n");

    const searchCode = searchFns.length
      ? `async function searchAll(params) {
  var fns = [${searchFns.join(", ")}];
  var groups = await Promise.all(fns.map(function (fn) {
    return Promise.resolve().then(function () { return fn(params || {}); }).catch(function () { return []; });
  }));
  var seen = {}, out = [];
  groups.forEach(function (items) {
    (Array.isArray(items) ? items : []).forEach(function (item) {
      var key = String(item && (item.link || item.id) || "");
      if (item && key && !seen[key]) { seen[key] = true; out.push(item); }
    });
  });
  return out;
}`
      : `async function searchAll() { return []; }`;

    const output = `/* Generated by scripts/build-groups.js. Group: ${group.key}. Do not edit directly. */

WidgetMetadata = ${JSON.stringify(meta, null, 2)};

${blocks.join("\n\n")}

${wrappers.join("\n\n")}

var GROUP_ROUTES = [
${routeCode}
];

function groupRoute(link) {
  var value = String(link || "");
  if (/%3A/i.test(value)) { try { value = decodeURIComponent(value); } catch (e) {} }
  for (var i = 0; i < GROUP_ROUTES.length; i++) if (GROUP_ROUTES[i].test(value)) return GROUP_ROUTES[i];
  return null;
}

async function loadDetail(link) {
  var route = groupRoute(link);
  if (!route || !route.detail) return null;
  return await route.detail(link);
}

${searchCode}

async function loadResource(params) {
  params = params || {};
  if (params.multiSource === "disabled") return [];
  var link = String(params.link || params.url || params.id || "");
  var route = groupRoute(link);
  if (!route) return [];
  if (route.resource) return await route.resource(params);
  // 内联播放的源（JAVDay / 91Porn / 碧池直播）：详情里直接带 videoUrl
  if (route.detail) {
    try {
      var detail = await route.detail(link);
      if (detail && detail.videoUrl) {
        return [{
          name: "${group.title} · 直连",
          description: /\\.m3u8/i.test(detail.videoUrl) ? "HLS" : "视频",
          url: detail.videoUrl,
          customHeaders: detail.customHeaders || {},
          playerType: detail.playerType || "app",
        }];
      }
    } catch (error) {
      console.log("${group.title} 解析失败: " + ((error && error.message) || error));
    }
  }
  return [];
}
`;

    fs.writeFileSync(path.join(WIDGETS, group.out), output);
    const size = Buffer.byteLength(output, "utf8");
    const flag = size > MAX_BYTES ? " ⚠ 超过 240KB 上限" : size > MAX_BYTES * 0.95 ? " ⚠ 接近上限" : "";
    console.log(`✓ widgets/${group.out}  ${(size / 1024).toFixed(1)}KB / ${output.split("\n").length} 行 / ${moduleDefs.length} 个内容模块${flag}`);
  }
}

main();
