# 模块来源与署名

感谢原作者和上游项目。HYJ1817 维护本仓库，负责分组订阅、兼容性修复和部分模块的移植。模块里的 `author` 有时标记的是收录者或适配者，下表按能核实的来源区分。

## 已核实的署名

| 模块 | 原作者或上游署名 | 本仓库的工作 |
| --- | --- | --- |
| [Jable 首页](../widgets/jable.js) | 原作者 `nibiru`；当前版本的署名还列有 `MakkaPakka`、`蝴蝶` | 收录、修复及维护；独立的 `jable-resource.js` 不沿用首页署名 |
| [MissAV 首页](../widgets/missav.js) | `𝓑𝓾𝓽𝓽𝓮𝓻𝓯𝓵𝔂`（脚本署名） | 兼容适配与维护；独立播放源另署 `Forward Widgets` |
| [JAVDay](../lib/vendor/javday-core.js) | `Ti`（上游脚本署名） | 收录并适配 Rex 元数据与入口 |
| [Bitch Lives（碧池直播）](../widgets/bitchlives.js) | `VEUS`（脚本标记的上游） | 收录与兼容修复 |
| [91Porn](../widgets/porn91.js) | 收录记录指向 [baranwang/forward-widget](https://github.com/baranwang/forward-widget) 的打包产物；个人原作者未核实 | 收录与兼容修复 |
| [ONE 一个](../widgets/one.js) | `YG`（脚本署名） | 收录与元数据适配 |
| [Perverzija Tube](../widgets/perverzija.js)、[SupJav 旧版](../widgets/supjav.js) | `Tiamo`（脚本署名） | 收录与元数据适配 |
| HStream 首页与播放源 | `hstream`（脚本署名） | 整理与维护 |
| Hentaimama、YinHentai、Hanime 首页与播放源，4KVM 与 MissAV 播放源 | `Forward Widgets`（仓库中的模块署名，未核实到个人作者） | 整理与维护 |

## 已知上游，个人署名待核实

- SupJav 新版、girigiri、黑桃短剧、91短视频、91AV：移植自对应 WeBox 插件，仓库中的上游实现保存在 [`lib/vendor/`](../lib/vendor/)；SupJav 新版和 Tiamo 署名的旧版是不同入口。
- GetAV、糖心 Vlog（AV 分组直连版）、MemoJav：基于对应 WeBox 插件适配，现有版本的移植署名不等同于上游原作者署名。
- 涩里番、夜未央、欢爱视频和足控社：适配时参考了相应的上游脚本，包括《足控社助手》；当前仓库未记录可核实的个人署名。
- 123AV：基于对应的 WeBox 插件（`com.123av.webox` 1.0.0）的页面结构与取流方式适配为 Rex 模块，未沿用其源码。
- NewAV：参考《NewAV 小助手》1.4.0（`ayase.newav`）的游客会话与体验 VIP 流程，按站点公开 JSON 接口改写为 Rex 模块，未沿用其源码。

## 第三方依赖

- [CryptoJS 许可](../rex/tangxin/vendor/LICENSE-crypto-js)
- [pako 许可](../rex/tangxin/vendor/LICENSE-pako)

署名不代表获得再分发授权。使用和再分发第三方代码时，请核对上游许可并保留其要求的版权与许可声明。署名有遗漏或需更正，可通过 Issue 附原始发布链接或署名依据。
