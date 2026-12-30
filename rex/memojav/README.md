# MemoJav · Rex 0.1.1

本次更新默认直接返回播放线路，不再等待媒体清单统计时长；可在“播放前补充时长”中开启 3 秒超时探测。修复 Rex 抛出 HTTP 404 时无法正常结束分页的问题，页面结构变化会明确报错。

独立 Rex 模块，直连 `memojav.org` 的公开 HTML 页面，不需要登录。

## 功能

- 首页热门（站点首页 25 张卡片，收前 15 条；首页没有分页）
- 最新视频（`/video/`，每页 10 条）
- 最佳视频（`/best/`，每页 10 条）
- 分类（站点 261 个分类里挑了 40 个常用分类，可按页翻）
- 番号搜索（站点没有站内搜索，只有 `/video/<番号>` 精确页；中文关键词会直接报错）
- 详情与播放（正片 HLS/MP4 单线路，`playerType` 可选）
- 封面：默认经 `i0.wp.com` 裁右半并缩到卡片宽（360），详情 600；可切「原图直连」
- 聚合播放严格校验 `mj:` 前缀，不劫持 TMDB 或其他模块的 ID

## 原理

- 列表：`#relative-video a.video-item`，标题在 `img.video-poster` 的 `alt`（格式 `<番号> POSTER <标题>`），副标题在 `.video-metadata`；分页 `<栏目>/page-<N>`，返回 404 视为没有下一页。
- 详情：`h1#title`（`<番号> | <标题>`）、`meta[property="og:image"]`、`p#title-description`、`.details-block`（Release Date / Resolution）、`table.details`（Label / Series / Director / Categories / Studio / Actress）。
- 播放：`/embed/<番号>` 是 JW Player + MSE，页面里没有直链；播放器实际请求
  `GET /hls/get_video_info.php?id=<番号>&sig=<10 位>&sts=<数字>`，响应是 `for (;;);` 前缀 + JSON。
- 签名照站点 `/static/main.js` 的 `video_sig()`：`sig = btoa(毫秒时间戳)` 末 12 位起取 10 位，
  `sts = 1 + Σ sig[i].charCodeAt(0) * i * 1743`。一小时内有效，所以每次请求都重算，失败重试也重算。
- 片源只接受 `https://*.memojav.*/stream/<番号>/`；`type` 为 `encoding` / `deleted` 时原样报错。
- 播放列表是 VOD fMP4（`#EXT-X-MAP: init.mp4` + `masterN.m4s`），累加 `#EXTINF` 得到整片时长，显示在播放器线路描述里（失败不影响播放）。
- 封面：DMM 的 `pl.jpg` 是 800x541 横版，左半剧照拼贴、右半才是竖版封面，卡片是竖框，所以经 Photon 裁 `x=400..800`。列表取 360 宽，详情 600。

## 实测（2026-12-24，真实站点）

- 首页 15 条、最新第 1/2 页各 10 条、最佳第 3 页 10 条，封面均为代理裁剪地址
- 分类 `big-tits`、`threesome--foursome` 各 10 条；`/categories/` 下另有分类会 404（站点自己就没内容），模块按空结果处理
- 番号搜索 `pred-907`（小写+空格）命中 1 条；中文关键词按设计报错
- 详情 `PRED-907`：标题去番号前缀，副标题 `PRED-907 · PREMIUM · Satsuki Nanao`，简介含女优/导演/分类/上架日期/画质
- 播放 `PRED-907`：签名接口 200，`video10.memojav.net/stream/PRED-907/master.m3u8` 直连 200，累加时长 7242 秒（`2:00:42`，与站点播放器一致）
- 同一部片第二次取线路命中内存缓存，不再打签名接口

## 限制

- 站点没有站内搜索，也没有中文标题；原脚本的 JavBus 日文标题与 Google 翻译没有搬过来（都要额外外部请求，默认英文原文最稳）。
- 只有一条正片线路；源站没给片源时如实报错，不拿试看或别的片顶替。
- 分类是静态枚举，站点新增分类不会自动出现；需要时改 `WidgetMetadata.modules` 里的 `category` 枚举。
- 模拟器/离线测试只覆盖解析与错误分支，真实网络与播放器行为以实测为准。

## 测试

```sh
node rex/memojav/memojav-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点。
