# 123AV · Rex 0.1.1

本次更新修复指定集详情回到第一集的问题。默认不下载媒体清单补时长；开启“播放前补充时长”后，才以每次 3 秒超时探测。仅对单集条目复用详情时长，多集不把整片总时长当成所选集时长。详情与线路短时复用分集信息，临时取流地址仍按需获取。

独立 Rex 模块，直连 `123av.com` 的公开 HTML 页面，不需要登录、Cookie 或账号池。

## 功能

- 首页推荐（精选 + 新发布 + 最近添加，去重）
- 新发布、热门（分页）
- 热播榜：今日 / 本周 / 本月
- 分类：有码 / 无码 / 无码流出 / FC2 / 全部，可按年份、女演员（单人 / 多人）、排序筛选并翻页
- 关键词 / 番号搜索（分页）
- 详情：标题、封面、简介、信息行（代码 / 类型 / 日期 / 时长 / 演员 / 制作商 / 类别 / 标签）、相关视频
- 播放：每条线路来自详情页的嵌入页 `/e/<hash>`，请求 `/stream?id=<hash>` 拿 HLS 地址；多线路（FC2 等）按集列出
- 语言可选简体中文 / English / 日本語；站点域名可改
- 聚合播放严格校验 `av123:` 前缀，不劫持 TMDB 或其他模块的 ID

## 原理

- 列表页 `/<lang>/new|hot|all|censored|uncensored|uncensored-leaked|makers/fc2|search`，每页 12 条；卡片是 `.card`，链接 `a.card__cover[href]`，标题形如 `CODE — 标题`（页面里是中文全角破折号）。
- 筛选参数就是页面表单字段：`year`、`actress=single|multi`、`sort=release_date|recent|hot|today|week|month|views|follows|longest`，页码 `page`。
- 详情页 `/<lang>/v/<slug>`：`h1.watch__title`、`.watch__info-row`（dt/dd，按语言不同标签为「代码 / Code / コード」等）、`.watch__desc-text`、`.watch-side .vside` 相关视频。
- 播放列表在 `.watch__main` 的 `x-data="player(JSON.parse('...'))"` 里，每项是 `{ number, name, url }`，url 是嵌入页 `https://sadie-shop.site/e/<hash>?poster=...`。
- 嵌入页的脚本请求 `GET /stream?id=<hash>`，返回 `{ status: "ok", media: { stream, vtt } }`；`stream` 是 HLS 主清单。
- HLS 主清单指向 `qc/v.m3u8` 子清单，累加 `#EXTINF` 得时长，写入线路 description。
- CDN 校验 Referer：只接受嵌入页源（如 `https://sadie-shop.site/`），带 `123av.com` 或不带都 403。所以 `customHeaders` 里 Referer 取嵌入页的 origin，不是 123AV 主站。
- 封面 `icdn.123av.me` 公开，无 Referer 要求。

## 实测（2026-12-30，真实站点）

- 首页 32~33 条（精选 20 + 新发布/最近添加卡片去重后 12~13）
- 新发布 / 热门 / 今日 / 本周 / 本月 / 有码 / 无码 / 无码流出 / FC2 / 全部 各 12 条，第 2 页与第 1 页不同
- 分类筛选 `year=2025&actress=single&sort=views&page=2` 12 条
- 搜索 `MIDA` 12 条，空关键词 0 请求，无结果返回 `[]`
- 详情 `mida-880`：标题、封面、简介、7 行信息、6 个分类、12 条相关
- 多线路 `fc2-ppv-5029921` 2 集、`fc2-ppv-5023753` 6 集，各集 `/stream` 返回不同 CDN
- 播放：`/stream?id=1RWNVL` 200，主清单 200，子清单 2357 片累计 7070 秒；分片带嵌入页 Referer 200，带 `123av.com` Referer 403
- 无效 slug 详情 404 报「影片不存在或已下架」；无效嵌入 id `/stream` 404 报「播放线路已失效」

## 限制

- 站点改版会失效；解析依赖 `.card`、`.watch__main`、`x-data="player(JSON.parse('...'))"` 等结构。
- 仅做视频条目；女演员 / 制作商 / 系列 / 标签的列表页没有单独入口，只能作为详情信息与相关视频。
- 单部影片的分集（FC2 多段）在详情里按「第 N 集」列出，播放按集取流；第一集之外的集只在点播时解析，详情里不带 videoUrl。
- 嵌入页域名（当前 `sadie-shop.site`）与 CDN 域名由站点轮换；换域名时需改模块常量并重新生成规则。

## 测试

```sh
node rex/av123/av123-rex.test.js
```

离线 mock `Widget.http`，用 jsdom + jQuery 模拟 `Widget.html`，不访问真实站点。
