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
        assert.ok(!rules.some((rule) => rule.startsWith("AND,")));
    });

    it("启用 quic 时不插入拦截规则", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(!rules.some((rule) => rule.startsWith("AND,")));
    });

    it("Tailscale 存在时生成对应分流规则", () => {
        const rules = buildRules({
            quicEnabled: true,
            hasTailscale: true,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(rules.includes("IP-CIDR,100.64.0.0/10,Tailscale,no-resolve"));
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
        const index = rules.indexOf("GEOSITE,google@cn,谷歌中国");
        const download = rules.indexOf("DOMAIN,dl.google.com,谷歌中国");
        assert.ok(download >= 0);
        assert.equal(download + 1, index);
        assert.ok(download > rules.indexOf("RULE-SET,AdditionalFilter,广告拦截"));
        assert.ok(index > rules.findIndex((rule) => rule.startsWith("RULE-SET,AdditionalFilter,")));
        assert.ok(index < rules.indexOf("GEOSITE,cn,DIRECT"));
        assert.ok(index < rules.findIndex((rule) => rule.startsWith("RULE-SET,StaticResources,")));
        assert.ok(index < rules.indexOf("GEOSITE,google,谷歌服务"));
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
