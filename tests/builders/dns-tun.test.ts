import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDns } from "../../builders/dns";
import { buildTunConfig } from "../../builders/tun";
import {
    DEFAULT_BOOTSTRAP_DNS,
    DEFAULT_FALLBACK_DNS,
    DEFAULT_NAMESERVERS,
    FAKE_IP_FILTER,
    TAILSCALE_MAGIC_DNS,
} from "../../data/dns";

describe("buildDns", () => {
    it("fake-ip 模式包含 fake-ip-filter 且不依赖 fallback 或故障转移", () => {
        const dns = buildDns({ fakeIPEnabled: true, dnsIpv6Enabled: false });
        assert.equal(dns["enhanced-mode"], "fake-ip");
        assert.equal(dns["fake-ip-range"], "198.18.0.1/16");
        assert.equal(dns["fake-ip-filter-mode"], "blacklist");
        assert.equal(dns["respect-rules"], false);
        assert.equal("fallback" in dns, false);
        assert.equal("fallback-filter" in dns, false);
        assert.equal(dns["nameserver-policy"], undefined);
        assert.ok(Array.isArray(dns["fake-ip-filter"]));
        assert.ok(dns["fake-ip-filter"]?.length);

        const tailscaleDns = buildDns({
            fakeIPEnabled: true,
            dnsIpv6Enabled: false,
            hasTailscale: true,
        });
        assert.deepEqual(tailscaleDns["nameserver-policy"]?.["+.ts.net"], [TAILSCALE_MAGIC_DNS]);
        assert.equal("fallback" in tailscaleDns, false);
    });

    it("redir-host 模式不含 fake-ip-filter", () => {
        const dns = buildDns({ fakeIPEnabled: false, dnsIpv6Enabled: false });
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns["fake-ip-filter"], undefined);
    });

    it("fake-ip 与 redir-host 均正确继承上游 nameserver-policy 与 fake-ip-filter", () => {
        const fakeIpDns = buildDns({
            fakeIPEnabled: true,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "fake-ip",
                nameserver: [],
                fallback: [],
                "nameserver-policy": { "+.example.org": ["223.5.5.5"] },
                "fake-ip-filter": ["+.example.org"],
            },
        });
        assert.deepEqual(fakeIpDns["nameserver-policy"], { "+.example.org": ["223.5.5.5"] });
        assert.ok(fakeIpDns["fake-ip-filter"]?.includes("+.example.org"));

        const redirDns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                nameserver: [],
                fallback: [],
                "nameserver-policy": { "+.example.org": ["223.5.5.5"] },
                "fake-ip-filter": ["+.example.org"],
            },
        });
        assert.deepEqual(redirDns["nameserver-policy"]?.["+.example.org"], ["223.5.5.5"]);
        assert.deepEqual(
            redirDns["nameserver-policy"]?.["geosite:geolocation-!cn,gfw"],
            DEFAULT_FALLBACK_DNS
        );
        assert.ok(redirDns["fake-ip-filter"]?.includes("+.example.org"));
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
                    ...DEFAULT_NAMESERVERS,
                    "223.5.5.5",
                    "223.5.5.5",
                    "https://dns.example/dns-query",
                ],
            },
        });

        assert.deepEqual(dns["proxy-server-nameserver"], [
            ...DEFAULT_NAMESERVERS,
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

    it("默认 DNS 启用 arc、纯 IP DoH、分流策略、fallback-filter 及 Tailscale MagicDNS", () => {
        const dns = buildDns({ fakeIPEnabled: false, dnsIpv6Enabled: false });
        assert.equal(dns["cache-algorithm"], "arc");
        assert.equal(dns["use-hosts"], true);
        assert.deepEqual(dns["default-nameserver"], DEFAULT_BOOTSTRAP_DNS);
        assert.deepEqual(dns.nameserver, DEFAULT_NAMESERVERS);
        assert.deepEqual(dns["proxy-server-nameserver"], DEFAULT_NAMESERVERS);
        assert.deepEqual(dns["direct-nameserver"], DEFAULT_NAMESERVERS);
        for (const server of [...dns.nameserver, ...(dns["proxy-server-nameserver"] ?? [])]) {
            assert.ok(!server.includes("#"), server);
        }
        assert.equal(dns["direct-nameserver-follow-policy"], false);
        assert.deepEqual(dns.fallback, [
            "https://1.1.1.1/dns-query#故障转移",
            "https://8.8.8.8/dns-query#故障转移",
        ]);
        assert.deepEqual(dns["nameserver-policy"]?.["dl.google.com"], DEFAULT_FALLBACK_DNS);
        assert.deepEqual(
            dns["nameserver-policy"]?.["geosite:google-cn,google@cn"],
            DEFAULT_FALLBACK_DNS
        );
        assert.deepEqual(
            dns["nameserver-policy"]?.["geosite:private,cn,apple@cn,microsoft@cn,steam@cn"],
            DEFAULT_NAMESERVERS
        );
        assert.deepEqual(
            dns["nameserver-policy"]?.["geosite:geolocation-!cn,gfw"],
            DEFAULT_FALLBACK_DNS
        );
        assert.equal(dns["nameserver-policy"]?.["+.ts.net"], undefined);
        assert.equal(dns["fallback-filter"]?.geoip, true);
        assert.equal(dns["fallback-filter"]?.["geoip-code"], "CN");
        assert.equal(dns["fallback-filter"]?.geosite, undefined);
        assert.ok(dns["fallback-filter"]?.ipcidr?.includes("240.0.0.0/4"));

        const tailscaleDns = buildDns({
            fakeIPEnabled: false,
            dnsIpv6Enabled: false,
            hasTailscale: true,
        });
        assert.deepEqual(tailscaleDns["nameserver-policy"]?.["+.ts.net"], [TAILSCALE_MAGIC_DNS]);
    });

    it("FAKE_IP_FILTER 拼写正确且无重复或已失效域名", () => {
        assert.ok(FAKE_IP_FILTER.includes("dlg.io.mi.com"));
        assert.ok(!FAKE_IP_FILTER.includes("dig.io.mi.com"));
        assert.ok(!FAKE_IP_FILTER.includes("*.xiami.com"));
        for (const entry of [
            "geosite:private",
            "tailscale.com",
            "*.tailscale.com",
            "geosite:cn",
            "+.3gppnetwork.org",
            "gspe1-ssl.ls.apple.com",
            "+.wo.vzwwo.com",
            "+.wlan.three.com.hk",
            "+.steamcontent.com",
            "*.router.asus.com",
            "+.oray.com",
            "+.sandai.net",
        ]) {
            assert.ok(FAKE_IP_FILTER.includes(entry), entry);
        }
        assert.equal(new Set(FAKE_IP_FILTER).size, FAKE_IP_FILTER.length);
    });
});

describe("buildTunConfig", () => {
    it("无 Tailscale 时排除 Tailscale 地址段与完整私网段", () => {
        const tun = buildTunConfig(true, false);
        assert.deepEqual(tun["route-exclude-address"], [
            "100.64.0.0/10",
            "fd7a:115c:a1e0::/48",
            "10.0.0.0/8",
            "172.16.0.0/12",
            "192.168.0.0/16",
            "fc00::/7",
        ]);
        assert.deepEqual(tun["dns-hijack"], ["any:53", "tcp://any:53"]);
        assert.equal(tun["endpoint-independent-nat"], true);
    });

    it("有 Tailscale 时不排除 Tailscale 地址段，保留完整私网排除段", () => {
        const tun = buildTunConfig(true, true);
        assert.deepEqual(tun["route-exclude-address"], [
            "10.0.0.0/8",
            "172.16.0.0/12",
            "192.168.0.0/16",
            "fc00::/7",
        ]);
    });

    it("保留设备名与 MTU", () => {
        const tun = buildTunConfig(false, false);
        assert.equal(tun.device, "mihomo");
        assert.equal(tun.mtu, 9000);
        assert.equal(tun.enable, false);
    });
});
