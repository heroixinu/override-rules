# Mihomo / OpenClash / SubStore 覆写规则

本仓库基于 `powerfullz/override-rules` 二次维护，主要面向 Mihomo / OpenClash 配置与 SubStore 覆写场景。

当前维护重点是：保持规则结构简单、减少无意义策略组，并针对中国大陆网络环境优化国内直连、静态资源、Steam、迅雷、PT/BT/Tracker 与 VoWiFi 分流。

## 主要特性

- 使用 TypeScript 维护覆写逻辑，并由 GitHub Actions 构建 `convert.js` / `convert.min.js` 与 YAML 产物。
- 自动识别订阅中的国家/地区节点并生成对应策略组。
- 中国大陆域名与 CDN 优先直连，避免被通用静态资源规则提前捕获。
- 海外静态资源 / CDN 可单独进入「静态资源」策略组，便于选择代理、低倍率节点或直连。
- Steam 下载、PT/BT/Tracker、VoWiFi 保留独立策略组，默认直连，同时允许手动切换出口。
- 迅雷使用内置 GeoSite 独立分流，默认直连，可切换为拒绝连接，无需自维护域名规则集。
- Apple / Microsoft 的中国可用域名优先直连，Google 中国可用域名进入默认代理优先且可切换直连的「谷歌中国」组，其余流量继续进入各自服务策略组。
- 支持 Tailscale 出站、链式代理、动态国家/地区分组与常用 GeoSite / GeoIP 分流。

## 使用方法

### 推荐：SubStore + OpenClash / Mihomo

`main` 分支只保存源码，不保存生成后的 `convert.min.js`。

当前最新构建由 GitHub Actions 自动发布到 `preview` 分支：

```text
https://raw.githubusercontent.com/heroixinu/override-rules/refs/heads/preview/convert.min.js
```

在支持 URL 参数的脚本环境中，可以通过 `#` 追加参数，例如：

```text
https://raw.githubusercontent.com/heroixinu/override-rules/refs/heads/preview/convert.min.js#full=true&grouptype=0&ipv6=true&regex=false
```

正式版本发布后，以 GitHub Releases 中的构建产物为准：

- https://github.com/heroixinu/override-rules/releases

### 支持的脚本参数

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| `grouptype` | 国家/地区组类型：`0=select`、`1=url-test`、`2=load-balance`、`3=fallback` | `1` |
| `ipv6` | 启用 IPv6 | `false` |
| `full` | 生成完整 Mihomo 配置 | `false` |
| `keepalive` | 启用 TCP Keep Alive | `false` |
| `fakeip` | 使用 `fake-ip` DNS 增强模式 | `false` |
| `dnsipv6` | 独立允许 DNS AAAA 响应 | `false` |
| `adblock` | 0=关闭，1=adrules.top，2=217heidai Lite，3=AWAvenue | `3` |
| `udp` | 0=强制关闭节点 UDP，1=保持原样，2=强制开启 | `1` |
| `aiservices` | 启用 VPSDance 第三方 AI 补充规则集 | `false` |
| `quic` | 兼容旧参数，不全局阻断 UDP 443 | `false` |
| `regex` | 国家/地区组使用 `include-all` + 正则动态筛选节点 | `false` |
| `tun` | 启用 TUN 配置 | `false` |
| `threshold` | 国家/地区节点数量低于该值时不生成对应分组 | `2` |

旧参数 `loadbalance=true` 仍兼容，等价于 `grouptype=2`。

例如 `#udp=2&aiservices=true`。`udp` 只修改节点属性，不代表服务端一定支持 UDP，也不会改变 QUIC 分流规则。`aiservices` 启用后会在原有 AI GeoSite 之后添加第三方规则集；共享登录、支付、遥测域名以及 IP/ASN 可能被归入 AI 服务，故默认关闭。OpenCode、谷歌中国等原有前置规则仍优先匹配。静态 YAML 产物保留默认值，不额外生成这两个参数的组合。

## 当前分流策略

Mihomo 规则按顺序优先匹配，因此规则位置本身就是策略的一部分。当前核心顺序为：

