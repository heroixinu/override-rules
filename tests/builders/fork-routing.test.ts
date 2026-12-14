import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDns } from "../../builders/dns";
import { buildRules } from "../../builders/rules";
import { snifferConfig } from "../../builders/sniffer";
import { buildTunConfig } from "../../builders/tun";
import { PROXY_GROUPS } from "../../data/group-names";
import { ICONS } from "../../data/icons";
import { ruleSets } from "../../data/rule-sets";
import { serviceGroups } from "../../data/service-groups";

const CUSTOM_GROUPS = [
    PROXY_GROUPS.NETWORK_TEST,
    PROXY_GROUPS.REGION_DETECTION,
    PROXY_GROUPS.DEVELOPER,
    PROXY_GROUPS.GAME_SERVICE,
    PROXY_GROUPS.HTTPDNS,
    PROXY_GROUPS.PAYMENT_ECOMMERCE,
    PROXY_GROUPS.OPENCODE,
    PROXY_GROUPS.ONEDRIVE,
    PROXY_GROUPS.BING_COPILOT,
    PROXY_GROUPS.STEAM_DOWNLOAD,
    PROXY_GROUPS.PT_BT_TRACKER,
    PROXY_GROUPS.VOWIFI,
];

describe("Fork 定制回归", () => {
    it("保留全部定制服务组，OpenCode 在 AI服务 之前", () => {
        const names = serviceGroups.map((group) => group.name);
        for (const name of CUSTOM_GROUPS) assert.ok(names.includes(name), name);
        assert.ok(names.indexOf(PROXY_GROUPS.OPENCODE) < names.indexOf(PROXY_GROUPS.AI_SERVICE));
    });

    it("谷歌中国策略组展示在谷歌服务之前", () => {
        const names = serviceGroups.map((group) => group.name);
        const china = names.indexOf(PROXY_GROUPS.GOOGLE_CN);
        const google = names.indexOf(PROXY_GROUPS.GOOGLE);
        assert.ok(china >= 0);
        assert.equal(china + 1, google);
    });

    it("Telegram DC 子组紧跟在 Telegram 之后", () => {
        const names = serviceGroups.map((group) => group.name);
        const telegramIdx = names.indexOf(PROXY_GROUPS.TELEGRAM);
        assert.ok(telegramIdx >= 0);
        assert.deepEqual(names.slice(telegramIdx + 1, telegramIdx + 4), [
            PROXY_GROUPS.TELEGRAM_US,
            PROXY_GROUPS.TELEGRAM_EU,
            PROXY_GROUPS.TELEGRAM_SG,
        ]);
    });

    it("OpenCode 规则在开发者及 AI 总规则前", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        const openCode = rules.indexOf("DOMAIN-SUFFIX,opencode.ai,OpenCode");
        const developer = rules.indexOf("GEOSITE,category-dev,开发者服务");
        const ai = rules.indexOf("GEOSITE,category-ai-!cn,AI服务");
        assert.ok(openCode >= 0 && openCode < developer && openCode < ai);
    });

    it("没有全局 UDP443 拦截，保留中国直连、VoWiFi 与内置 GeoSite 规则", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        assert.ok(!rules.some((r) => r.startsWith("AND,((DST-PORT,443)")));
        for (const rule of [
            "GEOSITE,cn,DIRECT",
            "GEOSITE,apple@cn,DIRECT",
            "RULE-SET,VoWiFi,VoWiFi/WiFi Calling,no-resolve",
            "GEOSITE,category-ip-geo-detect,地区检测",
            "GEOSITE,onedrive,OneDrive",
            "GEOSITE,gfw,选择代理",
            "GEOSITE,category-games,游戏服务",
        ]) {
            assert.ok(rules.includes(rule), rule);
        }
    });

    it("规则集全部存在于注册表且保留本地差异", () => {
        const rules = buildRules({
            quicEnabled: false,
            hasTailscale: false,
            adblockSource: 2,
            aiServicesEnabled: false,
        });
        for (const rule of rules) {
            if (!rule.startsWith("RULE-SET,")) continue;
            assert.ok(rule.split(",")[1] in ruleSets, rule);
        }
        for (const key of ["VoWiFi", "BlockHttpDNS"]) {
            assert.ok(key in ruleSets, key);
        }
        for (const removed of ["VoWiFiCarriers", "EHentai"]) {
            assert.ok(!(removed in ruleSets), removed);
        }
        assert.ok(ruleSets.AdditionalCDNResources.url.includes("heroixinu/override-rules"));
        assert.ok(!("GoogleFCM" in ruleSets));
        assert.ok(!rules.some((rule) => rule.includes("GoogleFCM")));
        for (const provider of Object.values(ruleSets)) {
            assert.ok(!provider.url.includes("override-rules@master"));
            assert.ok(!provider.url.includes("raw.githubusercontent.com"));
        }
    });

    it("保留 DNS 禁用 H3、Redir-host 默认值和 mips TUN 栈，开启完整 sniffer 闭环", () => {
        const dns = buildDns({ fakeIPEnabled: false, dnsIpv6Enabled: false });
        assert.equal(dns["prefer-h3"], false);
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns.ipv6, false);
        const tun = buildTunConfig(true, false);
        assert.equal(tun.stack, "mips");
        assert.equal(tun.mtu, 9000);
        assert.equal(tun["endpoint-independent-nat"], true);
        assert.ok(tun["dns-hijack"].includes("tcp://any:53"));
        assert.equal(snifferConfig["override-destination"], true);
        assert.equal(snifferConfig["force-dns-mapping"], true);
        assert.equal(snifferConfig["parse-pure-ip"], true);
        assert.deepEqual(snifferConfig.sniff.HTTP?.ports, [80, "8080-8880"]);
        assert.ok(snifferConfig["skip-domain"].includes("+.oray.com"));
        assert.ok(snifferConfig["skip-domain"].includes("+.sunlogin.net"));
        for (const cidr of [
            "10.0.0.0/8",
            "192.168.0.0/16",
            "100.64.0.0/10",
            "fc00::/7",
            "5.28.192.0/21",
            "149.154.160.0/20",
            "2a0a:f280::/32",
        ]) {
            assert.ok(snifferConfig["skip-dst-address"].includes(cidr), cidr);
        }
        for (const iconUrl of Object.values(ICONS)) {
            assert.ok(!iconUrl.includes("powerfullz/override-rules"), iconUrl);
        }
    });
});
