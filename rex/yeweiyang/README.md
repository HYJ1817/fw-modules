# 夜未央 · Rex 0.2.1

本次更新校验详情 ID 一致性，拒绝把其他条目的详情缓存到当前 ID 下；HTTP 200 中的业务错误和无效列表结构不再当作正常空结果。

独立 Rex 模块，直连 `miniapp2.52ywy.com` 公开接口。

## 功能

- 最新、热门（本周 / 本月）、系列
- 关键词搜索
- 详情与播放（`playerType` 可选，播放器仅带 `User-Agent` 与 `Referer`，不再带接口头；5 分钟 bounded 详情缓存消除详情→线路重复请求）
- 列表聚合子页轻量重试 1 次，全部失败时明确抛错（透出 HTTP 状态码），不再静默返回空数组
- 详情主接口失败时自动回退至 `videoDetail/getVideo`
- 去掉误导性的前端伪 `VIP` 副标题标记，播放量格式化为 `万`
- 聚合播放严格校验 `ywy:` 前缀，不劫持 TMDB 或其他模块 ID
- 封面与详情图集

## 原理

- 列表接口直接返回 `caption`、`medias`、`r2`。
- 封面：`https://miniapp2.52ywy.com/miniapp/<fileid>.tb.jpg`。
- 详情：`ywyminiappbot/getVideoById?id=`，返回完整 `r2` 路径。
- 播放：`https://s1.52ywy.com` + `r2`，m3u8 和分片都是公开的，不需要登录、Cookie 或账号池。
- `vip` 只是前端标记，服务端不校验播放；脚本和模块都不需要伪造会员。

## 实测（2026-12-22，0.2.0 官方 Rex 仿真器）

- 最新 30 条（874ms，30/30 封面与时长，无伪 `VIP` 标记）
- 详情 795ms，`customHeaders` 仅含 `User-Agent`、`Referer`
- 线路命中详情缓存（52ms，0 次请求；此前 789ms），带时长 `06:39`
- 传入 TMDB `id: "550"` 返回 `[]` 且 0 次网络请求

## 限制

- 只做视频类列表；`av`、`movies`、`tv` 是图集/剧集元数据，详情结构不同，未纳入 0.1.0。
- 站点接口或字段更新后模块可能失效。
- 站点在部分网络需要代理。

## 测试

```sh
node yeweiyang-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点。
