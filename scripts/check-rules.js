#!/usr/bin/env node
"use strict";
/**
 * 严格校验三种生成格式、与生成器逐字节一致性，以及 widgets/ 的静态 URL 域名覆盖。
 * 只扫描 widgets 顶层 .js，排除 fw-* / control.js 和 IGNORE；不执行模块或发起网络请求。
 * 不扫描 src/、rex/，不保证动态拼接、运行时配置、远端响应或轮换域名的覆盖。
 *
 *   node scripts/check-rules.js
 *
 * 格式错误、手改生成物、漏生成或可扫描域名未覆盖时退出码为 1。
 */
const fs = require("fs");
const path = require("path");

const { generatedFiles } = require("./generate-rules");

const ROOT = path.resolve(__dirname, "..");

/** 不属于站点、无需分流的域名：仓库自身、公共库、占位图等 */
const IGNORE = new Set([
  "github.com",
  "raw.githubusercontent.com",
  "cdn.jsdelivr.net",
  "hyj1817.github.io",
  "w3.org",
  "www.w3.org",
  "schema.org",
  "json-schema.org",
  "example.com",
  "www.example.com",
  "googletagmanager.com",
  "www.googletagmanager.com",
  "cloudflareinsights.com",
  "static.cloudflareinsights.com",
  "via.placeholder.com",
  "widgets-xd.vercel.app",
  "translate.googleapis.com",
  "clients5.google.com",
  "wsrv.nl",
  "i0.wp.com",
  // 本地 QX 桥接的占位域名：必须由 QX 重写在本机应答，不能进代理规则
  "txscript.pages.dev",
]);

/** 仅接受本仓库生成的两字段域名规则子集，不是通用客户端配置解析器。 */
function parseRules(text, format, filename = format) {
  if (!["qx", "surge", "clash"].includes(format)) throw new Error(`未知格式：${format}`);
  const list = [];
  const seen = new Set();
  let payload = false;
  const fail = (line, message) => { throw new Error(`${filename}:${line}: ${message}`); };
  const domain = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (format === "clash" && line === "payload:") {
      if (payload) fail(index + 1, "重复 payload");
      payload = true;
      continue;
    }
    let data = line;
    if (format === "clash") {
      if (!payload) fail(index + 1, "缺少 payload:");
      if (!/^  - \S/.test(raw)) fail(index + 1, "payload 条目必须以两个空格及 '- ' 开头");
      data = raw.slice(4);
    }
    const pattern = format === "qx"
      ? /^(host-suffix|host-keyword),\s*([^,\s]+)$/
      : /^(DOMAIN-SUFFIX|DOMAIN-KEYWORD),([^,\s]+)$/;
    const match = pattern.exec(data);
    if (!match || !domain.test(match[2])) {
      fail(index + 1, "必须为合法类型和域名两字段，禁止策略列、尾注或 domain-provider 写法");
    }
    const kind = /(?:suffix|SUFFIX)$/.test(match[1]) ? "host-suffix" : "host-keyword";
    const rule = { kind, value: match[2] };
    const key = `${kind},${rule.value}`;
    if (seen.has(key)) fail(index + 1, `重复规则 ${key}`);
    seen.add(key);
    list.push(rule);
  }
  if (format === "clash" && !payload) fail(1, "缺少 payload:");
  if (!list.length) fail(1, "规则集为空");
  return list;
}

function covered(host, list) {
  for (const rule of list) {
    if (rule.kind === "host-suffix" && (host === rule.value || host.endsWith("." + rule.value))) return true;
    if (rule.kind === "host-keyword" && host.indexOf(rule.value) >= 0) return true;
  }
  return false;
}

function widgetDomains(root = ROOT) {
  const found = new Map();
  const dir = path.join(root, "widgets");
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".js") || file.startsWith("fw-") || file === "control.js") continue;
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    const regex = /https?:\/\/([A-Za-z0-9._-]+\.[A-Za-z]{2,10})/g;
    let match;
    while ((match = regex.exec(source))) {
      const host = match[1].toLowerCase();
      if (IGNORE.has(host) || host.endsWith("githubusercontent.com") || host.endsWith("jsdelivr.net")) continue;
      if (!found.has(host)) found.set(host, new Set());
      found.get(host).add(file);
    }
  }
  return found;
}

function checkRules(root = ROOT) {
  const formats = {
    "fw-modules.qx.list": "qx",
    "fw-modules.surge.list": "surge",
    "fw-modules.clash.yaml": "clash",
  };
  const expected = generatedFiles();
  const parsed = {};
  for (const [name, format] of Object.entries(formats)) {
    const text = fs.readFileSync(path.join(root, "rules", name), "utf8");
    parsed[format] = parseRules(text, format, name);
    if (text !== expected[name]) {
      throw new Error(`生成物不同步：rules/${name}；请运行 npm run generate:rules 并提交全部三份文件`);
    }
  }
  const list = parsed.qx;
  const domains = widgetDomains(root);
  const missing = [];
  for (const [host, files] of domains) {
    if (!covered(host, list)) missing.push(`${host}（${[...files].join(", ")}）`);
  }
  if (missing.length) {
    throw new Error("规则集缺少以下静态域名，请更新 scripts/generate-rules.js 后运行 npm run generate:rules：\n  - " + missing.join("\n  - "));
  }
  return {
    artifacts: Object.keys(parsed).length,
    rules: list.length,
    suffix: list.filter(rule => rule.kind === "host-suffix").length,
    keyword: list.filter(rule => rule.kind === "host-keyword").length,
    staticDomains: domains.size,
  };
}

function main() {
  try {
    const result = checkRules();
    console.log(`三格式结构及生成一致性通过；widgets 静态 URL 覆盖：${result.staticDomains} 个域名 / ${result.rules} 条规则`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { parseRules, covered, widgetDomains, checkRules };

if (require.main === module) main();