```text
特殊场景
  ↓
中国域名优先直连
  ↓
各海外服务策略组
  ↓
静态资源 / 海外 CDN
  ↓
GFWList
  ↓
中国 IP 兜底直连
  ↓
Final
```

### 中国直连与策略组映射

| 策略组 / 行为 | 实际匹配规则 | 说明 |
| --- | --- | --- |
| **中国域名直连** | `GEOSITE,apple@cn`、`GEOSITE,microsoft@cn`、`GEOSITE,cn` | `DIRECT`，优先于通用静态资源规则。 |
| **谷歌中国** | `DOMAIN,dl.google.com` + `DOMAIN-SUFFIX,googleapis.cn` + `DOMAIN-SUFFIX,xn--ngstr-lra8j.com` + `GEOSITE,google@cn` + `GEOSITE,google-cn` | 默认代理优先（保留 `DIRECT` 选项），避免 Fallback 海外 IP 直连慢速/超时；优先于通用谷歌规则和静态资源规则。 |
| **中国 IP 直连** | `GEOIP,cn` | 域名规则之后的 IP 层兜底。 |
| **Steam下载代理** | `RULE-SET,SteamFix` + `GEOSITE,steam@cn` | 默认直连，可手动切换代理或地区节点。 |
| **迅雷** | `GEOSITE,xunlei` | 默认 `DIRECT`，可切换为 `REJECT`，优先于 PT/BT 与国内直连规则。 |
| **PT/BT/Tracker** | `GEOSITE,category-pt` + `GEOSITE,category-public-tracker` | 私有 PT 与公共 Tracker 统一进入该组，默认直连。 |
| **VoWiFi/WiFi Calling** | `RULE-SET,VoWiFi` + UDP `500` / `4500` | 匹配 ePDG / 3GPP 与主流运营商 VoWiFi 域名（含 `no-resolve`）以及 IPSec IKEv2 / NAT-T（UDP 500 / 4500）流量，默认直连，可按运营商网络情况切换出口。 |
| **静态资源** | `RULE-SET,StaticResources` + `RULE-SET,CDNResources` + `RULE-SET,AdditionalCDNResources` | 置于海外专属服务组之后、`GEOSITE,gfw` 之前，避免抢先命中导致主站与静态资源出口地区分裂。 |
| **开发者服务** | `GEOSITE,category-dev` | 置于 `GEOSITE,cn` 与 `GEOSITE,github` 之后，避免误拦国内及 Apple 推送域名。 |
| **OneDrive** | `GEOSITE,onedrive` | 默认走代理（`选择代理`），保留 `DIRECT` 供手动切换。 |
| **金融服务** | `GEOSITE,category-finance` | 置于 `GEOSITE,cn` 之后，国内金融站点已直连，其余海外金融服务默认走代理（`选择代理`），保留 `DIRECT` 供手动切换。 |
| **游戏服务** | `GEOSITE,category-games` | 置于 `GEOSITE,cn`、`GEOSITE,xbox` 与 `GEOSITE,steam` 之后，避免覆盖 Steam / Xbox 专属分流；默认走代理（`选择代理`），下载大型游戏时可手动切换为 `DIRECT`。 |
| **苹果服务** | `GEOSITE,apple` | `apple@cn` 已提前直连，其余 Apple 流量进入该组。 |
| **谷歌服务** | `GEOSITE,google` | `dl.google.com`、`googleapis.cn`、`xn--ngstr-lra8j.com`、`google@cn` 与 `google-cn` 已由「谷歌中国」组提前处理，其余未被前置规则匹配的 Google 流量进入该组。 |
| **微软服务** | `GEOSITE,microsoft` | `microsoft@cn` 已提前直连，其余 Microsoft 流量进入该组。 |
| **Telegram** | `GEOSITE,telegram` + 按 DC 划分的 `IP-CIDR` / `IP-CIDR6` / `IP-ASN` + `GEOIP,telegram` | 域名与未命中 DC 段流量走 `Telegram`；已知 DC1/3（美）、DC2/4（欧）、DC5（新）IP/ASN 分别进入 `Telegram-美`、`Telegram-欧`、`Telegram-新`。 |
| **Netflix** | `GEOSITE,netflix` + `GEOIP,netflix` | 同时覆盖域名和直接 IP 连接。 |
| **选择代理** | `GEOSITE,steam`（未被 `steam@cn` 命中的部分）+ `GEOSITE,gfw` | Steam 其余流量与 GFW 流量进入通用代理选择。 |
| **Final** | `MATCH` | 前述规则均未命中的最终兜底。 |

