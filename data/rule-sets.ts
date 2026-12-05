/**
 * Rule Provider（外部规则集）注册表。
 *
 * 规则集名称同时作为 `rules` 中 `RULE-SET,<name>,<target>` 的键，
 * 通过 `RuleSetKey` 类型约束，改名时 `builders/rules.ts` 会在编译期报错，避免静默失效。
 */

import { CDN_URL } from "./urls";
import type { RuleProvider } from "../types/clash";

export const ruleSets = {
    ADBlock: {
        type: "http",
        behavior: "domain",
        format: "mrs",
        interval: 86400,
        url: `${CDN_URL}/gh/217heidai/adblockfilters@dist/adblockmihomolite.mrs`,
        path: "./ruleset/ADBlock-217heidai.mrs",
    },
    SogouInput: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: "https://ruleset.skk.moe/Clash/non_ip/sogouinput.txt",
        path: "./ruleset/SogouInput.txt",
    },
    StaticResources: {
        type: "http",
        behavior: "domain",
        format: "text",
        interval: 86400,
        url: "https://ruleset.skk.moe/Clash/domainset/cdn.txt",
        path: "./ruleset/StaticResources.txt",
    },
    CDNResources: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: "https://ruleset.skk.moe/Clash/non_ip/cdn.txt",
        path: "./ruleset/CDNResources.txt",
    },
    TikTok: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/TikTok.list`,
        path: "./ruleset/TikTok.list",
    },
    SteamFix: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/SteamFix.list`,
        path: "./ruleset/SteamFix.list",
    },
    AdditionalFilter: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/AdditionalFilter.list`,
        path: "./ruleset/AdditionalFilter.list",
    },
    AdditionalCDNResources: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/AdditionalCDNResources.list`,
        path: "./ruleset/AdditionalCDNResources.list",
    },
    Weibo: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/Weibo.list`,
        path: "./ruleset/Weibo.list",
    },
    AIServices: {
        type: "http",
        behavior: "classical",
        format: "yaml",
        interval: 86400,
        url: `${CDN_URL}/gh/VPSDance/ai-proxy-rules@main/rules/clash/global.yaml`,
        path: "./ruleset/AIServices.yaml",
    },
    BlockHttpDNS: {
        type: "http",
        behavior: "classical",
        format: "yaml",
        interval: 86400,
        url: `${CDN_URL}/gh/blackmatrix7/ios_rule_script@master/rule/Clash/BlockHttpDNS/BlockHttpDNS.yaml`,
        path: "./ruleset/BlockHttpDNS.yaml",
    },
    VoWiFi: {
        type: "http",
        behavior: "classical",
        format: "text",
        interval: 86400,
        url: `${CDN_URL}/gh/heroixinu/override-rules@main/ruleset/VoWiFi.list`,
        path: "./ruleset/VoWiFi.list",
    },
} satisfies Record<string, RuleProvider>;

/** `ADBlock` 的替代下载源（1=adrules.top，3=AWAvenue；2 使用 `ruleSets.ADBlock`）。 */
export const adblockAlternatives = {
    1: {
        type: "http",
        behavior: "domain",
        format: "mrs",
        interval: 86400,
        url: "https://adrules.top/adrules-mihomo.mrs",
        path: "./ruleset/ADBlock-ADRules.mrs",
    },
    3: {
        type: "http",
        behavior: "domain",
        format: "mrs",
        interval: 86400,
        url: `${CDN_URL}/gh/TG-Twilight/AWAvenue-Ads-Rule@main/Filters/AWAvenue-Ads-Rule-Clash.mrs`,
        path: "./ruleset/ADBlock-AWAvenue.mrs",
    },
} satisfies Record<1 | 3, RuleProvider>;

/** 所有合法的规则集名称。 */
export type RuleSetKey = keyof typeof ruleSets;

/**
 * 生成一条 `RULE-SET` 规则。
 * @param key - 规则集名称，必须是已注册的 `RuleSetKey`
 * @param target - 命中的目标策略组或动作（DIRECT/REJECT 等）
 * @param noResolve - 是否附加 `no-resolve`（用于包含 IP 规则的混合规则集，避免提前触发 DNS 解析）
 */
export function ruleSet(key: RuleSetKey, target: string, noResolve = false): string {
    return noResolve ? `RULE-SET,${key},${target},no-resolve` : `RULE-SET,${key},${target}`;
}
