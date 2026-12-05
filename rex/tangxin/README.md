# 糖心 Vlog · Rex + Quantumult X

Rex 模块 1.0.2 / QX 桥接 1.0.2。Rex 使用本机 QX 桥接读取列表、搜索、封面和播放线路。它不是公共 API，仍依赖原作者的转发服务；仅适配读取和播放器，不需要导入网页登录凭据。原糖心 QX 订阅可以继续保留。

**从 1.0.x 升级到 1.0.2：同时更新 Rex 模块和 QX 脚本。** 已有含 `|cover` 的重写规则、MITM 主机名和原订阅不用改。搜索按创作者昵称匹配，返回其作品并标注昵称，不搜片名。未命中返回空列表。页码翻的是创作者；每位创作者最多展示 20 部作品。

## 首次安装与从实验版升级

1. 保存同目录的 [`tx-rex-bridge.js`](tx-rex-bridge.js) 到 QX 正在使用的 `Quantumult X/Scripts`（本机或 iCloud）。升级时以同名新版覆盖旧文件。
2. 把 [`tx-rex.conf`](tx-rex.conf) 的规则放进已有 `[rewrite_local]`。**升级时替换旧桥接规则**（新规则多了 `|cover`），不要重复添加，也不要覆盖整份 QX 配置。
3. 在现有 MITM `hostname` 行追加 `txscript.pages.dev`（已加入则不用再改）。QX 重写及 MITM 需开启，设备需信任自己的 QX 证书。规则只匹配六个指定路径；MITM hostname 的作用域是该域名。
4. 打开 [健康检查](https://txscript.pages.dev/tx-rex/v1/health)，应返回 `bridge: tx-rex-qx`、`version: 1.0.2`、`covers: true`。再将 `tx-rex.js` 的 Raw URL 粘到 Rex「添加模块」（不使用 `.fwd` 订阅）。模块 ID 沿用旧版，优先更新现有模块，避免重复安装。
5. 在 Rex 中依次试「连接诊断」→「分类」的 Vlog / 糖心原创专题 →「创作者搜索」→ 正片。健康检查只验证重写命中，不代表所有封面或播放已经通过。

## 1.0.0 变化

- 正式名称「糖心 Vlog」。保留原 8 个分类，新增 Vlog 与糖心原创专题；筛掉广告及同页重复条目。
- 同时支持 Rex 全局搜索与模块内「创作者搜索」；1.0.2 起按创作者翻页。
- 封面默认开启。Rex 需要显示封面时才取图，由本机 QX 解码，不在列表请求逐条下载；可在模块参数关闭以省流量。不支持的来源、格式或过大的封面留空，不影响正常列表。
- 保留详情与多线路播放，签名线路不持久缓存。游客会话仅存在本机 QX，仍由转发服务参与上游请求；本仓库不包含测试会话、媒体地址或媒体内容。

## 排查

- 健康检查仍显示旧版本：确认覆盖的是 QX 当前实际使用的 `Scripts` 下的同名文件。
- 列表可用但封面为空：检查重写行是否包含 `|cover`，刷新列表，并确认 Rex 的「显示封面」未关闭。
- 健康检查返回网页或 404：检查 QX 重写、MITM 主机名、证书信任和脚本位置。
- 播放地址失效时重新进入详情获取。所依赖的上游接口、域名或转发服务不可用时，模块也可能失效。

## 维护

在此目录执行 `python3 build.py` 重新生成桥接文件；`node module-tests.js`、`node cover-tests.js`、`node bridge-integration.test.js`、`node search-chain.test.js` 为无网络回归。见 [`TEST-RESULTS.md`](TEST-RESULTS.md) 的验证范围。独立于 Forward `.fwd` 分组，不改共享订阅或规则集。