### 静态资源

「静态资源」组用于图片、视频、音频、字体、JS、CSS、对象存储以及常见 CDN 流量。

当前规则会先匹配中国直连层与海外专属服务组（`AI服务`、`Youtube`、`Github`、`Netflix`、`Spotify`、`TikTok`、`苹果/微软/谷歌服务` 等），未被上述服务组捕获的海外 CDN / 静态资源再进入「静态资源」策略组，防止主站与静态资源出口地区分裂。

这样可以把国内 CDN 保持本地直连、专属服务维持一致出口，同时仍允许其余海外静态资源使用代理、低倍率节点或其它出口。

### Steam 下载

Steam 下载相关流量优先于中国直连层：

```text
RULE-SET,SteamFix → Steam下载代理
GEOSITE,steam@cn → Steam下载代理
```

其它 Steam 流量：

```text
GEOSITE,steam → 选择代理
```

### 迅雷

「迅雷」组使用 `GEOSITE,xunlei` 匹配上游维护的迅雷相关域名，位于广告过滤之后、PT/BT 与国内直连规则之前。候选仅为 `DIRECT`（默认）和 `REJECT`，不新增 Rule Provider。

切换为 `REJECT` 会拒绝命中该组的新连接，可能同时影响登录、云盘和下载，并非仅拦截上传。直接使用 IP 的 P2P 连接可能不命中 GeoSite；如需验证限上传效果，应先断开已有连接并观察实际上传流量。

### PT / BT / Tracker

当前使用：

```text
GEOSITE,category-pt → PT/BT/Tracker
GEOSITE,category-public-tracker → PT/BT/Tracker
```

该策略主要覆盖 PT 站点与 Tracker 域名，不用于识别全部 DHT / PEX / Peer IP 流量。

### VoWiFi / WiFi Calling

当前 `VoWiFi` 规则通过 ePDG 域名（`RULE-SET,VoWiFi`）以及 IPSec IKEv2 / NAT-T 端口（`UDP 500` / `UDP 4500`）识别 Wi-Fi Calling 流量，并进入「VoWiFi/WiFi Calling」策略组，防止纯 IP 的 IPSec NAT-T 包回落到 `MATCH,Final`。

该组默认 `DIRECT`，如果某个运营商或当前网络环境需要代理，可以手动切换出口。

### Telegram 按 DC 分流

脚本为 Telegram 额外提供 `Telegram-美`（DC1/DC3）、`Telegram-欧`（DC2/DC4）、`Telegram-新`（DC5）三个独立策略组，均位于 `Telegram` 之后：

- **默认跟随主组**：三个子组首位候选项均为 `Telegram`，未手动调整时全部流量继续跟随 `Telegram` 组选定的节点，避免在仅含亚太专线的机场上出现反向绕路。
- **按需切换地区**：可在面板中针对不同 DC 单独切换到对应地区组或节点（例如 DC5 切到新加坡、DC2/DC4 切到欧洲节点）。
- **规则顺序与兜底**：`GEOSITE,telegram` 之后依次匹配官方 `IP-CIDR`、`IP-CIDR6` 与 `IP-ASN`（均带 `no-resolve`），其余未命中 IP 由 `GEOIP,telegram` 兜底归入 `Telegram`，不插入 `PROCESS-NAME` 拦截规则。

## 其它功能

### 链式代理

