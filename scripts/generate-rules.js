#!/usr/bin/env node
"use strict";
/**
 * 生成仓库内所有模块用到的站点域名规则集：
 *   rules/fw-modules.qx.list      Quantumult X（host-suffix）
 *   rules/fw-modules.surge.list   Surge / Loon / Stash / Shadowrocket（DOMAIN-SUFFIX）
 *   rules/fw-modules.clash.yaml   Clash / Mihomo（rule-provider classical payload）
 *
 * 域名按内容分组整理，并在注释里标明归属模块。改完 widget 或换域名后跑：
 *   npm run generate:rules
 *
 * 规则只输出匹配类型与域名，不包含策略组；在客户端的规则集引用处自行选择策略组。
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "rules");

/** 分组 -> 域名（含注释说明）。key 是分组标题，值里 suffix 是域名后缀，note 是归属说明。 */
const GROUPS = [
  {
    title: "里番 / 动漫",
    items: [
      { suffix: "hentaimama.io", note: "Hentaimama 站点与图片" },
      { suffix: "hstream.moe", note: "HStream 站点与播放" },
      { suffix: "yinhentai.com", note: "YinHentai 站点与播放" },
      { suffix: "hanime.tv", note: "Hanime 站点" },
      { suffix: "htv-services.com", note: "Hanime 搜索接口" },
      { suffix: "girigirilove.icu", note: "girigiri 动漫站点" },
      { suffix: "girigirilove.com", note: "girigiri 图片与 m3u8 CDN" },
      { suffix: "girigirilove.top", note: "girigiri 备用域名" },
    ],
  },
  {
    title: "短剧",
    items: [
      { suffix: "huangguoai.com", note: "黄果短剧主站" },
      { suffix: "huangguoai.ai", note: "黄果短剧备用站" },
      { suffix: "heitaodj.com", note: "黑桃短剧站点" },
      { suffix: "djqiepian.app", note: "黑桃短剧封面与 m3u8 CDN" },
    ],
  },
  {
    title: "AV",
    items: [
      { suffix: "supjav.blog", note: "SupJav 主站" },
      { suffix: "supjav.com", note: "SupJav 镜像" },
      { suffix: "upload18.org", note: "SupJav 播放器页" },
      { suffix: "upload18.cc", note: "SupJav 封面图床" },
      { suffix: "helvid.com", note: "SupJav HLS 签名 CDN" },
      { suffix: "supremejav.com", note: "SupJav embed 解析接口（lk1.）" },
      { suffix: "streamtape.com", note: "SupJav 备用线路 ST" },
      { suffix: "streamtape.net", note: "SupJav 备用线路 ST 备用域" },
      { suffix: "missav.fans", note: "MissAV 默认站" },
      { suffix: "missav.ws", note: "MissAV 主域" },
      { suffix: "missav.live", note: "MissAV 备用镜像" },
      { suffix: "mrstcdn.store", note: "MissAV 封面与 m3u8 CDN（surrit / fourhoi 子域）" },
      { suffix: "fourhoi.com", note: "MissAV 女优头像 CDN" },
      { suffix: "surrit.com", note: "MissAV 分片 CDN" },
      { suffix: "jable.tv", note: "Jable 主站" },
      { suffix: "fs1.app", note: "Jable 取页备用域" },
      { suffix: "xchina.co", note: "XChina 站点与语言镜像" },
      { suffix: "xchina.download", note: "XChina 图片 CDN" },
      { suffix: "myjav.tv", note: "XChina 播放 CDN" },
      { suffix: "avbebe.com", note: "Avbebe 站点" },
      { suffix: "52cute.com", note: "Avbebe 播放 CDN" },
      { suffix: "getav.net", note: "GetAV 站点" },
      { suffix: "getav.co", note: "GetAV 原生接口（/api）" },
      { suffix: "worldstatic.com", note: "GetAV 静态资源" },
      { suffix: "tangxinvlog.pro", note: "糖心 Vlog 站点与索引" },
      { suffix: "5gcdn.xyz", note: "糖心 Vlog 封面与 HLS CDN" },
      { suffix: "perverzija.com", note: "Perverzija 站点" },
      { suffix: "xtremestream.xyz", note: "Perverzija 播放 CDN" },
      { suffix: "wufazhuce.com", note: "ONE 一个官方站" },
      { suffix: "javday.app", note: "JAVDay 站点" },
      { suffix: "javday.homes", note: "JAVDay 播放 CDN" },
      { suffix: "91porn.com", note: "91Porn 站点" },
      { suffix: "killcovid2021.com", note: "91Porn 预览缩略图" },
      { suffix: "btc620.com", note: "91Porn 视频 CDN（la.btc620.com）" },
      { suffix: "maiyoux.com", note: "碧池直播列表接口（api.maiyoux.com:81）" },
      { suffix: "xn--ypzw80d.com", note: "碧池直播 FLV 流（xbo.视频.com）" },
      { suffix: "quanyuanhj.com", note: "碧池直播封面图" },
      { suffix: "cdpebyuwy.cc", note: "91短视频接口（api4.）" },
      { suffix: "gphphyshf.cc", note: "91短视频备用接口（api4.）" },
      { suffix: "hfdqcn.cn", note: "91 系封面与播放 CDN（new. / tp1. 等）" },
      { suffix: "bustvg.cn", note: "91 系 m3u8 CDN" },
      { suffix: "lmqtqhiho.cc", note: "91AV 接口（api3.）" },
      { suffix: "rnwupyqtu.cc", note: "51吃瓜站点（镜像域名会变，可自行补）" },
      { suffix: "ksfwni.cn", note: "51吃瓜封面与 HLS CDN（pic / hls 子域）" },
      { suffix: "api.2b37894.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.3459381.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.35a46dd.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.43b8477.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.5ce3771.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.61c76a0.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.632d809.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.em1oifd0.com", note: "ONE 后端 API（会轮换）" },
      { suffix: "api.j7y675.com", note: "ONE 后端 API（会轮换）" },
    ],
  },
  {
    title: "涩里番",
    items: [
      { suffix: "dvfu3r1d1g0kn.cloudfront.net", note: "涩里番主站与接口（CloudFront 分发，域名会变）" },
      { suffix: "d1qckjkcf9igu5.cloudfront.net", note: "涩里番 m3u8 文件服务" },
      { suffix: "xqzrsn.cn", note: "涩里番封面图床（wiycpic.）" },
      { suffix: "zptaev.cn", note: "涩里番视频分片 CDN（s50chd.）" },
    ],
  },
  {
    title: "足控社",
    items: [
      { suffix: "zks03.cc", note: "足控社主站" },
      { suffix: "zks01.cc", note: "足控社备用站" },
      { suffix: "zks02.cc", note: "足控社备用站" },
      { suffix: "zksimg.xyz", note: "足控社封面图床（tu.）" },
      { suffix: "zkscdn.com", note: "足控社播放 CDN（bao.）" },
      { suffix: "bananami.xyz", note: "足控社 API（apiv2.）" },
      { suffix: "grapefruitmac.xyz", note: "足控社 API 备用（svc.）" },
      { suffix: "orangeni.xyz", note: "足控社 API 备用（core.）" },
      { suffix: "lemonmax.xyz", note: "足控社 API 备用（stream.）" },
      { suffix: "pomeloplus.xyz", note: "足控社 API 备用（doc.）" },
      { suffix: "504832.xyz", note: "足控社图标与静态图（aip1.）" },
    ],
  },
  {
    title: "夜未央",
    noPolicy: true,
    items: [
      { suffix: "52ywy.com", note: "夜未央主站、API（miniapp2.）与播放 CDN（s1.）" },
    ],
  },
  {
    title: "欢爱视频",
    items: [
      { suffix: "hokszt.com", note: "欢爱视频主站与 API" },
      { suffix: "hnxyjws.com", note: "欢爱视频播放 CDN（soost.）" },
      { suffix: "agfnzo.com", note: "欢爱视频备用前端（83yop51.）" },
    ],
  },
  {
    title: "MemoJav",
    items: [
      { suffix: "memojav.org", note: "MemoJav 主站与播放接口（/hls/get_video_info.php）" },
      { suffix: "memojav.net", note: "MemoJav 播放 CDN（video10.）" },
      { suffix: "dmm.co.jp", note: "MemoJav 封面原图（pics.dmm.co.jp）" },
    ],
  },
  {
    title: "123AV",
    items: [
      { suffix: "123av.com", note: "123AV 主站（列表、详情、搜索）" },
      { suffix: "123av.me", note: "123AV 封面 CDN（icdn.）" },
      { suffix: "sadie-shop.site", note: "123AV 播放器嵌入页（/e/、/stream；HLS 的 Referer 来源）" },
    ],
  },
  {
    title: "NewAV",
    items: [
      { suffix: "newav.co", note: "NewAV 站点与 API（列表、详情、HLS 代理）" },
      { suffix: "btkqgz.com", note: "NewAV HLS 分片 CDN（olivia.）" },
      { suffix: "kubokjcdn.com", note: "NewAV 源 m3u8 CDN（cdn.）" },
      { suffix: "d3jeuxj39y9yke.cloudfront.net", note: "NewAV 备用线路 2（CloudFront）" },
      { suffix: "dhdx4x1qhju9t.cloudfront.net", note: "NewAV 备用线路 3（CloudFront）" },
    ],
  },
  {
    title: "ONE 一个的轮换域名（后端 API 与图床会变，用关键字兜）",
    keyword: true,
    items: [
      { suffix: "mfpt8g.com", note: "ONE 后端 API（随机前缀）" },
      { suffix: "hkq57tt.com", note: "ONE 图床" },
      { suffix: "2u7qzt7.com", note: "ONE 图床" },
      { suffix: "s7n7ue8.com", note: "ONE 图床" },
      { suffix: "upmf83.com", note: "ONE 后端 API" },
    ],
  },
  {
    title: "影视",
    items: [
      { suffix: "4kvm.net", note: "4KVM 站点与播放" },
      { suffix: "jyzyapi.com", note: "苹果CMS 默认采集站" },
    ],
  },
];

