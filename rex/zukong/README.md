# 足控社 · Rex 0.3.1

本次更新补充 HTTP 200 但正文无效时的备用域名切换。auto 模式对缺失或离线的可选桥接使用 5 秒请求超时和 1 分钟失败冷却；显式号池模式与“QX 桥接状态”会立即重试。模块 0.3.1 继续兼容 QX 桥接协议 0.3.0，无需重建本地号池脚本。

独立 Rex 模块。游客线路直连站点 `appapi`；需要号池时可选 QX 本地桥接，池数据只保存在 Quantumult X 本地，不进模块、不进公开订阅。

## 功能

- 热门、最新、7 日好评、试看、分类
- 关键词搜索
- 详情与播放线路
- 游客账号自动初始化并登录（有效 `token` 持久化至 `Widget.storage`，失败不缓存空 `token`，过期自动重登）
- 备用 API 域名自动故障切换（`apiv2.bananami.xyz` → `svc.grapefruitmac.xyz` → `core.orangeni.xyz`）
- 简介先解码 HTML 实体再剥标签，过滤服务端占位假时长 `01:30:30`
- 分类补全真实分页的 `国产 / 韩国 / 亚洲 / 动漫 / 欧美 / 日本`（`cid:1..6`），`74` 切到真实分页的 `/getNewlyReleasedVideos`
- 新增 `accountMode`：`auto`（默认，桥可用走号池，不可用回落游客）、`pool`（只走号池，失败直接报错）、`guest`（只走游客）
- 新增「QX 桥接状态」入口，装好桥后点一下就能看到版本与可用 UID 数
- 聚合播放严格校验 `zk:` 前缀，不劫持 TMDB 或其他模块 ID

## 原理

1. `POST /appapi/appInit/appkey/{appkey}` 初始化游客账号，返回 `user_id` 和 `username`。
2. `POST /appapi/login/appkey/{appkey}` 用站点公开的初始密码登录，拿 `token`。
3. 列表、搜索、详情均为表单 POST；播放地址为 `GET /appapi/getVideoStream/appkey/{appkey}/stream/index.m3u8?video_id=...&uid=...&token=...`。
4. 播放流需要 `User-Agent` 和 `Referer: https://ios.zks03.cc/`，模块在 `customHeaders` 里带上。
5. 号池模式下，模块向 `https://txscript.pages.dev/zukong-rex/v1/{health,detail,play}` 取详情与线路；这个地址由 QX 重写在本机应答（`script-echo-response`），桥接脚本遍历本地号池，挑一个已购买该片的 UID 返回播放地址。锁定状态以站点返回的 `price / alreadyBuy / gold` 为准，模块不伪造授权。

## QX 桥接安装（可选）

桥接脚本包含号池，只在本机生成与保存：

1. 用 `qx/build.py` 把号池注入模板，输出到仓库外：
   `python3 qx/build.py --pool /path/to/pool.json --out /path/to/zukong-rex-bridge.js`
2. 把生成的 `zukong-rex-bridge.js` 放进 QX 的 `Scripts` 目录。
3. 把 `qx/zukong-rex.conf` 里的 `[rewrite_local]` 与 `[mitm]` 合并进现有配置（`txscript.pages.dev` 已在 MITM 里的不用重复加）。
4. 打开 `https://txscript.pages.dev/zukong-rex/v1/health`，应返回 `{"ok":true,"data":{"bridge":"zukong-rex-qx","version":"0.3.0","activeCandidates":367}}`。
5. 模块里把「播放账号」设成 `auto` 或 `pool`。

## 结果记录

2026-12-22（0.2.1）：

- 分类 `74` 第 1/2 页各 20 条，重叠数为 0（此前固定重复 36 条）；`cid:1`（国产）第 1/2 页各 6 条无重叠
- 试看第 2 页复用缓存的 `cid`（946ms，1 次请求；此前 1827ms，2 次请求）
- 搜索「丝袜」20 条：简介无 `&lt;p&gt;` 泄漏，占位假时长 `01:30:30` 已过滤
- 试看详情 1160ms、线路 1232ms（复用 `Widget.storage` token，均仅 1 次请求）
- 传入 TMDB `id: "550"` 返回 `[]` 且 0 次网络请求

2026-12-24（0.3.0）：

- 游客链路复测：热门 20 条、试看 6 条、详情正常；付费片按站点返回报「金币 10」
- 桥接：`/health` 返回 367 个可用 UID；`/detail?id=37345` 命中已购账号并给出 m3u8；用该 UID 与占位 token 直连取流 200（`#EXTM3U`，15 行）
- 离线测试新增号池分支：桥离线回落、`pool` 模式报错、锁定如实返回、失效 UID 冷却、桥版本校验

## 限制

- 金币/VIP 视频需要对应账号先在官网解锁；模块与桥都不处理支付或解锁。
- 号池是本地资产：桥接脚本与号池文件不要提交到仓库或公开订阅；UID 被封会由桥标记冷却一小时。
- 初始密码是站点前端公开的默认密码；站点改动登录方式或密码后需要同步更新。
- API 域名会轮换，当前使用 `apiv2.bananami.xyz`；备用 `svc.grapefruitmac.xyz`、`core.orangeni.xyz`。
- 只做视频内容；图片、直播、论坛等未纳入。
- 站点需要代理时，Rex 请求走系统 VPN；`txscript.pages.dev` 必须留在 QX 本地应答，不能分流。

## 测试

```sh
node rex/zukong/zukong-rex.test.js   # 模块离线回归
node rex/zukong/qx/bridge.test.js    # 桥接模板离线回归
```

都不访问真实站点，不含真实号池与内容。
