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

export function buildRules({
    quicEnabled: _quicEnabled,
    hasTailscale,
    adblockSource,
    aiServicesEnabled,
}: BuildRulesInput): string[] {
    return [
        hasTailscale ? `IP-CIDR,100.64.0.0/10,${PROXY_GROUPS.TAILSCALE},no-resolve` : null,
        hasTailscale ? `IP-CIDR,fd7a:115c:a1e0::/48,${PROXY_GROUPS.TAILSCALE},no-resolve` : null,
        hasTailscale ? `DOMAIN-SUFFIX,ts.net,${PROXY_GROUPS.TAILSCALE}` : null,
        `GEOSITE,private,DIRECT`,
        `GEOIP,private,DIRECT,no-resolve`,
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