function collect() {
  const seen = new Map();
  for (const group of GROUPS) {
    for (const item of group.items) {
      if (seen.has(item.suffix)) continue;
      seen.set(item.suffix, { ...item, group: group.title, keyword: !!group.keyword, noPolicy: !!group.noPolicy });
    }
  }
  return seen;
}

function qxLine(entry) {
  const kind = entry.keyword ? "host-keyword" : "host-suffix";
  return `${kind}, ${entry.suffix}`;
}
function surgeLine(entry) {
  const kind = entry.keyword ? "DOMAIN-KEYWORD" : "DOMAIN-SUFFIX";
  return `${kind},${entry.suffix}`;
}

function buildQx(entries) {
  const lines = [
    "# fw-modules 站点域名 · Quantumult X",
    "# 用法：启用 KOP 资源解析器，filter_remote URL 加 #policy=<用户策略>",
    "#   https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.qx.list#policy=Emby",
    "# 引用处设置 opt-parser=true，可同时设置 force-policy=Emby（改成自己的策略组）",
    "# 规则只含匹配类型与域名，不含策略组；不可裸作本地规则使用",
    "# 由 npm run generate:rules 生成，勿手改",
    "",
  ];
  let current = "";
  for (const entry of entries.values()) {
    if (entry.group !== current) {
      current = entry.group;
      lines.push("", `# ── ${current} ──`);
    }
    if (entry.note) lines.push(`# ${entry.note}`);
    lines.push(qxLine(entry));
  }
  return lines.join("\n") + "\n";
}