订阅中存在带 `dialer-proxy: "前置代理"` 的自建节点时，脚本会自动生成「前置代理」、「落地节点」，以及按地区拆分的 `<地区>前置` 与 `<地区>落地` 策略组（如「美国前置」「美国落地」「德国前置」「德国落地」，阈值为 `1`）。同时，脚本会在输出节点中自动将已识别地区落地节点的 `dialer-proxy` 改写为对应 `<地区>前置`（上游/SubStore 无需改动），未匹配到已知地区的落地节点仍保留 `dialer-proxy: "前置代理"` 兜底。每个 `<地区>前置` 组首位默认为「前置代理」（默认跟随全局前置，可按地区单独覆盖）。只要存在非落地节点，「自动选择」「故障转移」均排除落地组，避免海外 DNS `fallback` 绕道落地节点，同时允许「前置代理」及各 `<地区>前置` 安全引用「自动选择」「故障转移」实现前置自动容灾。

### Tailscale

检测到 `tailscale` 类型节点时，会生成对应 Tailscale 策略组及相关分流配置。

示例：

```yaml
proxies:
  - name: "Tailscale出口"
    type: tailscale
    auth-key: tskey-auth-xxxxxxxx
    control-url: https://controlplane.tailscale.com
    ephemeral: true
    udp: true
```

注意节点名称不要直接使用 `Tailscale`，避免与策略组重名。

## 构建与发布

- `main`：源码分支，不保存自动生成产物。
- `preview`：由 `main` 变更自动构建并强制更新，适合测试当前最新规则。
- 正式版本：`main` 完整 CI 通过后自动发布。`package.json` 和锁文件保留上游三段版本号；同一上游版本的 Fork 更新自动使用第四段序号（例如 `v2.10.2.1`、`v2.10.2.2`）。同步新上游版本后从三段版本重新开始。重复运行不重复发布，旧提交不发布。最新产物使用 `@dist`，固定四段版本建议使用 GitHub Release 或对应 raw GitHub Tag URL。

本文档不依赖第三方 CDN 链接，避免文档链接与实际发布状态不一致。

## 自定义与贡献

- 自定义规则与策略组：[`HOW_TO_CUSTOMISE.md`](HOW_TO_CUSTOMISE.md)
- 贡献指南：[`HOW_TO_CONTRIBUTE.md`](HOW_TO_CONTRIBUTE.md)
- AI Agent 约定：[`../AGENTS.md`](../AGENTS.md)

## 上游

