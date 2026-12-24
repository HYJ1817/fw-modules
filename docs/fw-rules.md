# 分流规则配置

三份规则由同一份域名表生成，均不自带策略组。下文的 `Emby` 只是示例，请换成客户端中已有的策略组。

## Quantumult X

启用 KOP 资源解析器，把下面这一行放进现有的 `[filter_remote]`：

```ini
[filter_remote]
https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.qx.list#policy=Emby, tag=fw-modules, opt-parser=true, force-policy=Emby, enabled=true
```

`opt-parser=true` 启用资源解析，KOP 通过 URL 上的 `#policy=Emby` 补齐策略列。`force-policy=Emby` 可省略，保留时须和 `#policy` 一致。规则文件不含策略，不要直接粘到 `[filter_local]`。

## Surge 与兼容客户端

Surge 示例：

```ini
[Rule]
RULE-SET,https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.surge.list,Emby
```

Loon、Stash、Shadowrocket 等客户端按各自的远程规则集语法导入。不要把两字段资源逐条裸粘成本地规则。

## Clash / Mihomo

```yaml
rule-providers:
  fw-modules:
    type: http
    behavior: classical
    url: https://raw.githubusercontent.com/HYJ1817/fw-modules/main/rules/fw-modules.clash.yaml
    path: ./rules/fw-modules.yaml
    interval: 86400
rules:
  - RULE-SET,fw-modules,Emby
```

该 provider 使用 `classical`，不支持按 `behavior: domain` 加载。

## 维护

更新 [`scripts/generate-rules.js`](../scripts/generate-rules.js) 的域名表后，重新生成三份规则：

```sh
npm run generate:rules
npm run test:rules
npm run check:rules
```

离线校验覆盖规则结构、生成一致性和 `widgets/` 顶层文件中可识别的静态 URL，不保证动态域名覆盖，也不能替代真机加载及路由命中验证。