function buildSurge(entries) {
  const lines = [
    "# fw-modules 站点域名 · Surge / Loon / Stash / Shadowrocket",
    "# 用法：通过 RULE-SET 引用，在引用处指定策略组；两列规则不可裸粘 [Rule]",
    "#   https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.surge.list",
    "# 规则只含匹配类型与域名，不含策略组",
    "# 由 npm run generate:rules 生成，勿手改",
    "",
  ];
  let current = "";
  for (const entry of entries.values()) {
    if (entry.group !== current) {
      current = entry.group;
      lines.push("", `# ── ${current} ──`);
    }
    lines.push(surgeLine(entry));
  }
  return lines.join("\n") + "\n";
}

function buildClash(entries) {
  const lines = [
    "# fw-modules 站点域名 · Clash / Mihomo rule-provider（classical）",
    "# 用法：",
    "#   rule-providers:",
    "#     fw-modules:",
    "#       type: http",
    "#       behavior: classical",
    "#       url: https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.clash.yaml",
    "#       path: ./rules/fw-modules.yaml",
    "#       interval: 86400",
    "#   rules:",
    "#     - RULE-SET,fw-modules,<策略组>",
    "# 由 npm run generate:rules 生成，勿手改",
    "payload:",
  ];
  let current = "";
  for (const entry of entries.values()) {
    if (entry.group !== current) {
      current = entry.group;
      lines.push("", `  # ── ${current} ──`);
    }
    lines.push(`  - ${surgeLine(entry)}`);
  }
  return lines.join("\n") + "\n";
}

function generatedFiles(entries = collect()) {
  return {
    "fw-modules.qx.list": buildQx(entries),
    "fw-modules.surge.list": buildSurge(entries),
    "fw-modules.clash.yaml": buildClash(entries),
  };
}

function main() {
  const entries = collect();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, content] of Object.entries(generatedFiles(entries))) {
    fs.writeFileSync(path.join(OUT_DIR, name), content);
    console.log(`✓ rules/${name}  ${content.split("\n").length - 1} 行`);
  }
  console.log(`  域名 ${entries.size} 个，分 ${GROUPS.length} 组，不含策略组`);
}

module.exports = { collect, buildQx, buildSurge, buildClash, generatedFiles };

if (require.main === module) main();
