import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildProxies } from "../../builders/proxies";
import { PROXY_GROUPS } from "../../data/group-names";
import type { ProxyNode } from "../../types/proxy";

function createProxies(): ProxyNode[] {
    return [{ name: "HK01", udp: true }, { name: "SG01" }, { name: "JP01", udp: false }];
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

    it("按地区改写落地节点 dialer-proxy，保留未识别地区与普通节点且不修改原输入", () => {
        const usLanding: ProxyNode = {
            name: "US.ZGO.中转",
            "dialer-proxy": PROXY_GROUPS.FRONT_PROXY,
        };
        const deLanding: ProxyNode = {
            name: "DE.Saltyfish.fra.中转",
            "dialer-proxy": PROXY_GROUPS.FRONT_PROXY,
        };
        const unknownLanding: ProxyNode = {
            name: "落地A",
            "dialer-proxy": PROXY_GROUPS.FRONT_PROXY,
        };
        const normalNode: ProxyNode = { name: "HK01" };
        const input = [usLanding, deLanding, unknownLanding, normalNode];
        const snapshot = structuredClone(input);

        const result = buildProxies(input, 1, {
            美国: [usLanding],
            德国: [deLanding],
            HK01: [normalNode],
        });

        assert.equal(result[0]["dialer-proxy"], "美国前置");
        assert.equal(result[1]["dialer-proxy"], "德国前置");
        assert.equal(result[2]["dialer-proxy"], PROXY_GROUPS.FRONT_PROXY);
        assert.equal("dialer-proxy" in result[3], false);
        assert.equal(result[2], unknownLanding);
        assert.equal(result[3], normalNode);
        assert.deepEqual(input, snapshot);
    });

    it("forceUDP 为 0 / 1 / 2 时均与 dialer-proxy 改写同时生效", () => {
        const usLanding: ProxyNode = {
            name: "US.ZGO.中转",
            udp: true,
            "dialer-proxy": PROXY_GROUPS.FRONT_PROXY,
        };
        const input = [usLanding];

        const udpOff = buildProxies(input, 0, { 美国: [usLanding] });
        assert.equal(udpOff[0].udp, false);
        assert.equal(udpOff[0]["dialer-proxy"], "美国前置");

        const udpKeep = buildProxies(input, 1, { 美国: [usLanding] });
        assert.equal(udpKeep[0].udp, true);
        assert.equal(udpKeep[0]["dialer-proxy"], "美国前置");

        const udpOn = buildProxies(
            [{ name: "US.ZGO.中转", udp: false, "dialer-proxy": PROXY_GROUPS.FRONT_PROXY }],
            2,
            { 美国: [usLanding] }
        );
        assert.equal(udpOn[0].udp, true);
        assert.equal(udpOn[0]["dialer-proxy"], "美国前置");

        assert.equal(usLanding.udp, true);
        assert.equal(usLanding["dialer-proxy"], PROXY_GROUPS.FRONT_PROXY);
    });
});
