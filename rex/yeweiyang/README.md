# 夜未央 · Rex 0.1.2

独立 Rex 模块，直连 `miniapp2.52ywy.com` 公开接口。

## 功能

- 最新、热门（本周 / 本月）、系列
- 关键词搜索
- 详情与播放
- 封面与详情图集

## 原理

- 列表接口直接返回 `caption`、`medias`、`r2`。
- 封面：`https://miniapp2.52ywy.com/miniapp/<fileid>.tb.jpg`。
- 详情：`ywyminiappbot/getVideoById?id=`，返回完整 `r2` 路径。
- 播放：`https://s1.52ywy.com` + `r2`，m3u8 和分片都是公开的，不需要登录、Cookie 或账号池。
- `vip` 只是前端标记，服务端不校验播放；脚本和模块都不需要伪造会员。

## 实测（2026-12-22）

- 最新 5、热门 5、系列 5、搜索 5
- 详情返回 `videoUrl` 和 6 张图集
- m3u8 返回 `#EXTM3U`，分片可直接访问

## 限制

- 只做视频类列表；`av`、`movies`、`tv` 是图集/剧集元数据，详情结构不同，未纳入 0.1.0。
- 站点接口或字段更新后模块可能失效。
- 站点在部分网络需要代理。

## 测试

```sh
node yeweiyang-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点。
