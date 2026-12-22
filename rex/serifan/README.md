# 涩里番 · Rex 0.2.1

独立 Rex 模块，不进入 Forward `.fwd` 分组，不依赖 QX 桥。

## 0.2.1 修复

- 短剧详情的顶层播放地址严格跟随 API `currentChapter`；指定 `chapterId` 时只允许该集，不再被另一集的可播地址替代。
- 短剧资源加载对未知 `chapterId` 明确失败；同 ID 的完整 `currentChapter` 与列表摘要安全合并，避免丢失播放或访问状态字段。
- `payType` 缺失或含义不明时默认拒绝，只有明确的数值 / 字符串 `0` 视为免费；已明确返回解锁、购买或可观看状态的剧集保持可播。

## 安装

把本目录的 `serifan-rex.js` 上传到可访问的 HTTPS 地址，在 Rex / Forward 的「添加模块」里粘贴 Raw URL。不要用 `.fwd` 订阅。

模块 ID：`hyj1817.serifan.rex`。重复安装时更新同一个模块。

已加入 `fw-av.fwd` 的 AV 分组，与四合一第三方 Rex 模块并列；也可以单独装。

## 功能

- 热门、最新、分类（视频 / 抖音 / 动漫 / 短剧分集）
- 关键词搜索（支持选择视频 / 抖音 / 动漫 / 短剧）
- 详情、合集推荐（`relatedItems`）与三线路播放（线路一 / 线路二 / 海外线路）
- 播放器偏好（自动 / 系统播放器 / 软件解码）与线路时长说明
- 封面改用 `Widget.http.request`（`decodable: false` + `base64Data: true`）并先发 `Range: bytes=0-0` 探测体积，跳过超 300KB 大图，详情页遵循 `coverMode`
- 游客会话（含稳定 `devID`）持久化至 `Widget.storage`，不读取、不上传账号凭据
- 聚合播放严格校验 `slf:` 前缀，不劫持 TMDB 或其他模块 ID

## 原理

Rex 用 `Widget.http.post` 带 JSON body 和自定义头直连站点 API：

1. `POST /api/app/login/guest` 取游客 token，响应体 AES 解密。
2. 每个请求按站点规则生成 `x-api-key`：`HMAC-SHA1(token & path & UA & timestamp & nonce, http_request_key)`。
3. 列表和详情响应解密后映射成 Rex 条目。
4. 播放地址为 `/api/app/media/h5/m3u8/{videoUrl}?token=...&timestamp=...&sign=...&nonce=...&line=N`，交给 Rex 播放器。

两个密钥是站点网页端公开的客户端常量，已内置；站点更新后解密失败会明确报错。

## 实测记录（2026-12-22；历史性能数据对应 0.2.0，0.2.1 修复另有离线回归）

- 最新 24 条，`first6` 经 1B `Range` 探测跳过 4 张超 300KB 大图，仅下载 2 张有效封面并成功解密（`withPoster: 2`，无重复重试；之前 0/6 且下载约 9.8MB）
- 新建 JS 上下文打开详情仅发 1 次 `/api/app/media/play`（复用 `Widget.storage` 游客 token），耗时 482ms（此前约 2048ms），`poster=true`
- 播放线路 3 条，带时长 `33:14` 与 `playerType`
- 短剧分类 24 条使用独立 `slf:playlet:<id>` 前缀，详情调 `/api/app/playlet/play`：样本剧集 6 集，第 1 集可播，第 2 集按站点状态标为「需解锁」
- 传入 TMDB `id: "550"` 返回 `[]` 且 0 次网络请求
- 补充显式 `User-Agent` 后，在官方 `executeProxy` 代理模式（不自动补 UA）下同样正常返回 24 条与 2 张封面

## 限制

- 封面由站点加密（前 100 字节 XOR），模块内解密成 data URI；默认只解前 6 条，超过 300KB 的图在探测阶段直接跳过，可在模块设置里调前 3 / 全部 / 关闭。
- 只覆盖视频与短剧；漫画、帖子、照片、小说、黄油详情未纳入 0.2.1。
- 短剧付费集需在站点解锁，模块按接口状态标注，不绕过付费限制。
- 小说换游客额度、DOM 级广告隐藏不适用。
- 站点密钥、字段或域名更新后需同步模块。
- 站点需要代理时，Rex 请求走系统 VPN，不经过 QX 重写。

## 测试

```sh
node serifan-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点，不含真实内容。
