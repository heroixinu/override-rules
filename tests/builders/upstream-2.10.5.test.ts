import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildFeatureFlags } from "../../args/parse";
import { analyzeNodes } from "../../analysis/classify";
import { assembleConfig } from "../../builders/assemble";
import { ruleSets } from "../../data/rule-sets";
import type { ScriptArgs } from "../../types/args";
import type { ProxyNode } from "../../types/proxy";

function run(args: ScriptArgs, proxies: ProxyNode[]) {
    const flags = buildFeatureFlags(args);
    const nodes = analyzeNodes(proxies, flags.countryThreshold);
    return assembleConfig({ proxies }, { flags, nodes, proxyGroups: [] });
}

describe("上游 2.10.5 合并回归", () => {
    it("UDP 覆写保留默认值且不修改原节点", () => {
        const proxies: ProxyNode[] = [];
        proxies.push({ name: "A", udp: true });
        proxies.push({ name: "B", udp: false });
        proxies.push({ name: "C" });
        const original = proxies.map((node) => ({ ...node }));
        const disabled = original.map((node) => ({ ...node, udp: false }));
        const enabled = original.map((node) => ({ ...node, udp: true }));

        assert.deepEqual(run({}, proxies).proxies, original);
        assert.deepEqual(run({ udp: "1" }, proxies).proxies, original);
        assert.deepEqual(run({ udp: "0" }, proxies).proxies, disabled);
        assert.deepEqual(run({ udp: "2" }, proxies).proxies, enabled);
        assert.deepEqual(proxies, original);
    });

    it("AI 补充规则与 provider 同步启用", () => {
        const proxies = [{ name: "A" }];
        const disabled = run({}, proxies);
        const enabled = run({ aiservices: "true" }, proxies);
        const aiRule = "RULE-SET,AIServices,AI服务,no-resolve";

        assert.equal(disabled["rule-providers"]?.AIServices, undefined);
        assert.ok(!disabled.rules?.includes(aiRule));
        assert.equal(enabled["rule-providers"]?.AIServices, ruleSets.AIServices);

        const rules = enabled.rules ?? [];
        const index = rules.indexOf(aiRule);
        assert.ok(index > rules.indexOf("GEOSITE,category-ai-!cn,AI服务"));
        assert.ok(index > rules.indexOf("DOMAIN-SUFFIX,opencode.ai,OpenCode"));
        assert.ok(index > rules.indexOf("GEOSITE,google@cn,谷歌中国"));
        assert.ok(index < rules.indexOf("GEOSITE,google,谷歌服务"));

        const previousRules = rules.filter((rule) => rule !== aiRule);
        assert.deepEqual(previousRules, disabled.rules);
    });

    it("AI 与 BlockHttpDNS 规则集的 URL 使用 CDN 且不重复拼接协议", () => {
        for (const provider of [ruleSets.AIServices, ruleSets.BlockHttpDNS]) {
            assert.ok(provider.url.startsWith("https://cdn.jsdelivr.net/gh/"));
        }
        for (const provider of Object.values(ruleSets)) {
            assert.ok(!provider.url.includes("https://https://"));
        }
    });
});
