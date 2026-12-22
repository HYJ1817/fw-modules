# 欢爱视频 · Rex 0.1.0

独立 Rex 模块，直连 `uiy9yoppnr.hokszt.com` 公开接口。

## 功能

- 最新（首页每日更新 10 条）
- 推荐合集（14 个合集，共 92 条）
- 分类（按类型过滤首页数据）
- 搜索（在首页 92 条里本地过滤）
- 详情与播放

## 原理

- 接口响应是「字符 -8 位移 + base64」编码，模块里用 `haDecode` 解码。
- 首页：`/api/cache/film-b/index`，返回 `dailyUpdateVods` 和 `showcases[].vods`。
- 播放地址由 `vodPic` 里的 32 位 md5 推导：`s3Url + /vod/<md5>/index.m3u8`；短剧 typeId 18/19 用 `/1/index.m3u8`。
- CDN m3u8 公开，不需要登录、Token 或账号池。

## 实测（2026-12-22）

- 最新 10 条、推荐合集 92 条、分类「国产传媒」35 条
- 搜索「丝袜」1 条（首页范围内）
- 详情返回播放地址，m3u8 返回 `#EXTM3U`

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
