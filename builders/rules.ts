/**
 * 路由规则构建：保留本 Fork 的规则和优先级；上游 2.9.x 的声明式 Rule Provider 类型检查仍生效。
 * 特别保留：OpenCode 优先匹配、VoWiFi 分流、国内直连、不全局阻断 UDP/443。
 */
import { PROXY_GROUPS } from "../data/group-names";
import { ruleSet } from "../data/rule-sets";
import { isNotNull } from "../utils/common";
import type { AdblockSource } from "../types/args";

export interface BuildRulesInput {
    quicEnabled: boolean;
    hasTailscale: boolean;
    adblockSource: AdblockSource;
    aiServicesEnabled: boolean;
}

/**
 * Telegram 按 DC（数据中心）分流规则：严格保持「IP-CIDR → IP-CIDR6 → IP-ASN」顺序，
 * 避免宽泛 ASN 映射提前吞掉更具体的官方 CIDR 子网；全部附带 `no-resolve` 防止提前解析 DNS。
 */
const TELEGRAM_DC_RULES: readonly string[] = [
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
    `IP-ASN,211157,${PROXY_GROUPS.TELEGRAM_EU},no-resolve`,
];

export function buildRules({
    quicEnabled: _quicEnabled,
    hasTailscale,
    adblockSource,
    aiServicesEnabled,
}: BuildRulesInput): string[] {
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
        `MATCH,${PROXY_GROUPS.FINAL}`,
    ].filter(isNotNull);
}
