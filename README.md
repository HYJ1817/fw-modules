# Rex 模块

适用于 Rex 的首页模块与播放源。按内容订阅，也可以单独导入模块。

## 分组订阅

复制所需分组的 Raw 链接，在 Rex 中添加为订阅。

| 分组 | 包含内容 | 订阅地址 |
| --- | --- | --- |
| 里番 | Hentaimama、HStream、YinHentai、Hanime、girigiri | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/fw-hentai.fwd) |
| 短剧 | 黄果短剧、黑桃短剧 | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/fw-drama.fwd) |
| AV | MissAV、Jable、足控社、MemoJav 等 | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/fw-av.fwd) |
| 影视 | 4KVM 播放源、苹果CMS 聚合源 | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/fw-movie.fwd) |

订阅地址跟随 `main`，清单中的组件地址固定到各自的发布版本。更新时刷新原有订阅即可，无需换地址；刚发布时可能短暂看到旧清单。组件与版本以各组 `.fwd` 为准。

## 单独导入

- 订阅中的模块也可单独安装：在 [`widgets/`](widgets/) 找到所需 `.js` 文件，复制 Raw 链接到 Rex「添加模块」。若首页与播放源拆成两个文件，请同时导入。Hanime 播放源还需配置已认证的自建解析服务。
- 其他安装方式见 [`rex/`](rex/) 各模块说明。[糖心 Vlog 的 QX 桥接版](rex/tangxin/README.md) 需单独安装，AV 组内同名模块为直连版。

## 分流规则（可选）

规则不绑定策略组。选择对应客户端的格式，再在引用时指定策略。

| 客户端 | 规则地址 |
| --- | --- |
| Quantumult X（使用 KOP） | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.qx.list) |
| Surge 及兼容客户端 | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.surge.list) |
| Clash / Mihomo（`classical`） | [Raw](https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.clash.yaml) |

[查看配置示例](docs/fw-rules.md)

## 排查与维护

- [独立诊断模块](docs/fw-diagnostics.md)：检查宿主环境和播放源调用。
- [维护手册](docs/fw-widget-maintenance.md)：排查源站失效、测试和发布。
- [播放与发布可靠性修复](docs/reliability-fixes.md)：缓存、选集、超时、完整构建与发布校验；本地运行 npm run verify 可执行完整离线验证。

## 来源与致谢

感谢原作者和上游项目。本仓库由 HYJ1817 整理维护，部分模块来自第三方脚本收录、适配或移植。详见[模块来源与署名](docs/credits.md)。

本仓库只分发适配脚本与配置，不托管媒体文件。
