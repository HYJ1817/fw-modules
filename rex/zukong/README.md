# 足控社 · Rex 0.2.1

独立 Rex 模块，直连站点 `appapi`，不进入 Forward `.fwd` 的分组组件逻辑之外的目录，不依赖 QX 桥。

## 功能

- 热门、最新、7 日好评、试看、分类
- 关键词搜索
- 详情与播放线路
- 游客账号自动初始化并登录（有效 `token` 持久化至 `Widget.storage`，失败不缓存空 `token`，过期自动重登）
- 备用 API 域名自动故障切换（`apiv2.bananami.xyz` → `svc.grapefruitmac.xyz` → `core.orangeni.xyz`）
- 简介先解码 HTML 实体再剥标签，过滤服务端占位假时长 `01:30:30`
- 分类补全真实分页的 `国产 / 韩国 / 亚洲 / 动漫 / 欧美 / 日本`（`cid:1..6`），`74` 切到真实分页的 `/getNewlyReleasedVideos`；新增 `playerType` 全局参数
- 聚合播放严格校验 `zk:` 前缀，不劫持 TMDB 或其他模块 ID
- 封面为普通 HTTP 图片，直接显示

## 原理

1. `POST /appapi/appInit/appkey/{appkey}` 初始化游客账号，返回 `user_id` 和 `username`。
2. `POST /appapi/login/appkey/{appkey}` 用站点公开的初始密码登录，拿 `token`。
3. 列表、搜索、详情均为表单 POST；播放地址为 `GET /appapi/getVideoStream/appkey/{appkey}/stream/index.m3u8?video_id=...&uid=...&token=...`。
4. 播放流需要 `User-Agent` 和 `Referer: https://ios.zks03.cc/`，模块在 `customHeaders` 里带上。

## 实测（2026-12-22，0.2.0 官方 Rex 仿真器）

- 分类 `74` 第 1/2 页各 20 条，重叠数为 0（此前固定重复 36 条）；`cid:1`（国产）第 1/2 页各 6 条无重叠
- 试看第 2 页复用缓存的 `cid`（946ms，1 次请求；此前 1827ms，2 次请求）
- 搜索「丝袜」20 条：简介无 `&lt;p&gt;` 泄漏，占位假时长 `01:30:30` 已过滤
- 试看详情 1160ms、线路 1232ms（复用 `Widget.storage` token，均仅 1 次请求；此前各 3 次请求 3009–3416ms）
- 传入 TMDB `id: "550"` 返回 `[]` 且 0 次网络请求

## 限制

- 金币/VIP 视频需要先在官网解锁，Rex 模块不处理支付或解锁。
- 初始密码是站点前端公开的默认密码；站点改动登录方式或密码后需要同步更新。
- API 域名会轮换，当前使用 `apiv2.bananami.xyz`；备用 `svc.grapefruitmac.xyz`、`core.orangeni.xyz`。
- 只做视频内容；图片、直播、论坛等未纳入。
- 站点需要代理时，Rex 请求走系统 VPN。

## 测试

```sh
node zukong-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点，不含真实内容。
