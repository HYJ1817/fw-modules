# NewAV · Rex 0.1.0

独立 Rex 模块，直连 `newav.co` 的公开 JSON 接口。免费视频用游客 token 直接播放；会员视频用游客账号的体验 VIP 取流，做法参考《NewAV 小助手》1.4.0，但不改写浏览器 `fetch`，全部在 Rex 内完成。

## 功能

- 首页：今日热榜（30 条）与最热（24 条）合并去重
- 最新、最热（分页，每页 24）
- 热榜：7 日热榜（每天 12 条，最多 60 条）/ 今日热榜（30 条）
- 分类：17 个分类（巨乳、素人、中出、无码、会员专享等），可按最新 / 最热排序并翻页
- 标签：23 个常用标签，列出该标签下前 48 条
- 搜索：关键词 / 番号，按相关度 / 最新 / 最热排序，分页
- 详情：标题、封面、日期、时长、评分、简介、演员 / 片商 / 分类 / 标签 / 播放数、相关 8 条
- 播放：`/api/v1/videos/<slug>/play-token` 取完整 HLS 地址（站内代理，代理本身公开）；单集 / 多线路按集列出
- 会员视频：游客 token 只给预览地址，自动用游客账号领取站点的一次性体验 VIP（24 小时）后取流；可在设置里关闭
- 聚合播放严格校验 `nav:` 前缀，不劫持 TMDB 或其他模块的 ID

## 接口原理

- 列表 `GET /api/v1/videos?page=&pageSize=&sort=latest|hot&categoryCode=`
- 热榜 `GET /api/v1/hot-picks?days=1|7&limit=`，返回 `days[].items[]`
- 分类 `GET /api/v1/categories`（17 个，`code` 就是列表的 `categoryCode`）
- 标签列表 `GET /api/v1/tags`（300 个），按名取条目 `GET /api/v1/tags/by-name/<名>`，返回 `{ id, name, count, videos[] }`，一次最多 200 条且不支持分页
- 搜索 `GET /api/v1/search?q=&page=&pageSize=&sort=relevance|new|hot`（`sort` 只认这三个，`latest` 会 400）
- 详情 `GET /api/v1/videos/<slug>`、相关 `GET /api/v1/videos/<slug>/related?limit=8`
- 条目字段：`slug`、`title`、`cover`（站内图片代理，可加 `w`、`q` 缩放）、`durationSec`、`rating`、`views`、`categories[]`（含 `code` 与 `name`）、`tags[]`、`actors[]`、`publishers[]`、`isVipOnly`、`publishedAt`
- 播放令牌 `GET /api/v1/videos/<slug>/play-token`，需 `Authorization: Bearer <token>`：
  - 无 token：`needRegister: true`（免费视频也一样）
  - 游客 token：免费视频返回完整 `url` 与 `lines`；会员视频返回 `isPreview: true, needPaywall: true` 的预览地址
  - 体验 VIP 的游客 token：会员视频也返回完整 `url`
- 游客会话 `POST /api/v1/auth/guest`，体 `{ aid, platform: "web", sourceKnown: true }`，返回 7 天 JWT；`aid` 是随机匿名设备号
- 体验 VIP `POST /api/v1/vip/trial`，需 Bearer；每账号一次（第二次 400「体验 VIP 仅限领取一次」），有效期 24 小时；`GET /api/v1/vip/status` 可查 `isVip` 与 `expireAt`
- 完整播放地址形如 `/api/v1/laosiji/hls?u=<源 m3u8>`，是站内 HLS 代理，不带 token 也返回 200；清单内的分片地址带签名，直连源 CDN 会 403，所以统一走代理
- 分片与密钥在 `olivia.btkqgz.com`（线路 1），`/api/v1/laosiji/lines` 另有两条 CloudFront 备用；均无 Referer / UA 要求

## 缓存与容错

- 详情原始 JSON 存 `Widget.storage` 的 `hyj1817.newav.details.v1`，TTL 5 分钟、最多 24 条；详情与线路调用共享，避免重复请求详情与相关
- 取流结果在内存缓存 90 秒（最多 12 条）；免费视频不需要 VIP，只有会员视频才会去领体验 VIP
- 游客与体验 VIP 状态存 `hyj1817.newav.auth.v1`（含 aid、token、vipExp）；token 被服务端 401 时换新游客账号重试一次；缓存的体验 VIP 失效时也会换新账号重领一次
- 体验 VIP 失败时按站点原文提示（如「体验 VIP 仅限领取一次」），不返回预览地址顶替
- 默认不请求媒体清单补时长：单集用详情 `durationSec`；多集或无时长时，只有把「播放前补充时长」设为开启才以 3 秒超时探测
- 设置项（`coverWidth` 360/480/720/0、`vipTrial`、`playerType`）由列表入口保存，详情与线路从存储读取

## 实测（2026-12-30，真实站点）

- 首页 46 条（今日热榜 30 + 最热去重后 16）
- 最新 / 最热 各 24 条，第 2 页不同；分类 `cat-7` 最热 24 条、`cat-5` 最新第 2 页 24 条
- 今日热榜 30 条、7 日热榜 60 条；标签「中文字幕」48 条
- 搜索 `FNS-286` 1 条，`sort=new` 1 条，空关键词 0 请求，无结果 `[]`
- 详情免费视频 `c-laosiji-4ce25a075b8fa51a`：标题、日期、时长 1:31:47、评分、分类 / 标签、相关 8 条
- 详情会员视频 `c-laosiji-480e7a0fa29c2e02`（`isVipOnly` + `cat-10`）：自动领体验 VIP 后拿到完整地址；线路与详情共享缓存
- 播放：完整地址经站内代理 200，清单 `#EXTM3U`、1264 片；分片与 `enc.key` 无需 Referer / UA
- 关闭体验 VIP 时会员视频不出播放地址，详情里带「播放提示」
- 未测试：多线路 / 多集视频（当前样本中所有视频 `episodeCount` 均为 1，`lines` 只有「正片」一路）

## 限制

- 站点改版会失效；接口路径、字段名与 `needPaywall` / `isPreview` 语义依赖当前版本
- 体验 VIP 每账号一次，依赖站点活动；活动下线后会员视频只能提示，不会拿预览地址顶替
- 标签接口不支持分页，只列前 48 条
- 会员专享分类 `cat-10` 与 `isVipOnly` 的视频需要体验 VIP；单账号 24 小时，过期后换新游客账号
- 站点域名、CDN 域名由站点轮换时需改模块常量并重新生成规则

## 测试

```sh
node rex/newav/newav-rex.test.js
```

离线 mock `Widget.http.request` / `get` / `post` 与站点接口，覆盖列表、分类、标签、搜索、详情、会员与免费取流、`needPaywall` 与 `401` 重试、`multiSource` 关闭、探测时长开关。
