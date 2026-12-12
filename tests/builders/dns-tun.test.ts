import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDns } from "../../builders/dns";
import { buildTunConfig } from "../../builders/tun";
import { FAKE_IP_FILTER } from "../../data/dns";

describe("buildDns", () => {
    it("fake-ip 模式包含 fake-ip-filter", () => {
        const dns = buildDns({ fakeIPEnabled: true, dnsIpv6Enabled: false });
        assert.equal(dns["enhanced-mode"], "fake-ip");
        assert.ok(Array.isArray(dns["fake-ip-filter"]));
        assert.ok(dns["fake-ip-filter"]?.length);
    });

    it("redir-host 模式不含 fake-ip-filter", () => {
        const dns = buildDns({ fakeIPEnabled: false, dnsIpv6Enabled: false });
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns["fake-ip-filter"], undefined);
    });

    it("继承上游 nameserver-policy 与 fake-ip-filter", () => {
        const dns = buildDns({
            fakeIPEnabled: true,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "fake-ip",
                nameserver: [],
                fallback: [],
                "nameserver-policy": { "geosite:cn": ["223.5.5.5"] },
                "fake-ip-filter": ["+.example.org"],
            },
        });
        assert.deepEqual(dns["nameserver-policy"], { "geosite:cn": ["223.5.5.5"] });
        assert.ok(dns["fake-ip-filter"]?.includes("+.example.org"));
    });

    it("继承上游 proxy-server-nameserver 并去重", () => {
        const dns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                nameserver: [],
                fallback: [],
                "proxy-server-nameserver": [
                    "223.5.5.5",
                    "223.5.5.5",
                    "https://dns.example/dns-query",
                ],
            },
        });

        assert.deepEqual(dns["proxy-server-nameserver"], [
            "223.5.5.5",
            "https://dns.example/dns-query",
        ]);
    });

    it("继承上游 listen，保证本地 proxy-server-nameserver 可用", () => {
        const dns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                listen: "0.0.0.0:1053",
                nameserver: [],
                fallback: [],
                "proxy-server-nameserver": ["127.0.0.1:1053"],
            },
        });

        assert.equal(dns.listen, "0.0.0.0:1053");
    });

    it("忽略格式错误或为空的上游 listen", () => {
        const dns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                listen: "",
                nameserver: [],
                fallback: [],
            },
        });

        assert.equal(dns.listen, undefined);
    });

    it("脚本控制字段优先级高于上游", () => {
        const dns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: true,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "fake-ip",
                nameserver: [],
                fallback: [],
            },
        });
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns.ipv6, true);
    });

    it("默认 DNS 启用 arc 缓存且使用国内公共 DNS 与走故障转移的 DoH/DoT 回退", () => {
        const dns = buildDns({ fakeIPEnabled: false, dnsIpv6Enabled: false });
        assert.equal(dns["cache-algorithm"], "arc");
        assert.ok(!dns.nameserver.includes("system"));
        assert.ok(dns.fallback.includes("https://1.1.1.1/dns-query#故障转移"));
        assert.ok(dns.fallback.includes("tls://8.8.8.8:853#故障转移"));
        assert.ok(dns.fallback.includes("https://8.8.8.8/dns-query#故障转移"));
    });

    it("FAKE_IP_FILTER 拼写正确且无重复或已失效域名", () => {
        assert.ok(FAKE_IP_FILTER.includes("dlg.io.mi.com"));
        assert.ok(!FAKE_IP_FILTER.includes("dig.io.mi.com"));
        assert.ok(!FAKE_IP_FILTER.includes("*.xiami.com"));
        assert.equal(new Set(FAKE_IP_FILTER).size, FAKE_IP_FILTER.length);
    });
});

describe("buildTunConfig", () => {
    it("无 Tailscale 时排除 Tailscale 地址段", () => {
        const tun = buildTunConfig(true, false);
        assert.deepEqual(tun["route-exclude-address"], [
            "100.64.0.0/10",
            "fd7a:115c:a1e0::/48",
            "192.168.0.0/16",
        ]);
    });

    it("有 Tailscale 时不排除 Tailscale 地址段", () => {
        const tun = buildTunConfig(true, true);
        assert.deepEqual(tun["route-exclude-address"], ["192.168.0.0/16"]);
    });

    it("保留设备名与 MTU", () => {
        const tun = buildTunConfig(false, false);
        assert.equal(tun.device, "mihomo");
        assert.equal(tun.mtu, 9000);
        assert.equal(tun.enable, false);
    });
});
