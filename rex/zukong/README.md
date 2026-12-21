# 足控社 · Rex 0.1.0

独立 Rex 模块，直连站点 `appapi`，不进入 Forward `.fwd` 的分组组件逻辑之外的目录，不依赖 QX 桥。

## 功能

- 热门、最新、7 日好评、试看、分类
- 关键词搜索
- 详情与播放线路
- 游客账号自动初始化并登录，不读取、不上传你的账号凭据
- 封面为普通 HTTP 图片，直接显示

## 原理

1. `POST /appapi/appInit/appkey/{appkey}` 初始化游客账号，返回 `user_id` 和 `username`。
2. `POST /appapi/login/appkey/{appkey}` 用站点公开的初始密码登录，拿 `token`。
3. 列表、搜索、详情均为表单 POST；播放地址为 `GET /appapi/getVideoStream/appkey/{appkey}/stream/index.m3u8?video_id=...&uid=...&token=...`。
4. 播放流需要 `User-Agent` 和 `Referer: https://ios.zks03.cc/`，模块在 `customHeaders` 里带上。

## 实测（2026-12-21）

- 热门 20 条、最新 20 条、7 日好评 20 条
- 试看分类 6 条，详情正常，播放返回 `#EXTM3U`
- 搜索「丝袜」20 条
- 付费/金币视频会返回 `请先解锁该视频`，模块会提示需在官网解锁，不尝试绕过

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
