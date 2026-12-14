import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildRules } from "../../builders/rules";
import { ruleSets } from "../../data/rule-sets";

describe("buildRules", () => {
    it("本 Fork 不会全局阻断 UDP/443（quic 参数仅保留兼容）", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(!rules.some((rule) => rule.includes("DST-PORT,443")));
    });

    it("启用 quic 时不插入拦截规则", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(!rules.some((rule) => rule.includes("DST-PORT,443")));
    });

    it("Tailscale 存在时生成对应分流规则", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: true,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(rules.includes("IP-CIDR,100.64.0.0/10,Tailscale,no-resolve"));
        assert.ok(rules.includes("IP-CIDR6,fd7a:115c:a1e0::/48,Tailscale,no-resolve"));
        assert.ok(!rules.includes("IP-CIDR,fd7a:115c:a1e0::/48,Tailscale,no-resolve"));
        assert.ok(rules.includes("DOMAIN-SUFFIX,ts.net,Tailscale"));
    });

    it("Tailscale 不存在时不生成对应分流规则", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(!rules.some((rule) => rule.includes("Tailscale")));
    });

    it("所有引用的规则集均已注册", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: true,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        for (const rule of rules) {
            if (!rule.startsWith("RULE-SET,")) continue;
            const key = rule.split(",")[1];
            assert.ok(key in ruleSets, `未注册的规则集: ${key}`);
        }
    });

    it("谷歌中国优先于国内及通用谷歌规则，保留广告过滤优先级", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const download = rules.indexOf("DOMAIN,dl.google.com,谷歌中国");
        const googleapis = rules.indexOf("DOMAIN-SUFFIX,googleapis.cn,谷歌中国");
        const xn = rules.indexOf("DOMAIN-SUFFIX,xn--ngstr-lra8j.com,谷歌中国");
        const googleAtCn = rules.indexOf("GEOSITE,google@cn,谷歌中国");
        const googleCn = rules.indexOf("GEOSITE,google-cn,谷歌中国");
        const cn = rules.indexOf("GEOSITE,cn,DIRECT");
        const staticIdx = rules.findIndex((rule) => rule.startsWith("RULE-SET,StaticResources,"));
        const google = rules.indexOf("GEOSITE,google,谷歌服务");
        const adFilter = rules.indexOf("RULE-SET,AdditionalFilter,广告拦截");

        assert.ok(download >= 0);
        assert.equal(download + 1, googleapis);
        assert.equal(googleapis + 1, xn);
        assert.equal(xn + 1, googleAtCn);
        assert.equal(googleAtCn + 1, googleCn);
        assert.ok(download > adFilter);
        assert.ok(googleCn < cn);
        assert.ok(googleCn < staticIdx);
        assert.ok(googleCn < google);
    });

    it("静态资源规则位于海外专属服务组之后、GFW 规则之前", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const staticIdx = rules.indexOf("RULE-SET,StaticResources,静态资源");
        const cdnIdx = rules.indexOf("RULE-SET,CDNResources,静态资源");
        const additionalCdnIdx = rules.indexOf("RULE-SET,AdditionalCDNResources,静态资源");
        const ai = rules.indexOf("GEOSITE,category-ai-!cn,AI服务");
        const github = rules.indexOf("GEOSITE,github,Github");
        const google = rules.indexOf("GEOSITE,google,谷歌服务");
        const gfw = rules.indexOf("GEOSITE,gfw,选择代理");

        assert.ok(staticIdx > ai && staticIdx > github && staticIdx > google);
        assert.equal(staticIdx + 1, cdnIdx);
        assert.equal(cdnIdx + 1, additionalCdnIdx);
        assert.ok(additionalCdnIdx < gfw);
    });

    it("游戏服务规则位于 Steam 与 Xbox 之后，开发者服务规则位于 cn 与 Github 之后", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const cn = rules.indexOf("GEOSITE,cn,DIRECT");
        const xbox = rules.indexOf("GEOSITE,xbox,Xbox");
        const github = rules.indexOf("GEOSITE,github,Github");
        const dev = rules.indexOf("GEOSITE,category-dev,开发者服务");
        const steam = rules.indexOf("GEOSITE,steam,选择代理");
        const games = rules.indexOf("GEOSITE,category-games,游戏服务");

        assert.ok(dev > cn && dev > github);
        assert.ok(games > xbox && games > steam);
    });

    it("GEOSITE,private 位于 GEOIP,private 之前，BlockHttpDNS、VoWiFi 与 AIServices 附带 no-resolve", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: true,
        });
        const geoSitePrivate = rules.indexOf("GEOSITE,private,DIRECT");
        const geoIpPrivate = rules.indexOf("GEOIP,private,DIRECT,no-resolve");
        const ntpDirect = rules.indexOf("AND,((NETWORK,udp),(DST-PORT,123)),DIRECT");
        const openCode = rules.indexOf("DOMAIN-SUFFIX,opencode.ai,OpenCode");

        assert.ok(geoSitePrivate >= 0);
        assert.equal(geoSitePrivate + 1, geoIpPrivate);
        assert.equal(geoIpPrivate + 1, ntpDirect);
        assert.equal(ntpDirect + 1, openCode);
        assert.ok(rules.includes("RULE-SET,BlockHttpDNS,HTTPDNS,no-resolve"));
        assert.ok(!rules.includes("RULE-SET,BlockHttpDNS,HTTPDNS"));
        assert.ok(rules.includes("RULE-SET,VoWiFi,VoWiFi/WiFi Calling,no-resolve"));
        assert.ok(!rules.includes("RULE-SET,VoWiFi,VoWiFi/WiFi Calling"));
        assert.ok(rules.includes("RULE-SET,AIServices,AI服务,no-resolve"));
        assert.ok(!rules.includes("RULE-SET,AIServices,AI服务"));
    });

    it("Bilibili 与 Weibo 规则优先于通用 cn 直连且位于广告过滤之后", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const adFilter = rules.indexOf("RULE-SET,AdditionalFilter,广告拦截");
        const bilibili = rules.indexOf("GEOSITE,bilibili,哔哩哔哩");
        const weibo = rules.indexOf("RULE-SET,Weibo,新浪微博");
        const cn = rules.indexOf("GEOSITE,cn,DIRECT");

        assert.ok(adFilter >= 0 && bilibili > adFilter && weibo > adFilter);
        assert.ok(bilibili < cn && weibo < cn);
    });

    it("迅雷使用内置 GeoSite，优先于 PT/BT、国内直连与静态资源", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const xunlei = rules.indexOf("GEOSITE,xunlei,迅雷");
        const adFilter = rules.indexOf("RULE-SET,AdditionalFilter,广告拦截");
        assert.ok(adFilter >= 0 && xunlei > adFilter);
        for (const rule of [
            "GEOSITE,category-pt,PT/BT/Tracker",
            "GEOSITE,category-public-tracker,PT/BT/Tracker",
            "GEOSITE,cn,DIRECT",
            "RULE-SET,StaticResources,静态资源",
            "GEOIP,cn,DIRECT",
        ]) {
            assert.ok(rules.indexOf(rule) > xunlei, rule);
        }
        assert.equal(rules.filter((rule) => rule.endsWith(",迅雷")).length, 1);
    });

    it("Telegram DC 规则位于 GEOSITE 与 GEOIP 之间，且保持 CIDR → CIDR6 → ASN 顺序", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const geoSiteIdx = rules.indexOf("GEOSITE,telegram,Telegram");
        const geoIpIdx = rules.indexOf("GEOIP,telegram,Telegram,no-resolve");
        assert.ok(geoSiteIdx >= 0);
        assert.equal(geoIpIdx - geoSiteIdx, 26);

        const dcRules = rules.slice(geoSiteIdx + 1, geoIpIdx);
        assert.equal(dcRules.length, 25);
        const dcTargets = new Set(["Telegram-美", "Telegram-欧", "Telegram-新"]);
        for (const rule of dcRules) {
            const parts = rule.split(",");
            assert.ok(dcTargets.has(parts[2] ?? ""), rule);
            assert.equal(parts[3], "no-resolve", rule);
        }

        const prefixes = dcRules.map((rule) => rule.split(",")[0]);
        assert.deepEqual(prefixes.slice(0, 15), Array(15).fill("IP-CIDR"));
        assert.deepEqual(prefixes.slice(15, 20), Array(5).fill("IP-CIDR6"));
        assert.deepEqual(prefixes.slice(20), Array(5).fill("IP-ASN"));

        assert.ok(dcRules.includes("IP-CIDR,5.28.192.0/21,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR,196.55.216.167/32,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR,139.59.210.98/32,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR,91.108.12.0/22,Telegram-美,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR,91.108.4.0/22,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR,91.108.16.0/21,Telegram-新,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR6,2001:b28:f23d::/48,Telegram-美,no-resolve"));
        assert.ok(dcRules.includes("IP-CIDR6,2a0a:f280::/32,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-ASN,62041,Telegram-欧,no-resolve"));
        assert.ok(dcRules.includes("IP-ASN,62014,Telegram-新,no-resolve"));
        assert.ok(dcRules.includes("IP-ASN,59930,Telegram-美,no-resolve"));

        assert.ok(!rules.some((rule) => rule.startsWith("PROCESS-NAME,Telegram")));
        assert.ok(!rules.some((rule) => rule.includes("2a0a:f280:203::/48")));
    });

    it("VoWiFi 规则紧跟 UDP 500/4500 端口规则，位于 private 之后且优先于 cn 直连", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const geoIpPrivate = rules.indexOf("GEOIP,private,DIRECT,no-resolve");
        const vowifiRuleSet = rules.indexOf("RULE-SET,VoWiFi,VoWiFi/WiFi Calling,no-resolve");
        const udp500 = rules.indexOf("AND,((NETWORK,udp),(DST-PORT,500)),VoWiFi/WiFi Calling");
        const udp4500 = rules.indexOf("AND,((NETWORK,udp),(DST-PORT,4500)),VoWiFi/WiFi Calling");
        const cn = rules.indexOf("GEOSITE,cn,DIRECT");

        assert.ok(vowifiRuleSet > geoIpPrivate);
        assert.equal(vowifiRuleSet + 1, udp500);
        assert.equal(udp500 + 1, udp4500);
        assert.ok(udp4500 < cn);
    });

    it("以 MATCH 收尾", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.equal(rules.at(-1), "MATCH,Final");
    });
});
