/*!
powerfullz 的 Substore 订阅转换脚本
https://github.com/powerfullz/override-rules

支持的传入参数：
- grouptype: 地区代理组类型（0=select 手动选择, 1=url-test 自动测速, 2=load-balance 负载均衡, 3=fallback 故障转移，默认 1）
  - 向后兼容：若未传 grouptype 但传了 loadbalance，则 loadbalance=true 映射为 grouptype=2，loadbalance=false 映射为 grouptype=1
- landing: 自动检测带 `dialer-proxy` 字段的节点，无需用户传参
- ipv6: 启用 IPv6 支持（默认 false；与 DNS IPv6 独立）
- dnsipv6: 允许 DNS 返回 IPv6 / AAAA 记录（默认 false，可单独开启）
- tun: 启用 TUN 模式（默认 false）
- full: 输出完整配置（适合纯内核启动，默认 false）
- keepalive: 启用 tcp-keep-alive（默认 false）
- fakeip: DNS 使用 FakeIP 模式（默认 false，即 RedirHost；传 true 时为 FakeIP）
- quic: 保留传参兼容（不生成全局 UDP/443 拦截规则）
- threshold: 地区节点数量小于该值时不显示分组（默认 2）
- regex: 使用正则过滤模式（include-all + filter）写入各地区代理组，而非直接枚举节点名称（默认 false）
- adblock: 去广告规则（0=关闭，1=adrules.top，2=217heidai，3=AWAvenue，默认 3）
- udp: 节点 UDP 属性（0=强制关闭，1=保持原样，2=强制开启，默认 1）
- aiservices: 启用第三方 AI 补充规则集（默认 false，含共享域名/IP，可能扩大匹配范围）
*/
"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // utils/common.ts
  function parseBool(value, defaultValue = false) {
    if (typeof value === "undefined") return defaultValue;
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      return value.toLowerCase() === "true" || value === "1";
    }
    return false;
  }
  function parseNumber(value, defaultValue = 0) {
    if (value === null || typeof value === "undefined") {
      return defaultValue;
    }
    const num = parseInt(String(value), 10);
    return Number.isNaN(num) ? defaultValue : num;
  }
  function buildList(...elements) {
    return elements.flat().filter((item) => Boolean(item));
  }
  function isNotNull(value) {
    return value !== null;
  }
  var init_common = __esm({
    "utils/common.ts"() {
      "use strict";
    }
  });

  // args/schema.ts
  var ARG_DEFAULTS;
  var init_schema = __esm({
    "args/schema.ts"() {
      "use strict";
      ARG_DEFAULTS = {
        /** 地区代理组类型：0=select，1=url-test，2=load-balance，3=fallback。 */
        groupType: 1,
        /** 地区节点数量小于该值时不生成地区组。 */
        countryThreshold: 2,
        /** 启用 IPv6 支持。 */
        ipv6Enabled: false,
        /** DNS AAAA 响应独立开关。 */
        dnsIpv6Enabled: false,
        /** 输出完整内核配置。 */
        fullConfig: false,
        /** 启用 TCP keep-alive。 */
        keepAliveEnabled: false,
        /** 使用 fake-ip 增强模式。 */
        fakeIPEnabled: false,
        /** QUIC 兼容参数，本 Fork 不全局拦截 UDP 443。 */
        quicEnabled: false,
        /** 使用正则过滤模式。 */
        regexFilter: false,
        /** 启用 TUN 模式。 */
        tunEnabled: false,
        /** 去广告规则来源：0=关闭，1=adrules.top，2=217heidai，3=AWAvenue。 */
        adblockSource: 3,
        /** 节点 UDP：0=关闭，1=保持原样，2=开启。 */
        forceUDP: 1,
        /** 额外 AI 规则集包含共享域名与 IP，默认不启用。 */
        aiServicesEnabled: false
      };
    }
  });

  // args/parse.ts
  function parseGroupType(args) {
    const raw = parseNumber(args.grouptype, Number.NaN);
    if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return raw;
    if (typeof args.loadbalance !== "undefined") {
      return parseBool(args.loadbalance) ? 2 : 1;
    }
    return ARG_DEFAULTS.groupType;
  }
  function parseAdblockSource(args) {
    const raw = parseNumber(args.adblock, ARG_DEFAULTS.adblockSource);
    return raw === 0 || raw === 1 || raw === 2 || raw === 3 ? raw : ARG_DEFAULTS.adblockSource;
  }
  function parseForceUDP(args) {
    if (args.udp === "0") return 0;
    if (args.udp === "1") return 1;
    if (args.udp === "2") return 2;
    return ARG_DEFAULTS.forceUDP;
  }
  function buildFeatureFlags(args) {
    return {
      groupType: parseGroupType(args),
      ipv6Enabled: parseBool(args.ipv6, ARG_DEFAULTS.ipv6Enabled),
      dnsIpv6Enabled: parseBool(args.dnsipv6, ARG_DEFAULTS.dnsIpv6Enabled),
      fullConfig: parseBool(args.full, ARG_DEFAULTS.fullConfig),
      keepAliveEnabled: parseBool(args.keepalive, ARG_DEFAULTS.keepAliveEnabled),
      fakeIPEnabled: parseBool(args.fakeip, ARG_DEFAULTS.fakeIPEnabled),
      quicEnabled: parseBool(args.quic, ARG_DEFAULTS.quicEnabled),
      regexFilter: parseBool(args.regex, ARG_DEFAULTS.regexFilter),
      tunEnabled: parseBool(args.tun, ARG_DEFAULTS.tunEnabled),
      countryThreshold: parseNumber(args.threshold, ARG_DEFAULTS.countryThreshold),
      adblockSource: parseAdblockSource(args),
      forceUDP: parseForceUDP(args),
      aiServicesEnabled: parseBool(args.aiservices, ARG_DEFAULTS.aiServicesEnabled)
    };
  }
  var init_parse = __esm({
    "args/parse.ts"() {
      "use strict";
      init_common();
      init_schema();
    }
  });

  // data/urls.ts
  var CDN_URL, SPEEDTEST_URL;
  var init_urls = __esm({
    "data/urls.ts"() {
      "use strict";
      CDN_URL = "https://cdn.jsdelivr.net";
      SPEEDTEST_URL = "https://cp.cloudflare.com/generate_204";
    }
  });

  // data/countries.ts
  var QURE, COUNTRY_KEYS, countriesMeta, countryRegexMap, countryExcludeRegexMap;
  var init_countries = __esm({
    "data/countries.ts"() {
      "use strict";
      init_urls();
      QURE = `${CDN_URL}/gh/Koolson/Qure@master/IconSet/Color`;
      COUNTRY_KEYS = {
        hongKong: "香港",
        taiwan: "台湾",
        unitedStates: "美国"
      };
      countriesMeta = {
        [COUNTRY_KEYS.hongKong]: {
          weight: 10,
          pattern: "香港|港|\\b(?:HK|hk)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Hong Kong|HongKong|hongkong|HONG KONG|HONGKONG|深港|HKG|九龙|Kowloon|新界|沙田|荃湾|葵涌|🇭🇰",
          icon: `${QURE}/Hong_Kong.png`
        },
        澳门: {
          pattern: "澳门|\\b(?:MO|mo)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Macau|🇲🇴",
          icon: `${QURE}/Macao.png`
        },
        [COUNTRY_KEYS.taiwan]: {
          weight: 20,
          pattern: "台|新北|彰化|\\b(?:TW|tw)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Taiwan|TAIWAN|TWN|TPE|ROC|🇹🇼|🇼🇸",
          icon: `${QURE}/Taiwan.png`
        },
        新加坡: {
          weight: 30,
          pattern: "新加坡|坡|狮城|\\b(?:SG|sg)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Singapore|SINGAPORE|SGP|SIN|🇸🇬",
          icon: `${QURE}/Singapore.png`
        },
        日本: {
          weight: 40,
          pattern: "日本|川日|东京|大阪|泉日|埼玉|沪日|深日|\\b(?:JP|jp)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Japan|JAPAN|JPN|NRT|HND|KIX|TYO|OSA|关西|Kansai|KANSAI|🇯🇵",
          icon: `${QURE}/Japan.png`
        },
        韩国: {
          weight: 45,
          pattern: "韩国|韩|韓|春川|Chuncheon|首尔|\\b(?:KR|kr)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Korea|KOREA|KOR|ICN|🇰🇷",
          icon: `${QURE}/Korea.png`
        },
        [COUNTRY_KEYS.unitedStates]: {
          weight: 50,
          pattern: "美国|美|波特兰|达拉斯|俄勒冈|凤凰城|费利蒙|硅谷|拉斯维加斯|洛杉矶|圣何塞|圣克拉拉|西雅图|芝加哥|纽约|亚特兰大|迈阿密|华盛顿|\\b(?:US|us)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|United States|UnitedStates|UNITED STATES|USA|America|AMERICA|JFK|EWR|IAD|ATL|ORD|MIA|NYC|LAX|SFO|SEA|DFW|SJC|🇺🇸",
          icon: `${QURE}/United_States.png`,
          excludePattern: "美属|亚美尼亚|圣多美|普林西比"
        },
        加拿大: {
          weight: 55,
          pattern: "加拿大|渥太华|温哥华|卡尔加里|蒙特利尔|Montreal|\\b(?:CA|ca)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Canada|CANADA|CAN|YVR|YYZ|YUL|🇨🇦",
          icon: `${QURE}/Canada.png`
        },
        英国: {
          weight: 60,
          pattern: "英国|伦敦|曼彻斯特|Manchester|\\b(?:UK|uk)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Britain|United Kingdom|UNITED KINGDOM|England|GBR|LHR|MAN|🇬🇧",
          icon: `${QURE}/United_Kingdom.png`
        },
        澳大利亚: {
          pattern: "澳洲|澳大利亚|\\b(?:AU|au)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Australia|🇦🇺",
          icon: `${QURE}/Australia.png`
        },
        德国: {
          weight: 70,
          pattern: "德国|德|柏林|法兰克福|慕尼黑|Munich|\\b(?:DE|de)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Germany|GERMANY|DEU|FRA|MUC|🇩🇪",
          icon: `${QURE}/Germany.png`,
          excludePattern: "瓜德罗普"
        },
        荷兰: {
          weight: 75,
          pattern: "荷兰|阿姆斯特丹|Amsterdam|\\b(?:NL|nl)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Netherlands|NETHERLANDS|NLD|AMS|🇳🇱",
          icon: `${QURE}/Netherlands.png`
        },
        法国: {
          weight: 80,
          pattern: "法国|法|巴黎|马赛|Marseille|\\b(?:FR|fr)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|France|FRANCE|CDG|MRS|🇫🇷",
          icon: `${QURE}/France.png`,
          excludePattern: "法属|布基纳法索|法罗"
        },
        俄罗斯: {
          pattern: "俄罗斯|俄|\\b(?:RU|ru)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Russia|🇷🇺",
          icon: `${QURE}/Russia.png`,
          excludePattern: "埃塞俄比亚|白俄罗斯"
        },
        泰国: {
          pattern: "泰国|泰|\\b(?:TH|th)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Thailand|🇹🇭",
          icon: `${QURE}/Thailand.png`,
          excludePattern: "巴泰"
        },
        印度: {
          pattern: "印度|\\b(?:IN|in)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|India|🇮🇳",
          icon: `${QURE}/India.png`,
          excludePattern: "印度洋"
        },
        马来西亚: {
          pattern: "马来西亚|马来|\\b(?:MY|my)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Malaysia|🇲🇾",
          icon: `${QURE}/Malaysia.png`
        },
        阿根廷: {
          pattern: "阿根廷|布宜诺斯艾利斯|\\b(?:AR|ar)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Argentina|EZE|🇦🇷",
          icon: `${QURE}/Argentina.png`
        },
        芬兰: {
          pattern: "芬兰|赫尔辛基|\\b(?:FI|fi)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Finland|HEL|🇫🇮",
          icon: `${QURE}/Finland.png`
        },
        埃及: {
          pattern: "埃及|开罗|\\b(?:EG|eg)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Egypt|CAI|🇪🇬",
          icon: `${QURE}/Egypt.png`
        },
        菲律宾: {
          pattern: "菲律宾|马尼拉|\\b(?:PH|ph)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Philippines|MNL|🇵🇭",
          icon: `${QURE}/Philippines.png`
        },
        土耳其: {
          pattern: "土耳其|伊斯坦布尔|\\b(?:TR|tr)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Turkey|Türkiye|IST|🇹🇷",
          icon: `${QURE}/Turkey.png`
        },
        乌克兰: {
          pattern: "乌克兰|基辅|\\b(?:UA|ua)(?:[-_ ]?\\d+(?:[-_ ]?[A-Za-z]{2,})?)?\\b|Ukraine|KBP|🇺🇦",
          icon: `${QURE}/Ukraine.png`
        }
      };
      countryRegexMap = Object.fromEntries(
        Object.entries(countriesMeta).map(([country, meta]) => [country, new RegExp(meta.pattern)])
      );
      countryExcludeRegexMap = Object.fromEntries(
        Object.entries(countriesMeta).flatMap(
          ([country, meta]) => meta.excludePattern ? [[country, new RegExp(meta.excludePattern)]] : []
        )
      );
    }
  });

  // data/group-names.ts
  function countryGroupName(country) {
    return `${country}${NODE_SUFFIX}`;
  }
  function landingCountryGroupName(country) {
    return `${country}${LANDING_SUFFIX}`;
  }
  function frontProxyCountryGroupName(country) {
    return `${country}${FRONT_PROXY_SUFFIX}`;
  }
  var NODE_SUFFIX, LANDING_SUFFIX, FRONT_PROXY_SUFFIX, PROXY_GROUPS;
  var init_group_names = __esm({
    "data/group-names.ts"() {
      "use strict";
      NODE_SUFFIX = "节点";
      LANDING_SUFFIX = "落地";
      FRONT_PROXY_SUFFIX = "前置";
      PROXY_GROUPS = {
        SELECT: "选择代理",
        MANUAL: "手动选择",
        AUTO: "自动选择",
        FALLBACK: "故障转移",
        LANDING: "落地节点",
        LOW_COST: "低倍率节点",
        FRONT_PROXY: "前置代理",
        STATIC_RESOURCES: "静态资源",
        NETWORK_TEST: "网络测试",
        REGION_DETECTION: "地区检测",
        DEVELOPER: "开发者服务",
        GAME_SERVICE: "游戏服务",
        HTTPDNS: "HTTPDNS",
        PAYMENT_ECOMMERCE: "支付电商",
        OPENCODE: "OpenCode",
        ONEDRIVE: "OneDrive",
        BING_COPILOT: "Bing/Copilot",
        STEAM_DOWNLOAD: "Steam下载代理",
        XUNLEI: "迅雷",
        PT_BT_TRACKER: "PT/BT/Tracker",
        VOWIFI: "VoWiFi/WiFi Calling",
        AI_SERVICE: "AI服务",
        CRYPTO: "加密货币",
        FINANCE: "金融服务",
        APPLE: "苹果服务",
        GOOGLE: "谷歌服务",
        GOOGLE_CN: "谷歌中国",
        MICROSOFT: "微软服务",
        BILIBILI: "哔哩哔哩",
        XBOX: "Xbox",
        TAILSCALE: "Tailscale",
        GITHUB: "Github",
        YOUTUBE: "Youtube",
        NETFLIX: "Netflix",
        TIKTOK: "TikTok",
        SPOTIFY: "Spotify",
        TELEGRAM: "Telegram",
        TELEGRAM_US: "Telegram-美",
        TELEGRAM_EU: "Telegram-欧",
        TELEGRAM_SG: "Telegram-新",
        TWITTER: "Twitter",
        WEIBO: "新浪微博",
        PIKPAK: "PikPak网盘",
        SOGOU_INPUT: "搜狗输入法",
        AD_BLOCK: "广告拦截",
        GLOBAL: "GLOBAL",
        FINAL: "Final"
      };
    }
  });

  // utils/regex.ts
  function createCaseInsensitiveNodeMatcher(source) {
    return {
      source,
      regex: new RegExp(source, "i"),
      pattern: `(?i)${source}`
    };
  }
  function escapeRegExp(value) {
    return value.replace(REGEXP_SPECIAL_CHARS, "\\$&");
  }
  function buildNodeExcludeFilter(nodes) {
    const names = [...new Set(nodes.map((node) => node.name))];
    if (names.length === 0) return void 0;
    return `^(?:${names.map(escapeRegExp).join("|")})$`;
  }
  function combineExcludeFilters(base, extra) {
    if (!base) return extra;
    if (!extra) return base;
    return `${base}|${extra}`;
  }
  var REGEXP_SPECIAL_CHARS;
  var init_regex = __esm({
    "utils/regex.ts"() {
      "use strict";
      REGEXP_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;
    }
  });

  // data/low-cost.ts
  var LOW_COST_NODE_MATCHER;
  var init_low_cost = __esm({
    "data/low-cost.ts"() {
      "use strict";
      init_regex();
      LOW_COST_NODE_MATCHER = createCaseInsensitiveNodeMatcher(
        String.raw`(?:^|[^0-9.])0\.(?:[0-4]\d*|50*)(?:[^0-9]|$)|低倍率|省流|实验性`
      );
    }
  });

  // analysis/active-countries.ts
  function getActiveCountryNames(countryNodes, minCount) {
    return Object.entries(countryNodes).filter(([, nodes]) => nodes.length >= minCount).sort(([a], [b]) => {
      const wa = countriesMeta[a].weight ?? Infinity;
      const wb = countriesMeta[b].weight ?? Infinity;
      return wa - wb;
    }).map(([country]) => country);
  }
  var init_active_countries = __esm({
    "analysis/active-countries.ts"() {
      "use strict";
      init_countries();
    }
  });

  // analysis/classify.ts
  function splitByLanding(nodes) {
    const landingNodes = [];
    const nonLandingNodes = [];
    for (const node of nodes) {
      if (node["dialer-proxy"] === PROXY_GROUPS.FRONT_PROXY) {
        landingNodes.push(node);
      } else {
        nonLandingNodes.push(node);
      }
    }
    return { landingNodes, nonLandingNodes };
  }
  function collectCountries(nodes) {
    const countryNodes = /* @__PURE__ */ new Map();
    for (const node of nodes) {
      for (const [country, regex] of Object.entries(countryRegexMap)) {
        if (!regex.test(node.name)) continue;
        if (countryExcludeRegexMap[country]?.test(node.name)) continue;
        const bucket = countryNodes.get(country);
        if (bucket) {
          bucket.push(node);
        } else {
          countryNodes.set(country, [node]);
        }
        break;
      }
    }
    return Object.fromEntries(countryNodes);
  }
  function collectLowCost(nodes) {
    return nodes.filter((node) => LOW_COST_NODE_MATCHER.regex.test(node.name));
  }
  function isTailscaleNode(node) {
    return node.type === "tailscale";
  }
  function collectTailscale(nodes) {
    return nodes.filter(isTailscaleNode);
  }
  function excludeTailscale(nodes) {
    return nodes.filter((node) => !isTailscaleNode(node));
  }
  function analyzeNodes(nodes, threshold) {
    const validNodes = nodes.filter(
      (node) => typeof node.name === "string" && node.name.length > 0
    );
    const { landingNodes, nonLandingNodes } = splitByLanding(validNodes);
    const landing = landingNodes.length > 0;
    const tailscaleNodes = collectTailscale(validNodes);
    const scopedNodes = excludeTailscale(landing ? nonLandingNodes : validNodes);
    const countryNodes = collectCountries(scopedNodes);
    const countryNames = getActiveCountryNames(countryNodes, threshold);
    const landingCountryNodes = collectCountries(excludeTailscale(landingNodes));
    const landingCountryNames = getActiveCountryNames(landingCountryNodes, 1);
    const lowCostNodes = collectLowCost(scopedNodes);
    const regionLayout = countryNames.length >= MIN_REGION_GROUPS ? { mode: "grouped", groupedCountries: countryNames, flattenedNodes: [] } : {
      mode: "flattened",
      groupedCountries: [],
      flattenedNodes: excludeTailscale(nonLandingNodes)
    };
    return {
      allNodes: validNodes,
      manualNames: excludeTailscale(validNodes).map((node) => node.name),
      landingNodes,
      nonLandingNodes,
      landing,
      landingCountryNodes,
      landingCountryNames,
      countryNodes,
      countryNames,
      regionLayout,
      lowCostNodes,
      tailscaleNodes,
      hasTailscale: tailscaleNodes.length > 0
    };
  }
  var MIN_REGION_GROUPS;
  var init_classify = __esm({
    "analysis/classify.ts"() {
      "use strict";
      init_countries();
      init_group_names();
      init_low_cost();
      init_active_countries();
      MIN_REGION_GROUPS = 2;
    }
  });

  // builders/base-lists.ts
  function buildFlattenedNodeSource(nodes, landingNodes, tailscaleNodes, regexFilter) {
    if (nodes.length === 0) return null;
    if (regexFilter) {
      const excludeFilter = buildNodeExcludeFilter([...landingNodes, ...tailscaleNodes]);
      return {
        "include-all": true,
        ...excludeFilter ? { "exclude-filter": excludeFilter } : {}
      };
    }
    const proxies = nodes.map((node) => node.name);
    return proxies.length > 0 ? { proxies } : null;
  }
  function buildFlattenedBaseLists({
    landingGroups,
    hasLowCost,
    flattenedNodeSource,
    flattenedNodes
  }) {
    const defaultSelector = buildList(
      landingGroups,
      flattenedNodeSource,
      hasLowCost && PROXY_GROUPS.LOW_COST,
      "DIRECT"
    );
    const hasNonLanding = flattenedNodeSource !== null;
    const defaultFallback = hasNonLanding ? buildList(flattenedNodeSource) : buildList(landingGroups);
    const frontProxySelector = hasNonLanding ? buildList(
      PROXY_GROUPS.AUTO,
      PROXY_GROUPS.FALLBACK,
      "DIRECT",
      flattenedNodes.map((node) => node.name)
    ) : buildList("DIRECT");
    return {
      defaultSelector,
      // 展平模式下与 defaultSelector 候选完全一致，仅独立成数组避免共享引用。
      defaultProxies: [...defaultSelector],
      defaultProxiesDirect: buildList(
        "DIRECT",
        landingGroups,
        flattenedNodeSource,
        hasLowCost && PROXY_GROUPS.LOW_COST
      ),
      defaultFallback,
      frontProxySelector
    };
  }
  function buildGroupedBaseLists({
    landingGroups,
    regexFilter,
    hasLowCost,
    suffixedCountryNames,
    tailscaleNodes,
    nonLandingNodes
  }) {
    const tailscaleNames = new Set(tailscaleNodes.map((node) => node.name));
    const frontProxyNames = nonLandingNodes.filter((node) => !tailscaleNames.has(node.name)).map((node) => node.name);
    const defaultFallback = buildList(suffixedCountryNames);
    return {
      defaultSelector: buildList(
        PROXY_GROUPS.AUTO,
        PROXY_GROUPS.FALLBACK,
        landingGroups,
        suffixedCountryNames,
        hasLowCost && PROXY_GROUPS.LOW_COST,
        PROXY_GROUPS.MANUAL,
        "DIRECT"
      ),
      defaultProxies: buildList(
        PROXY_GROUPS.SELECT,
        landingGroups,
        suffixedCountryNames,
        hasLowCost && PROXY_GROUPS.LOW_COST,
        PROXY_GROUPS.MANUAL,
        "DIRECT"
      ),
      defaultProxiesDirect: buildList(
        "DIRECT",
        landingGroups,
        suffixedCountryNames,
        hasLowCost && PROXY_GROUPS.LOW_COST,
        PROXY_GROUPS.SELECT,
        PROXY_GROUPS.MANUAL
      ),
      defaultFallback,
      frontProxySelector: buildList(
        PROXY_GROUPS.AUTO,
        PROXY_GROUPS.FALLBACK,
        suffixedCountryNames,
        "DIRECT",
        !regexFilter && frontProxyNames
      )
    };
  }
  function buildBaseLists({
    landing,
    landingNodes,
    landingCountryNames,
    lowCostNodes,
    nonLandingNodes,
    tailscaleNodes,
    regexFilter,
    regions
  }) {
    const suffixedCountryNames = regions.groupedCountries.map(countryGroupName);
    const landingGroups = landing ? [PROXY_GROUPS.LANDING, ...landingCountryNames.map(landingCountryGroupName)] : [];
    const hasLowCost = lowCostNodes.length > 0 || regexFilter;
    if (regions.mode === "flattened") {
      return buildFlattenedBaseLists({
        landingGroups,
        hasLowCost,
        flattenedNodeSource: buildFlattenedNodeSource(
          regions.flattenedNodes,
          landingNodes,
          tailscaleNodes,
          regexFilter
        ),
        flattenedNodes: regions.flattenedNodes
      });
    }
    return buildGroupedBaseLists({
      landingGroups,
      regexFilter,
      hasLowCost,
      suffixedCountryNames,
      tailscaleNodes,
      nonLandingNodes
    });
  }
  var init_base_lists = __esm({
    "builders/base-lists.ts"() {
      "use strict";
      init_group_names();
      init_common();
      init_regex();
    }
  });

  // data/icons.ts
  var QURE2, SELF, STASH, MINI, ICONS;
  var init_icons = __esm({
    "data/icons.ts"() {
      "use strict";
      init_urls();
      QURE2 = `${CDN_URL}/gh/Koolson/Qure@master/IconSet/Color`;
      SELF = `${CDN_URL}/gh/heroixinu/override-rules@main/icons`;
      STASH = `${CDN_URL}/gh/shindgewongxj/WHATSINStash@master/icon`;
      MINI = `${CDN_URL}/gh/Orz-3/mini@master/Color`;
      ICONS = {
        select: `${QURE2}/Proxy.png`,
        manual: `${STASH}/select.png`,
        frontProxy: `${QURE2}/Area.png`,
        landing: `${QURE2}/Airport.png`,
        staticResources: `${QURE2}/Cloudflare.png`,
        networkTest: `${QURE2}/Speedtest.png`,
        regionDetection: `${QURE2}/Area.png`,
        developer: `${QURE2}/GitHub.png`,
        gameService: `${QURE2}/Game.png`,
        httpDns: `${QURE2}/Reject.png`,
        payment: `${QURE2}/PayPal.png`,
        opencode: `${QURE2}/GitHub.png`,
        aiService: `${QURE2}/ChatGPT.png`,
        crypto: `${QURE2}/Cryptocurrency_1.png`,
        finance: `${SELF}/Nasdaq.png`,
        apple: `${QURE2}/Apple_2.png`,
        google: `${MINI}/Google.png`,
        microsoft: `${SELF}/Microsoft_Copilot.png`,
        onedrive: `${SELF}/Onedrive.png`,
        bingCopilot: `${SELF}/Microsoft_Copilot.png`,
        steamDownload: `${QURE2}/Steam.png`,
        xunlei: `${QURE2}/Download.png`,
        ptBtTracker: `${QURE2}/Proxy.png`,
        vowifi: `${QURE2}/Available_1.png`,
        xbox: `${QURE2}/Xbox.png`,
        github: `${QURE2}/GitHub.png`,
        bilibili: `${QURE2}/bilibili.png`,
        youtube: `${QURE2}/YouTube.png`,
        netflix: `${QURE2}/Netflix.png`,
        tiktok: `${QURE2}/TikTok.png`,
        spotify: `${QURE2}/Spotify.png`,
        telegram: `${SELF}/Telegram.png`,
        twitter: `${QURE2}/Twitter.png`,
        weibo: `${QURE2}/Weibo.png`,
        pikpak: `${SELF}/PikPak.png`,
        sogouInput: `${SELF}/Sougou.png`,
        tailscale: `${SELF}/Tailscale.png`,
        adBlock: `${QURE2}/AdBlack.png`,
        final: `${QURE2}/Final.png`,
        auto: `${QURE2}/Auto.png`,
        fallback: `${QURE2}/Available_1.png`,
        lowCost: `${QURE2}/Lab.png`,
        global: `${QURE2}/Global.png`
      };
    }
  });

  // data/rule-sets.ts
  function ruleSet(key, target, noResolve = false) {
    return noResolve ? `RULE-SET,${key},${target},no-resolve` : `RULE-SET,${key},${target}`;
  }
  var ruleSets, adblockAlternatives;
  var init_rule_sets = __esm({
    "data/rule-sets.ts"() {
      "use strict";
      init_urls();
      ruleSets = {
        ADBlock: {
          type: "http",
          behavior: "domain",
          format: "mrs",
          interval: 86400,
          url: `${CDN_URL}/gh/217heidai/adblockfilters@dist/adblockmihomolite.mrs`,
          path: "./ruleset/ADBlock-217heidai.mrs"
        },
        SogouInput: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: "https://ruleset.skk.moe/Clash/non_ip/sogouinput.txt",
          path: "./ruleset/SogouInput.txt"
        },
        StaticResources: {
          type: "http",
          behavior: "domain",
          format: "text",
          interval: 86400,
          url: "https://ruleset.skk.moe/Clash/domainset/cdn.txt",
          path: "./ruleset/StaticResources.txt"
        },
        CDNResources: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: "https://ruleset.skk.moe/Clash/non_ip/cdn.txt",
          path: "./ruleset/CDNResources.txt"
        },
        TikTok: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/TikTok.list`,
          path: "./ruleset/TikTok.list"
        },
        SteamFix: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/SteamFix.list`,
          path: "./ruleset/SteamFix.list"
        },
        AdditionalFilter: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/AdditionalFilter.list`,
          path: "./ruleset/AdditionalFilter.list"
        },
        AdditionalCDNResources: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/AdditionalCDNResources.list`,
          path: "./ruleset/AdditionalCDNResources.list"
        },
        Weibo: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/Weibo.list`,
          path: "./ruleset/Weibo.list"
        },
        AIServices: {
          type: "http",
          behavior: "classical",
          format: "yaml",
          interval: 86400,
          url: `${CDN_URL}/gh/VPSDance/ai-proxy-rules@main/rules/clash/global.yaml`,
          path: "./ruleset/AIServices.yaml"
        },
        BlockHttpDNS: {
          type: "http",
          behavior: "classical",
          format: "yaml",
          interval: 86400,
          url: `${CDN_URL}/gh/blackmatrix7/ios_rule_script@master/rule/Clash/BlockHttpDNS/BlockHttpDNS.yaml`,
          path: "./ruleset/BlockHttpDNS.yaml"
        },
        VoWiFi: {
          type: "http",
          behavior: "classical",
          format: "text",
          interval: 86400,
          url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/VoWiFi.list`,
          path: "./ruleset/VoWiFi.list"
        }
      };
      adblockAlternatives = {
        1: {
          type: "http",
          behavior: "domain",
          format: "mrs",
          interval: 86400,
          url: "https://adrules.top/adrules-mihomo.mrs",
          path: "./ruleset/ADBlock-ADRules.mrs"
        },
        3: {
          type: "http",
          behavior: "domain",
          format: "mrs",
          interval: 86400,
          url: `${CDN_URL}/gh/TG-Twilight/AWAvenue-Ads-Rule@main/Filters/AWAvenue-Ads-Rule-Clash.mrs`,
          path: "./ruleset/ADBlock-AWAvenue.mrs"
        }
      };
    }
  });

  // data/dns.ts
  var FAKE_IP_FILTER, DEFAULT_BOOTSTRAP_DNS, DEFAULT_NAMESERVERS, DEFAULT_FALLBACK_DNS, TAILSCALE_MAGIC_DNS, DEFAULT_NAMESERVER_POLICY, DEFAULT_FALLBACK_FILTER;
  var init_dns = __esm({
    "data/dns.ts"() {
      "use strict";
      init_group_names();
      FAKE_IP_FILTER = [
        // 规则集
        "geosite:connectivity-check",
        "geosite:private",
        "geosite:cn",
        // 局域网与保留域名
        "*.lan",
        "*.localdomain",
        "*.example",
        "*.invalid",
        "*.localhost",
        "*.test",
        "*.local",
        "*.home.arpa",
        "*.direct",
        // NTP 时间同步
        "time.*.com",
        "time.*.gov",
        "time.*.edu.cn",
        "time.*.apple.com",
        "time-ios.apple.com",
        "time1.*.com",
        "time2.*.com",
        "time3.*.com",
        "time4.*.com",
        "time5.*.com",
        "time6.*.com",
        "time7.*.com",
        "ntp.*.com",
        "ntp1.*.com",
        "ntp2.*.com",
        "ntp3.*.com",
        "ntp4.*.com",
        "ntp5.*.com",
        "ntp6.*.com",
        "ntp7.*.com",
        "*.time.edu.cn",
        "*.ntp.org.cn",
        "+.pool.ntp.org",
        "time1.cloud.tencent.com",
        // STUN / Teredo
        "*.stun.*.*",
        "*.stun.*.*.*",
        "+.stun.*.*",
        "+.stun.*.*.*",
        "+.stun.*.*.*.*",
        "+.stun.*.*.*.*.*",
        "stun.*.*",
        "stun.*.*.*",
        "*.*.stun.playstation.net",
        "teredo.*.*.*",
        "teredo.*.*",
        // Apple 软件更新与 iCloud
        "*.icloud.com",
        "swscan.apple.com",
        "mesu.apple.com",
        "swquery.apple.com",
        "swdownload.apple.com",
        "swcdn.apple.com",
        "swdist.apple.com",
        // 网易云音乐
        "music.163.com",
        "*.music.163.com",
        "*.126.net",
        // 百度音乐
        "musicapi.taihe.com",
        "music.taihe.com",
        // 酷狗音乐
        "songsearch.kugou.com",
        "trackercdn.kugou.com",
        // 酷我音乐
        "*.kuwo.cn",
        // JOOX 音乐
        "api-jooxtt.sanook.com",
        "api.joox.com",
        "joox.com",
        // QQ 音乐
        "y.qq.com",
        "*.y.qq.com",
        "streamoc.music.tc.qq.com",
        "mobileoc.music.tc.qq.com",
        "isure.stream.qqmusic.qq.com",
        "dl.stream.qqmusic.qq.com",
        "aqqmusic.tc.qq.com",
        "amobile.music.tc.qq.com",
        // 咪咕音乐
        "*.music.migu.cn",
        "music.migu.cn",
        // Windows 网络连接检测
        "*.msftconnecttest.com",
        "+.msftconnecttest.com",
        "*.msftncsi.com",
        "+.msftncsi.com",
        // QQ / 微信登录
        "localhost.ptlogin2.qq.com",
        "localhost.sec.qq.com",
        "localhost.*.weixin.qq.com",
        "+.kk-rays.com",
        // Steam
        "+.steamcontent.com",
        // Nintendo Switch
        "*.*.*.srv.nintendo.net",
        "+.srv.nintendo.net",
        "*.n.n.srv.nintendo.net",
        "+.cdn.nintendo.net",
        // Microsoft Xbox
        "xbox.*.*.microsoft.com",
        "xbox.*.microsoft.com",
        "*.*.xboxlive.com",
        "xnotify.xboxlive.com",
        "*.ipv6.microsoft.com",
        // Wotgame / Battle.net
        "+.battle.net",
        "+.battlenet.com.cn",
        "+.wotgame.cn",
        "+.wggames.cn",
        "+.wowsgame.cn",
        "+.wargaming.net",
        // Golang 模块代理
        "proxy.golang.org",
        // Linksys 路由器
        "heartbeat.belkin.com",
        "*.linksys.com",
        "*.linksyssmartwifi.com",
        // ASUS 路由器
        "*.router.asus.com",
        // Google
        "lens.l.google.com",
        "na.b.g-tun.com",
        // Final Fantasy XIV
        "*.square-enix.com",
        "*.finalfantasyxiv.com",
        "*.ffxiv.com",
        "*.ff14.sdo.com",
        "ff.dorado.sdo.com",
        // Bilibili
        "*.mcdn.bilivideo.cn",
        "www.bilibili.com",
        "api.bilibili.com",
        "a.w.bilicdn1.com",
        // Disney Plus
        "+.media.dssott.com",
        // shark007 Codecs
        "shark007.net",
        // 米家 / 小米
        "Mijia Cloud",
        "dlg.io.mi.com",
        "+.market.xiaomi.com",
        // 招商银行
        "+.cmbchina.com",
        "+.cmbimg.com",
        // AdGuard
        "adguardteam.github.io",
        "adrules.top",
        "anti-ad.net",
        "local.adguard.org",
        "static.adtidy.org",
        // 迅雷
        "+.sandai.net",
        "+.n0808.com",
        // VoWiFi / WiFi Calling
        "+.3gppnetwork.org",
        "+.pub.3gppnetwork.org",
        "gspe1-ssl.ls.apple.com",
        "+.wo.vzwwo.com",
        "+.vowifi.jio.com",
        "+.wlan.three.com.hk",
        "+.wlan.three.com.mo",
        "+.ims.beeline.kz",
        "+.vowifi.mobifone.vn",
        "+.weconnect.globe.com.ph",
        "+.vowifi.mtnirancell.ir",
        "+.vowifi.rm-n.jp",
        // 网易 UU 加速器
        "+.uu.163.com",
        "ps.res.netease.com",
        // 向日葵远程控制
        "+.oray.com",
        "+.orayimg.com",
        // LOL 语音
        "+.gcloudcs.com",
        "+.gcloudsdk.com",
        // DDNS
        "+.dynv6.net",
        // 国内直播
        "+.jjvip8.com",
        "www.douyu.com",
        "activityapi.huya.com",
        "activityapi.huya.com.w.cdngslb.com",
        // 其他
        "speedtest.cros.wr.pvp.net",
        "+.apt-agent.com",
        "tailscale.com",
        "*.tailscale.com"
      ];
      DEFAULT_BOOTSTRAP_DNS = [
        "223.5.5.5",
        "119.29.29.29",
        "180.184.1.1"
      ];
      DEFAULT_NAMESERVERS = [
        "https://223.5.5.5/dns-query",
        "https://120.53.53.53/dns-query"
      ];
      DEFAULT_FALLBACK_DNS = [
        `https://1.1.1.1/dns-query#${PROXY_GROUPS.FALLBACK}`,
        `https://8.8.8.8/dns-query#${PROXY_GROUPS.FALLBACK}`
      ];
      TAILSCALE_MAGIC_DNS = "100.100.100.100#DIRECT";
      DEFAULT_NAMESERVER_POLICY = {
        "dl.google.com": DEFAULT_FALLBACK_DNS,
        "+.googleapis.cn": DEFAULT_FALLBACK_DNS,
        "+.xn--ngstr-lra8j.com": DEFAULT_FALLBACK_DNS,
        "geosite:google-cn,google@cn": DEFAULT_FALLBACK_DNS,
        "geosite:private,cn,apple@cn,microsoft@cn,steam@cn": DEFAULT_NAMESERVERS,
        "geosite:geolocation-!cn,gfw": DEFAULT_FALLBACK_DNS
      };
      DEFAULT_FALLBACK_FILTER = {
        geoip: true,
        "geoip-code": "CN",
        ipcidr: [
          "::/128",
          "::1/128",
          "2001::/32",
          "0.0.0.0/8",
          "127.0.0.0/8",
          "169.254.0.0/16",
          "192.0.0.0/24",
          "192.0.2.0/24",
          "192.88.99.0/24",
          "198.18.0.0/15",
          "198.51.100.0/24",
          "203.0.113.0/24",
          "224.0.0.0/4",
          "240.0.0.0/4",
          "255.255.255.255/32"
        ],
        domain: ["+.githubusercontent.com", "+.googlevideo.com"]
      };
    }
  });

  // builders/dns.ts
  function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function toStringList(value) {
    return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : void 0;
  }
  function mergeStringList(current, upstream) {
    const upstreamList = toStringList(upstream);
    if (!current && !upstreamList) return void 0;
    return [.../* @__PURE__ */ new Set([...current ?? [], ...upstreamList ?? []])];
  }
  function mergePolicyMap(current, upstream) {
    if (!isRecord(upstream)) return current;
    const inherited = {};
    for (const [domain, value] of Object.entries(upstream)) {
      if (typeof value === "string") {
        inherited[domain] = value;
        continue;
      }
      const list = toStringList(value);
      if (list) inherited[domain] = list;
    }
    return { ...current ?? {}, ...inherited };
  }
  function inheritPolicyFields(generated, upstream) {
    const inherited = {};
    for (const field of POLICY_FIELDS) {
      const merged = mergePolicyMap(generated[field], upstream[field]);
      if (merged !== void 0) inherited[field] = merged;
    }
    return inherited;
  }
  function inheritScalarFields(generated, upstream) {
    const inherited = {};
    for (const field of SCALAR_FIELDS) {
      const current = generated[field];
      const value = upstream[field];
      if (current === void 0 && typeof value === "string" && value.length > 0) {
        inherited[field] = value;
      }
    }
    return inherited;
  }
  function inheritListFields(generated, upstream) {
    const inherited = {};
    for (const field of LIST_FIELDS) {
      const merged = mergeStringList(generated[field], upstream[field]);
      if (merged !== void 0) inherited[field] = merged;
    }
    return inherited;
  }
  function inheritDnsFields(generated, upstream) {
    if (!isRecord(upstream)) return generated;
    return {
      ...generated,
      ...inheritPolicyFields(generated, upstream),
      ...inheritListFields(generated, upstream),
      ...inheritScalarFields(generated, upstream)
    };
  }
  function buildDefaultNameserverPolicy(hasTailscale) {
    const policy = Object.fromEntries(
      Object.entries(DEFAULT_NAMESERVER_POLICY).map(([pattern, servers]) => [
        pattern,
        [...servers]
      ])
    );
    if (hasTailscale) {
      policy["+.ts.net"] = [TAILSCALE_MAGIC_DNS];
    }
    return policy;
  }
  function cloneDefaultFallbackFilter() {
    return {
      geoip: DEFAULT_FALLBACK_FILTER.geoip,
      "geoip-code": DEFAULT_FALLBACK_FILTER["geoip-code"],
      ipcidr: [...DEFAULT_FALLBACK_FILTER.ipcidr],
      domain: [...DEFAULT_FALLBACK_FILTER.domain]
    };
  }
  function createBaseDnsConfig(mode, dnsIpv6Enabled, hasTailscale) {
    if (mode === "fake-ip") {
      return {
        enable: true,
        ipv6: dnsIpv6Enabled,
        "prefer-h3": false,
        "enhanced-mode": "fake-ip",
        "fake-ip-range": "198.18.0.1/16",
        "fake-ip-filter-mode": "blacklist",
        "use-hosts": true,
        "cache-algorithm": "arc",
        "respect-rules": false,
        "default-nameserver": [...DEFAULT_BOOTSTRAP_DNS],
        nameserver: [...DEFAULT_NAMESERVERS],
        "proxy-server-nameserver": [...DEFAULT_NAMESERVERS],
        "direct-nameserver": [...DEFAULT_NAMESERVERS],
        "direct-nameserver-follow-policy": false,
        ...hasTailscale && {
          "nameserver-policy": { "+.ts.net": [TAILSCALE_MAGIC_DNS] }
        },
        "fake-ip-filter": [...FAKE_IP_FILTER]
      };
    }
    return {
      enable: true,
      ipv6: dnsIpv6Enabled,
      "prefer-h3": false,
      "enhanced-mode": mode,
      "use-hosts": true,
      "cache-algorithm": "arc",
      "default-nameserver": [...DEFAULT_BOOTSTRAP_DNS],
      nameserver: [...DEFAULT_NAMESERVERS],
      fallback: [...DEFAULT_FALLBACK_DNS],
      "proxy-server-nameserver": [...DEFAULT_NAMESERVERS],
      "direct-nameserver": [...DEFAULT_NAMESERVERS],
      "direct-nameserver-follow-policy": false,
      "nameserver-policy": buildDefaultNameserverPolicy(hasTailscale),
      "fallback-filter": cloneDefaultFallbackFilter()
    };
  }
  function buildDns({
    fakeIPEnabled,
    dnsIpv6Enabled,
    hasTailscale = false,
    upstreamDns
  }) {
    const generated = createBaseDnsConfig(
      fakeIPEnabled ? "fake-ip" : "redir-host",
      dnsIpv6Enabled,
      hasTailscale
    );
    return inheritDnsFields(generated, upstreamDns);
  }
  var POLICY_FIELDS, LIST_FIELDS, SCALAR_FIELDS;
  var init_dns2 = __esm({
    "builders/dns.ts"() {
      "use strict";
      init_dns();
      POLICY_FIELDS = ["nameserver-policy", "proxy-server-nameserver-policy"];
      LIST_FIELDS = ["proxy-server-nameserver", "fake-ip-filter"];
      SCALAR_FIELDS = ["listen"];
    }
  });

  // builders/full-config.ts
  function buildFullConfig(flags) {
    return {
      "mixed-port": 7890,
      "redir-port": 7892,
      "tproxy-port": 7893,
      "routing-mark": 7894,
      "allow-lan": true,
      "bind-address": "*",
      ipv6: flags.ipv6Enabled,
      mode: "rule",
      "unified-delay": true,
      "tcp-concurrent": true,
      "find-process-mode": "off",
      "log-level": "info",
      "geodata-loader": "standard",
      "external-controller": ":9999",
      "disable-keep-alive": !flags.keepAliveEnabled,
      profile: {
        "store-selected": true,
        ...flags.fakeIPEnabled && { "store-fake-ip": true }
      }
    };
  }
  var init_full_config = __esm({
    "builders/full-config.ts"() {
      "use strict";
    }
  });

  // builders/geox.ts
  var geoxUrl;
  var init_geox = __esm({
    "builders/geox.ts"() {
      "use strict";
      init_urls();
      geoxUrl = {
        geoip: `${CDN_URL}/gh/MetaCubeX/meta-rules-dat@release/geoip.dat`,
        geosite: `${CDN_URL}/gh/MetaCubeX/meta-rules-dat@release/geosite.dat`,
        mmdb: `${CDN_URL}/gh/MetaCubeX/meta-rules-dat@release/country.mmdb`,
        asn: `${CDN_URL}/gh/MetaCubeX/meta-rules-dat@release/GeoLite2-ASN.mmdb`
      };
    }
  });

  // builders/rules.ts
  function buildRules({
    quicEnabled: _quicEnabled,
    hasTailscale,
    adblockSource,
    aiServicesEnabled
  }) {
    return [
      hasTailscale ? `IP-CIDR,100.64.0.0/10,${PROXY_GROUPS.TAILSCALE},no-resolve` : null,
      hasTailscale ? `IP-CIDR6,fd7a:115c:a1e0::/48,${PROXY_GROUPS.TAILSCALE},no-resolve` : null,
      hasTailscale ? `DOMAIN-SUFFIX,ts.net,${PROXY_GROUPS.TAILSCALE}` : null,
      `GEOSITE,private,DIRECT`,
      `GEOIP,private,DIRECT,no-resolve`,
      `AND,((NETWORK,udp),(DST-PORT,123)),DIRECT`,
      `DOMAIN-SUFFIX,opencode.ai,${PROXY_GROUPS.OPENCODE}`,
      `GEOSITE,category-ip-geo-detect,${PROXY_GROUPS.REGION_DETECTION}`,
      ruleSet("BlockHttpDNS", PROXY_GROUPS.HTTPDNS, true),
      adblockSource > 0 ? ruleSet("ADBlock", PROXY_GROUPS.AD_BLOCK) : null,
      adblockSource > 0 ? ruleSet("AdditionalFilter", PROXY_GROUPS.AD_BLOCK) : null,
      ruleSet("SogouInput", PROXY_GROUPS.SOGOU_INPUT),
      `GEOSITE,speedtest,${PROXY_GROUPS.NETWORK_TEST}`,
      `GEOSITE,paypal,${PROXY_GROUPS.PAYMENT_ECOMMERCE}`,
      `GEOSITE,amazon,${PROXY_GROUPS.PAYMENT_ECOMMERCE}`,
      `GEOSITE,ebay,${PROXY_GROUPS.PAYMENT_ECOMMERCE}`,
      `GEOSITE,shopify,${PROXY_GROUPS.PAYMENT_ECOMMERCE}`,
      `GEOSITE,onedrive,${PROXY_GROUPS.ONEDRIVE}`,
      `GEOSITE,bing,${PROXY_GROUPS.BING_COPILOT}`,
      ruleSet("SteamFix", PROXY_GROUPS.STEAM_DOWNLOAD),
      `GEOSITE,steam@cn,${PROXY_GROUPS.STEAM_DOWNLOAD}`,
      `GEOSITE,xunlei,${PROXY_GROUPS.XUNLEI}`,
      `GEOSITE,category-pt,${PROXY_GROUPS.PT_BT_TRACKER}`,
      `GEOSITE,category-public-tracker,${PROXY_GROUPS.PT_BT_TRACKER}`,
      ruleSet("VoWiFi", PROXY_GROUPS.VOWIFI, true),
      `AND,((NETWORK,udp),(DST-PORT,500)),${PROXY_GROUPS.VOWIFI}`,
      `AND,((NETWORK,udp),(DST-PORT,4500)),${PROXY_GROUPS.VOWIFI}`,
      `GEOSITE,apple@cn,DIRECT`,
      `GEOSITE,microsoft@cn,DIRECT`,
      `DOMAIN,dl.google.com,${PROXY_GROUPS.GOOGLE_CN}`,
      `DOMAIN-SUFFIX,googleapis.cn,${PROXY_GROUPS.GOOGLE_CN}`,
      `DOMAIN-SUFFIX,xn--ngstr-lra8j.com,${PROXY_GROUPS.GOOGLE_CN}`,
      `GEOSITE,google@cn,${PROXY_GROUPS.GOOGLE_CN}`,
      `GEOSITE,google-cn,${PROXY_GROUPS.GOOGLE_CN}`,
      `GEOSITE,bilibili,${PROXY_GROUPS.BILIBILI}`,
      ruleSet("Weibo", PROXY_GROUPS.WEIBO),
      `GEOSITE,cn,DIRECT`,
      `GEOSITE,category-cryptocurrency,${PROXY_GROUPS.CRYPTO}`,
      `GEOSITE,category-finance,${PROXY_GROUPS.FINANCE}`,
      `GEOSITE,category-ai-!cn,${PROXY_GROUPS.AI_SERVICE}`,
      aiServicesEnabled ? ruleSet("AIServices", PROXY_GROUPS.AI_SERVICE, true) : null,
      `GEOSITE,youtube,${PROXY_GROUPS.YOUTUBE}`,
      `GEOSITE,telegram,${PROXY_GROUPS.TELEGRAM}`,
      ...TELEGRAM_DC_RULES,
      `GEOIP,telegram,${PROXY_GROUPS.TELEGRAM},no-resolve`,
      `GEOSITE,xbox,${PROXY_GROUPS.XBOX}`,
      `GEOSITE,github,${PROXY_GROUPS.GITHUB}`,
      `GEOSITE,category-dev,${PROXY_GROUPS.DEVELOPER}`,
      `GEOSITE,netflix,${PROXY_GROUPS.NETFLIX}`,
      `GEOIP,netflix,${PROXY_GROUPS.NETFLIX},no-resolve`,
      `GEOSITE,spotify,${PROXY_GROUPS.SPOTIFY}`,
      `GEOSITE,pikpak,${PROXY_GROUPS.PIKPAK}`,
      `GEOSITE,twitter,${PROXY_GROUPS.TWITTER}`,
      ruleSet("TikTok", PROXY_GROUPS.TIKTOK),
      `GEOSITE,steam,${PROXY_GROUPS.SELECT}`,
      `GEOSITE,category-games,${PROXY_GROUPS.GAME_SERVICE}`,
      `GEOSITE,apple,${PROXY_GROUPS.APPLE}`,
      `GEOSITE,microsoft,${PROXY_GROUPS.MICROSOFT}`,
      `GEOSITE,google,${PROXY_GROUPS.GOOGLE}`,
      ruleSet("StaticResources", PROXY_GROUPS.STATIC_RESOURCES),
      ruleSet("CDNResources", PROXY_GROUPS.STATIC_RESOURCES),
      ruleSet("AdditionalCDNResources", PROXY_GROUPS.STATIC_RESOURCES),
      `GEOSITE,gfw,${PROXY_GROUPS.SELECT}`,
      `GEOIP,cn,DIRECT`,
      `MATCH,${PROXY_GROUPS.FINAL}`
    ].filter(isNotNull);
  }
  var TELEGRAM_DC_RULES;
  var init_rules = __esm({
    "builders/rules.ts"() {
      "use strict";
      init_group_names();
      init_rule_sets();
      init_common();
      TELEGRAM_DC_RULES = [
        // IPv4 CIDR（DC1/DC3 美、DC2/DC4 欧、DC5 新）
        `IP-CIDR,5.28.192.0/21,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,196.55.216.167/32,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,139.59.210.98/32,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,91.108.4.0/22,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,91.108.8.0/22,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,91.108.12.0/22,${PROXY_GROUPS.TELEGRAM_US},no-resolve`,
        `IP-CIDR,91.108.16.0/21,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-CIDR,91.108.56.0/23,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-CIDR,91.108.58.0/23,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,95.161.64.0/20,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,91.105.192.0/23,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,149.154.160.0/21,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR,149.154.168.0/22,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-CIDR,149.154.172.0/22,${PROXY_GROUPS.TELEGRAM_US},no-resolve`,
        `IP-CIDR,185.76.151.0/24,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        // IPv6 CIDR
        `IP-CIDR6,2001:b28:f23d::/48,${PROXY_GROUPS.TELEGRAM_US},no-resolve`,
        `IP-CIDR6,2001:b28:f23f::/48,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-CIDR6,2001:67c:4e8::/48,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR6,2001:b28:f23c::/48,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-CIDR6,2a0a:f280::/32,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        // ASN
        `IP-ASN,62041,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
        `IP-ASN,62014,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-ASN,59930,${PROXY_GROUPS.TELEGRAM_US},no-resolve`,
        `IP-ASN,44907,${PROXY_GROUPS.TELEGRAM_SG},no-resolve`,
        `IP-ASN,211157,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`
      ];
    }
  });

  // builders/proxies.ts
  function buildProxies(nodes, forceUDP, landingCountryNodes = {}) {
    const dialerProxyByNodeName = /* @__PURE__ */ new Map();
    for (const [country, countryNodes] of Object.entries(landingCountryNodes)) {
      const frontProxyName = frontProxyCountryGroupName(country);
      for (const node of countryNodes) {
        dialerProxyByNodeName.set(node.name, frontProxyName);
      }
    }
    if (forceUDP === 1 && dialerProxyByNodeName.size === 0) return nodes;
    return nodes.map((node) => {
      const targetFrontProxy = node["dialer-proxy"] === PROXY_GROUPS.FRONT_PROXY ? dialerProxyByNodeName.get(node.name) : void 0;
      if (forceUDP === 1 && !targetFrontProxy) return node;
      return {
        ...node,
        ...forceUDP !== 1 && { udp: forceUDP === 2 },
        ...targetFrontProxy && { "dialer-proxy": targetFrontProxy }
      };
    });
  }
  var init_proxies = __esm({
    "builders/proxies.ts"() {
      "use strict";
      init_group_names();
    }
  });

  // builders/sniffer.ts
  var snifferConfig;
  var init_sniffer = __esm({
    "builders/sniffer.ts"() {
      "use strict";
      snifferConfig = {
        sniff: {
          TLS: {
            ports: [443, 8443]
          },
          HTTP: {
            ports: [80, "8080-8880"]
          },
          QUIC: {
            ports: [443, 8443]
          }
        },
        "override-destination": true,
        enable: true,
        "force-dns-mapping": true,
        "parse-pure-ip": true,
        "skip-domain": [
          "Mijia Cloud",
          "dlg.io.mi.com",
          "+.push.apple.com",
          "+.oray.com",
          "+.sunlogin.net"
        ],
        // 跳过私网段与 Telegram 核心网段，避免内网服务与 MTProto 协议无效嗅探增加首包延迟
        "skip-dst-address": [
          "10.0.0.0/8",
          "172.16.0.0/12",
          "192.168.0.0/16",
          "100.64.0.0/10",
          "fc00::/7",
          "5.28.192.0/21",
          "91.105.192.0/23",
          "91.108.4.0/22",
          "91.108.8.0/21",
          "91.108.16.0/21",
          "91.108.56.0/22",
          "95.161.64.0/20",
          "149.154.160.0/20",
          "185.76.151.0/24",
          "2001:67c:4e8::/48",
          "2001:b28:f23c::/47",
          "2001:b28:f23f::/48",
          "2a0a:f280::/32"
        ]
      };
    }
  });

  // builders/tun.ts
  function buildTunConfig(tunEnabled, hasTailscale) {
    return {
      enable: tunEnabled,
      stack: "mips",
      device: "mihomo",
      "route-exclude-address": [
        !hasTailscale ? "100.64.0.0/10" : null,
        !hasTailscale ? "fd7a:115c:a1e0::/48" : null,
        "10.0.0.0/8",
        "172.16.0.0/12",
        "192.168.0.0/16",
        "fc00::/7"
      ].filter(isNotNull),
      "dns-hijack": ["any:53", "tcp://any:53"],
      "endpoint-independent-nat": true,
      mtu: 9e3
    };
  }
  var init_tun = __esm({
    "builders/tun.ts"() {
      "use strict";
      init_common();
    }
  });

  // builders/assemble.ts
  function appendGlobalGroup(groups) {
    const global = {
      name: PROXY_GROUPS.GLOBAL,
      icon: ICONS.global,
      "include-all": true,
      type: "select",
      proxies: groups.map((group) => group.name)
    };
    return [...groups, global];
  }
  function assembleConfig(config, { flags, nodes, proxyGroups }) {
    const { ADBlock, AdditionalFilter, AIServices, ...baseRuleSets } = ruleSets;
    const providersBySource = {
      0: void 0,
      1: adblockAlternatives[1],
      2: ADBlock,
      3: adblockAlternatives[3]
    };
    const adblockProvider = providersBySource[flags.adblockSource];
    return {
      proxies: buildProxies(nodes.allNodes, flags.forceUDP, nodes.landingCountryNodes),
      ...config.hosts !== void 0 && { hosts: config.hosts },
      ...flags.fullConfig && buildFullConfig(flags),
      "proxy-groups": appendGlobalGroup(proxyGroups),
      "rule-providers": {
        ...baseRuleSets,
        ...flags.aiServicesEnabled && { AIServices },
        ...adblockProvider && { ADBlock: adblockProvider, AdditionalFilter }
      },
      rules: buildRules({
        quicEnabled: flags.quicEnabled,
        hasTailscale: nodes.hasTailscale,
        adblockSource: flags.adblockSource,
        aiServicesEnabled: flags.aiServicesEnabled
      }),
      sniffer: snifferConfig,
      dns: buildDns({
        fakeIPEnabled: flags.fakeIPEnabled,
        dnsIpv6Enabled: flags.dnsIpv6Enabled,
        hasTailscale: nodes.hasTailscale,
        upstreamDns: config.dns
      }),
      tun: buildTunConfig(flags.tunEnabled, nodes.hasTailscale),
      "geodata-mode": true,
      "geo-auto-update": true,
      "geo-update-interval": 168,
      "etag-support": true,
      "geox-url": geoxUrl
    };
  }
  var init_assemble = __esm({
    "builders/assemble.ts"() {
      "use strict";
      init_group_names();
      init_icons();
      init_rule_sets();
      init_dns2();
      init_full_config();
      init_geox();
      init_rules();
      init_proxies();
      init_sniffer();
      init_tun();
    }
  });

  // data/service-groups.ts
  function prioritizeLowCost(ctx) {
    const { defaultProxies } = ctx.lists;
    if (!defaultProxies.includes(PROXY_GROUPS.LOW_COST)) return defaultProxies;
    return [
      PROXY_GROUPS.LOW_COST,
      ...defaultProxies.filter((candidate) => candidate !== PROXY_GROUPS.LOW_COST)
    ];
  }
  function telegramDcProxies(ctx) {
    return [PROXY_GROUPS.TELEGRAM, ...ctx.lists.defaultProxies];
  }
  var serviceGroups;
  var init_service_groups = __esm({
    "data/service-groups.ts"() {
      "use strict";
      init_countries();
      init_group_names();
      init_icons();
      serviceGroups = [
        {
          name: PROXY_GROUPS.STATIC_RESOURCES,
          icon: ICONS.staticResources,
          proxies: prioritizeLowCost
        },
        {
          name: PROXY_GROUPS.NETWORK_TEST,
          icon: ICONS.networkTest,
          proxies: (ctx) => ctx.lists.defaultProxiesDirect
        },
        {
          name: PROXY_GROUPS.REGION_DETECTION,
          icon: ICONS.regionDetection,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.DEVELOPER,
          icon: ICONS.developer,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.GAME_SERVICE,
          icon: ICONS.gameService,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.HTTPDNS,
          icon: ICONS.httpDns,
          proxies: () => ["REJECT", "PASS", "DIRECT"]
        },
        {
          name: PROXY_GROUPS.PAYMENT_ECOMMERCE,
          icon: ICONS.payment,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.OPENCODE,
          icon: ICONS.opencode,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.AI_SERVICE,
          icon: ICONS.aiService,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.CRYPTO,
          icon: ICONS.crypto,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.FINANCE,
          icon: ICONS.finance,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.APPLE,
          icon: ICONS.apple,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.GOOGLE_CN,
          icon: ICONS.google,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.GOOGLE,
          icon: ICONS.google,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.MICROSOFT,
          icon: ICONS.microsoft,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.ONEDRIVE,
          icon: ICONS.onedrive,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.BING_COPILOT,
          icon: ICONS.bingCopilot,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.STEAM_DOWNLOAD,
          icon: ICONS.steamDownload,
          proxies: (ctx) => ctx.lists.defaultProxiesDirect
        },
        {
          name: PROXY_GROUPS.XUNLEI,
          icon: ICONS.xunlei,
          proxies: () => ["DIRECT", "REJECT"]
        },
        {
          name: PROXY_GROUPS.PT_BT_TRACKER,
          icon: ICONS.ptBtTracker,
          proxies: (ctx) => ctx.lists.defaultProxiesDirect
        },
        {
          name: PROXY_GROUPS.VOWIFI,
          icon: ICONS.vowifi,
          proxies: (ctx) => ctx.lists.defaultProxiesDirect
        },
        {
          name: PROXY_GROUPS.XBOX,
          icon: ICONS.xbox,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.GITHUB,
          icon: ICONS.github,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.BILIBILI,
          icon: ICONS.bilibili,
          proxies: (ctx) => {
            const groupedCountries = ctx.nodes.regionLayout.groupedCountries;
            return groupedCountries.includes(COUNTRY_KEYS.taiwan) && groupedCountries.includes(COUNTRY_KEYS.hongKong) ? [
              "DIRECT",
              countryGroupName(COUNTRY_KEYS.taiwan),
              countryGroupName(COUNTRY_KEYS.hongKong)
            ] : ctx.lists.defaultProxiesDirect;
          }
        },
        {
          name: PROXY_GROUPS.YOUTUBE,
          icon: ICONS.youtube,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.NETFLIX,
          icon: ICONS.netflix,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.TIKTOK,
          icon: ICONS.tiktok,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.SPOTIFY,
          icon: ICONS.spotify,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.TELEGRAM,
          icon: ICONS.telegram,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.TELEGRAM_US,
          icon: ICONS.telegram,
          proxies: telegramDcProxies
        },
        {
          name: PROXY_GROUPS.TELEGRAM_EU,
          icon: ICONS.telegram,
          proxies: telegramDcProxies
        },
        {
          name: PROXY_GROUPS.TELEGRAM_SG,
          icon: ICONS.telegram,
          proxies: telegramDcProxies
        },
        {
          name: PROXY_GROUPS.TWITTER,
          icon: ICONS.twitter,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.WEIBO,
          icon: ICONS.weibo,
          includeAll: true,
          proxies: (ctx) => ctx.lists.defaultProxiesDirect
        },
        {
          name: PROXY_GROUPS.PIKPAK,
          icon: ICONS.pikpak,
          proxies: (ctx) => ctx.lists.defaultProxies
        },
        {
          name: PROXY_GROUPS.SOGOU_INPUT,
          icon: ICONS.sogouInput,
          proxies: () => ["DIRECT", "REJECT"]
        }
      ];
    }
  });

  // templates/proxy-group.ts
  function ensureNonEmptyNodeSource(nodeSource) {
    if (nodeSource["include-all"]) return nodeSource;
    if (nodeSource.proxies && nodeSource.proxies.length > 0) return nodeSource;
    return { ...nodeSource, proxies: ["DIRECT"] };
  }
  function normalizeNodeSource(candidates, includeAll = false) {
    const proxies = [];
    const nodeSource = {};
    for (const candidate of candidates) {
      if (typeof candidate === "string") {
        proxies.push(candidate);
        continue;
      }
      if (candidate.proxies) proxies.push(...candidate.proxies);
      if (candidate["include-all"]) nodeSource["include-all"] = true;
      if (candidate.filter !== void 0) nodeSource.filter = candidate.filter;
      if (candidate["exclude-filter"] !== void 0) {
        nodeSource["exclude-filter"] = candidate["exclude-filter"];
      }
    }
    if (includeAll) nodeSource["include-all"] = true;
    if (proxies.length > 0) nodeSource.proxies = proxies;
    return ensureNonEmptyNodeSource(nodeSource);
  }
  function buildGroupByType({
    name,
    icon,
    groupType,
    nodeSource
  }) {
    const source = normalizeNodeSource([nodeSource]);
    switch (groupType) {
      case 0:
        return { name, icon, type: "select", ...source };
      case 1:
        return {
          name,
          icon,
          type: "url-test",
          url: SPEEDTEST_URL,
          "expected-status": 204,
          interval: 300,
          tolerance: 50,
          lazy: true,
          ...source
        };
      case 2:
        return {
          name,
          icon,
          type: "load-balance",
          strategy: "sticky-sessions",
          url: SPEEDTEST_URL,
          "expected-status": 204,
          interval: 300,
          lazy: true,
          ...source
        };
      case 3:
        return {
          name,
          icon,
          type: "fallback",
          url: SPEEDTEST_URL,
          "expected-status": 204,
          interval: 300,
          lazy: true,
          ...source
        };
    }
  }
  function selectGroup(name, icon, candidates, includeAll = false, hidden = false) {
    return {
      name,
      icon,
      type: "select",
      ...hidden ? { hidden: true } : {},
      ...normalizeNodeSource(candidates, includeAll)
    };
  }
  function selectAllGroup(name, icon, excludeFilter) {
    return {
      name,
      icon,
      type: "select",
      "include-all": true,
      ...excludeFilter ? { "exclude-filter": excludeFilter } : {}
    };
  }
  function urlTestGroup(name, icon, candidates) {
    return {
      name,
      icon,
      type: "url-test",
      url: SPEEDTEST_URL,
      "expected-status": 204,
      ...normalizeNodeSource(candidates),
      interval: 300,
      tolerance: 50,
      lazy: true
    };
  }
  function fallbackGroup(name, icon, candidates) {
    return {
      name,
      icon,
      type: "fallback",
      url: SPEEDTEST_URL,
      "expected-status": 204,
      ...normalizeNodeSource(candidates),
      interval: 300,
      lazy: true
    };
  }
  var init_proxy_group = __esm({
    "templates/proxy-group.ts"() {
      "use strict";
      init_urls();
    }
  });

  // builders/proxy-groups.ts
  function buildManualGroup(ctx) {
    if (ctx.nodes.regionLayout.mode !== "grouped") return null;
    if (ctx.flags.regexFilter) {
      return selectAllGroup(
        PROXY_GROUPS.MANUAL,
        ICONS.manual,
        buildNodeExcludeFilter(ctx.nodes.tailscaleNodes)
      );
    }
    return selectGroup(PROXY_GROUPS.MANUAL, ICONS.manual, ctx.nodes.manualNames);
  }
  function buildFrontGroups(ctx) {
    return [
      selectGroup(PROXY_GROUPS.SELECT, ICONS.select, ctx.lists.defaultSelector),
      buildManualGroup(ctx),
      ctx.nodes.landing ? selectGroup(PROXY_GROUPS.FRONT_PROXY, ICONS.frontProxy, ctx.lists.frontProxySelector) : null,
      ...ctx.nodes.landingCountryNames.map(
        (country) => selectGroup(frontProxyCountryGroupName(country), countriesMeta[country].icon, [
          PROXY_GROUPS.FRONT_PROXY,
          ...ctx.lists.frontProxySelector
        ])
      ),
      ctx.nodes.landing ? selectGroup(
        PROXY_GROUPS.LANDING,
        ICONS.landing,
        ctx.nodes.landingNodes.map((node) => node.name)
      ) : null,
      ...ctx.nodes.landingCountryNames.map(
        (country) => selectGroup(
          landingCountryGroupName(country),
          countriesMeta[country].icon,
          ctx.nodes.landingCountryNodes[country].map((node) => node.name)
        )
      )
    ];
  }
  function buildServiceGroups(ctx) {
    return serviceGroups.map(
      (def) => selectGroup(def.name, def.icon, def.proxies(ctx), def.includeAll && ctx.flags.regexFilter)
    );
  }
  function buildTailGroups(ctx) {
    return [
      ctx.nodes.hasTailscale ? selectGroup(
        PROXY_GROUPS.TAILSCALE,
        ICONS.tailscale,
        ctx.nodes.tailscaleNodes.map((node) => node.name),
        false,
        true
      ) : null,
      selectGroup(
        PROXY_GROUPS.AD_BLOCK,
        ICONS.adBlock,
        ["REJECT", "REJECT-DROP", "PASS", "DIRECT"],
        false,
        ctx.flags.adblockSource === 0
      ),
      selectGroup(PROXY_GROUPS.FINAL, ICONS.final, [PROXY_GROUPS.SELECT, "DIRECT"]),
      urlTestGroup(PROXY_GROUPS.AUTO, ICONS.auto, ctx.lists.defaultFallback),
      fallbackGroup(PROXY_GROUPS.FALLBACK, ICONS.fallback, ctx.lists.defaultFallback)
    ];
  }
  function buildRegionGroups(ctx) {
    const { flags, nodes } = ctx;
    const hasLowCost = nodes.lowCostNodes.length > 0 || flags.regexFilter;
    const regionExcludeFilter = buildNodeExcludeFilter([
      ...nodes.landingNodes,
      ...nodes.tailscaleNodes
    ]);
    const lowCostGroup = hasLowCost ? buildGroupByType({
      name: PROXY_GROUPS.LOW_COST,
      icon: ICONS.lowCost,
      groupType: flags.groupType,
      nodeSource: !flags.regexFilter ? { proxies: nodes.lowCostNodes.map((node) => node.name) } : {
        "include-all": true,
        filter: LOW_COST_NODE_MATCHER.pattern,
        ...regionExcludeFilter ? { "exclude-filter": regionExcludeFilter } : {}
      }
    }) : null;
    const countryGroups = nodes.regionLayout.groupedCountries.map((country) => {
      const meta = countriesMeta[country];
      const excludeFilter = combineExcludeFilters(meta.excludePattern, regionExcludeFilter);
      const nodeSource = flags.regexFilter ? {
        "include-all": true,
        filter: meta.pattern,
        ...excludeFilter ? { "exclude-filter": excludeFilter } : {}
      } : { proxies: nodes.countryNodes[country].map((node) => node.name) };
      return buildGroupByType({
        name: countryGroupName(country),
        icon: meta.icon,
        groupType: flags.groupType,
        nodeSource
      });
    });
    return [lowCostGroup, ...countryGroups];
  }
  function buildProxyGroups(ctx) {
    const groups = [
      ...buildFrontGroups(ctx),
      ...buildServiceGroups(ctx),
      ...buildTailGroups(ctx),
      ...buildRegionGroups(ctx)
    ];
    return groups.filter(isNotNull);
  }
  var init_proxy_groups = __esm({
    "builders/proxy-groups.ts"() {
      "use strict";
      init_countries();
      init_group_names();
      init_icons();
      init_low_cost();
      init_service_groups();
      init_proxy_group();
      init_common();
      init_regex();
    }
  });

  // main.ts
  var require_main = __commonJS({
    "main.ts"() {
      init_parse();
      init_classify();
      init_base_lists();
      init_assemble();
      init_proxy_groups();
      function readRawArgs() {
        try {
          return $arguments;
        } catch {
          return {};
        }
      }
      function main(config) {
        if (!Array.isArray(config.proxies)) {
          throw new Error("[powerfullz 的覆写脚本] 错误：Clash 配置中缺少有效的 proxies 字段");
        }
        const flags = buildFeatureFlags(readRawArgs());
        const nodes = analyzeNodes(config.proxies, flags.countryThreshold);
        const lists = buildBaseLists({
          landing: nodes.landing,
          landingNodes: nodes.landingNodes,
          landingCountryNames: nodes.landingCountryNames,
          lowCostNodes: nodes.lowCostNodes,
          nonLandingNodes: nodes.nonLandingNodes,
          tailscaleNodes: nodes.tailscaleNodes,
          regexFilter: flags.regexFilter,
          regions: nodes.regionLayout
        });
        const proxyGroups = buildProxyGroups({ flags, nodes, lists });
        return assembleConfig(config, { flags, nodes, proxyGroups });
      }
      globalThis.main = main;
    }
  });
  require_main();
})();
