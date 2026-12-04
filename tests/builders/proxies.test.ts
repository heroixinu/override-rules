import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildProxies } from "../../builders/proxies";
import type { ProxyNode } from "../../types/proxy";

function createProxies(): ProxyNode[] {
    return [
        { name: "HK01", udp: true },
        { name: "SG01" },
        { name: "JP01", udp: false },
    ];
}

describe("buildProxies", () => {
    it("udp=0 强制关闭且保留原节点", () => {
        const input = createProxies();
        const result = buildProxies(input, 0);
        assert.ok(result.every((node) => node.udp === false));
        assert.deepEqual(input, createProxies());
    });

    it("udp=1 保留原始配置", () => {
        const input = createProxies();
        assert.deepEqual(buildProxies(input, 1), input);
    });

    it("udp=2 强制开启且保留原节点", () => {
        const input = createProxies();
        const result = buildProxies(input, 2);
        assert.ok(result.every((node) => node.udp === true));
        assert.deepEqual(input, createProxies());
    });
});
