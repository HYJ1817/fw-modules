# 欢爱视频 · Rex 0.2.1

本次更新让详情映射跟随首页的 5 分钟快照一起更新，刷新后移除已下架条目，避免旧播放信息绕过缓存过期检查。

独立 Rex 模块，直连 `uiy9yoppnr.hokszt.com` 公开接口。

## 功能

- 最新（首页每日更新 10 条）
- 推荐合集（14 个合集，共 92 条）
- 分类（按类型过滤首页数据）
- 搜索（在首页 92 条内不区分大小写匹配标题、简介/番号与副标题）
- 详情与播放（`playerType` 可选，播放器仅带最小 `User-Agent` 头，不带接口头）
- 并发拉取公共配置与首页并持久化至 `Widget.storage`（配置 TTL 6h、首页 TTL 5m）
- 正确解析 `HH:MM:SS` / `MM:SS` 视频时长
- 聚合播放严格校验 `ha:` 前缀，不劫持 TMDB 或其他模块 ID

## 原理

- 接口响应是「字符 -8 位移 + base64」编码，模块里用 `haDecode` 解码。
- 首页：`/api/cache/film-b/index`，返回 `dailyUpdateVods` 和 `showcases[].vods`。
- 播放地址由 `vodPic` 里的 32 位 md5 推导：`s3Url + /vod/<md5>/index.m3u8`；短剧 typeId 18/19 用 `/1/index.m3u8`。
- CDN m3u8 公开，不需要登录、Token 或账号池。

## 实测（2026-12-22，0.2.0 官方 Rex 仿真器）

- 最新 10 条（并发请求 1007ms，此前串行 2102ms），10/10 带 `duration`
- 推荐合集 92 条命中 `Widget.storage` 缓存（58ms，0 次请求），92/92 带 `duration`
- 小写搜索「cawd」命中 `CAWD-627`（54ms，0 次请求；此前仅搜标题且区分大小写返回 0 条）
- 详情与线路命中缓存（54–55ms，0 次请求），线路带 `2:02:00` 时长且 `customHeaders` 仅含 `User-Agent`
- 传入 TMDB `id: "550"` 返回 `[]` 且 0 次网络请求

## 限制

- 封面是 `/vod/<md5>/c.dat` 加密图，0.1.0 不显示封面。
- 搜索只在首页 92 条里过滤，不是全站搜索。
- 短剧/图集未完整适配，只按 typeId 18/19 处理首集。
- 站点域名和接口字段会变，失效时需要更新。

## 测试

```sh
node huanai-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点。
