# 涩里番 · Rex 0.1.0

独立 Rex 模块，不进入 Forward `.fwd` 分组，不依赖 QX 桥。

## 安装

把本目录的 `serifan-rex.js` 上传到可访问的 HTTPS 地址，在 Rex / Forward 的「添加模块」里粘贴 Raw URL。不要用 `.fwd` 订阅。

模块 ID：`hyj1817.serifan.rex`。重复安装时更新同一个模块。

已加入 `fw-av.fwd` 的 AV 分组，与四合一第三方 Rex 模块并列；也可以单独装。

## 功能

- 热门、最新、分类（视频 / 抖音 / 动漫 / 短剧）
- 关键词搜索
- 详情与三线路播放（线路一 / 线路二 / 海外线路）
- 封面在模块内解密，默认前 3 条，可调前 6 / 全部 / 关闭
- 游客会话独立，不读取、不上传账号凭据

## 原理

Rex 用 `Widget.http.post` 带 JSON body 和自定义头直连站点 API：

1. `POST /api/app/login/guest` 取游客 token，响应体 AES 解密。
2. 每个请求按站点规则生成 `x-api-key`：`HMAC-SHA1(token & path & UA & timestamp & nonce, http_request_key)`。
3. 列表和详情响应解密后映射成 Rex 条目。
4. 播放地址为 `/api/app/media/h5/m3u8/{videoUrl}?token=...&timestamp=...&sign=...&nonce=...&line=N`，交给 Rex 播放器。

两个密钥是站点网页端公开的客户端常量，已内置；站点更新后解密失败会明确报错。

## 实测（2026-12-20）

- 最新 24 条，翻页第 2 页不同
- 搜索「测试」24 条
- 分类 1 / 2 / 3 / 8 各 24 条，详情均可打开
- 播放线路 3 条；取第一条实际返回 `#EXTM3U`，206 个分片、13.7 分钟
- 封面：前三张解密后得到 GIF/WebP，data URI 生成通过；超过 1.2MB 的图按限制跳过
- 付费视频 `playable=false, code=6209` 的条目，m3u8 仍返回 337 个分片、22.5 分钟，与 `playTime=1349` 秒一致

## 限制

- 封面由站点加密（前 100 字节 XOR），模块内解密成 data URI；默认只解前 3 条，超过 1.2MB 的图会跳过，可在模块设置里调前 6 / 全部 / 关闭。
- 只覆盖视频类内容；漫画、帖子、照片、小说、黄油详情未纳入 0.1.0。
- 搜索目前只搜视频类（`mediaType=1`）。
- 小说换游客额度、DOM 级广告隐藏不适用。
- 站点密钥、字段或域名更新后需同步模块。
- 站点需要代理时，Rex 请求走系统 VPN，不经过 QX 重写。

## 测试

```sh
node serifan-rex.test.js
```

离线 mock `Widget.http`，不访问真实站点，不含真实内容。