本仓库基于 [powerfullz/override-rules](https://github.com/powerfullz/override-rules) 二次维护。感谢原项目及其依赖规则项目的工作。
## 上游同步说明

同步上游 2.10.5（含 2.10.3/2.10.4 及后续 截至 2026-12-05 的主分支提交），新增 UDP 覆写与可选 AI 补充规则，修复规则集地址；保留本 Fork 的 Redir-host、独立 DNS IPv6 及自定义策略组。FCM 不再强制直连，改用常规分流；TUN MTU 为 9000。广告规则默认 AWAvenue，217heidai Lite 使用 dist 分支的 MRS 产物。各广告源使用独立缓存文件；静态 YAML 文件名新增 `adblock-N` 段。

### 谷歌中国分流

「谷歌中国」策略组展示在「谷歌服务」之前，默认代理优先（保留 `DIRECT` 选项），避免回退 DNS 解析到海外 IP 后走直连超时。`dl.google.com`、`googleapis.cn`、`xn--ngstr-lra8j.com` 与 `GEOSITE,google@cn`、`GEOSITE,google-cn` 均会在 `GEOSITE,cn` 之前被「谷歌中国」捕获，避免 `services.googleapis.cn` 等归属 `google-cn` 的域名被通用直连规则拦截。广告过滤等前置规则仍优先，普通谷歌服务分流保持不变。

### 嗅探、拦截组与测速参数

- `sniffer` 开启 `override-destination: true`、`force-dns-mapping: true` 与 `parse-pure-ip: true`（HTTP 端口覆盖 `80` 与 `8080-8880`，同时在 `skip-domain` 中排除小米云、Apple Push、向日葵与贝锐花生壳域名，并在 `skip-dst-address` 中跳过私网段与 Telegram 核心网段，减少内网服务与 MTProto 的无效嗅探），形成 `redir-host` 下的共享 IP 防碰撞与纯 IP 嗅探闭环。
- 「广告拦截」与「HTTPDNS」策略组均提供 `PASS` 选项：若希望绕过拦截并继续匹配后续规则，请在面板中选择 `PASS`（而非 `DIRECT`）。
- 测速组与故障转移组统一使用 `https://cp.cloudflare.com/generate_204` 并设置 `expected-status: 204`；自动测速组默认采用 `interval: 300`、`tolerance: 50`、`lazy: true`，负载均衡与故障转移组采用 `interval: 300`、`lazy: true`（不设置冗余的 `tolerance`），降低无效测速、状态码误判与频繁切换。
- 默认 `fakeip=false`（Redir-host）DNS 采用纯 IP 国内 DoH（`223.5.5.5`、`120.53.53.53`）搭配 `default-nameserver`、`proxy-server-nameserver`、`direct-nameserver`（`direct-nameserver-follow-policy: false`）、内置 `nameserver-policy`（谷歌中国与海外域走 `#故障转移` 纯 IP DoH：`1.1.1.1` / `8.8.8.8`，国内与私有域走国内 DoH；检测到 Tailscale 节点时自动追加 `+.ts.net -> 100.100.100.100#DIRECT`）及完整 Bogon/CN `fallback-filter`，兼顾防泄漏、HTTP/2 长连接复用与直连精度。
- 开启 `fakeip=true` 时采用现代 Fake-IP DNS 配置：`fake-ip-range: 198.18.0.1/16`、`fake-ip-filter-mode: blacklist`、`respect-rules: false`，过滤表包含 `geosite:private`、`geosite:cn`、VoWiFi（3GPP 及非 3GPP 运营商端点）、Tailscale 与 ShellCrash 常用条目，且不输出 `fallback` / `fallback-filter` / `#故障转移` 海外 `nameserver-policy`（解除对「故障转移」的 DNS 依赖；检测到 Tailscale 节点时仍自动注入 `+.ts.net`）。同时在 `full=true` 下自动启用 `profile.store-fake-ip: true`。
- TUN 模式默认配置 `stack: mips`、`mtu: 9000`、`endpoint-independent-nat: true`、`dns-hijack: [any:53, tcp://any:53]`，并排除完整私网段（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`fc00::/7`）；同时开启 `geo-auto-update: true`（间隔 `168` 小时热更新）与 `etag-support: true`。
- `BlockHttpDNS`、`VoWiFi` 与 `AIServices` 规则均附带 `no-resolve` 避免提前触发 DNS 解析，`GEOSITE,private,DIRECT` 置于 `GEOIP,private,DIRECT,no-resolve` 之前，其后紧跟 `AND,((NETWORK,udp),(DST-PORT,123)),DIRECT`（保证 NTP 校时直连不经代理抖动），且 `Bilibili` / `Weibo` 规则优先于 `GEOSITE,cn,DIRECT`。
- 原外部 YAML 规则集（`RegionDetection`、`Speedtest`、`Developer`、`Game`、`PayPal`、`Amazon`、`eBay`、`Shopify`、`OneDrive`、`Bing`、`GFWList`）已迁移为内置 `GEOSITE` 规则，原 `VoWiFiCarriers` 非通用条目已合并至 `ruleset/VoWiFi.list`，并移除未使用的 `EHentai` Rule Provider。

使用 OpenClash 大陆 IP 绕过时，防火墙层可能先放行目标 IP；此时即使有显式规则，连接也未必进入 Mihomo。若需要手动切换出口，应检查绕过例外列表及实际连接日志。


源码入口为根目录 `main.ts`，按上游最新结构使用 `data/`、`templates/`、`builders/assemble.ts`、`builders/base-lists.ts` 和 `scripts/yaml-generator/` 等模块；订阅链接、产物命名、默认分流行为与发布流程保持不变。
