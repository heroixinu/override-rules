import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildFeatureFlags } from "../../args/parse";
import { analyzeNodes } from "../../analysis/classify";
import { buildBaseLists } from "../../builders/base-lists";
import { assembleConfig } from "../../builders/assemble";
import { buildProxyGroups } from "../../builders/proxy-groups";
import { countriesMeta } from "../../data/countries";
import { PROXY_GROUPS } from "../../data/group-names";
import { ruleSets } from "../../data/rule-sets";
import type { ClashConfig } from "../../types/clash";
import type { ProxyGroup } from "../../types/proxy";
import type { ScriptArgs } from "../../types/args";

function run(args: ScriptArgs, config: ClashConfig): ClashConfig {
    const flags = buildFeatureFlags(args);
    const proxies = config.proxies ?? [];
    const nodes = analyzeNodes(proxies, flags.countryThreshold);
    const lists = buildBaseLists({
        landing: nodes.landing,
        landingNodes: nodes.landingNodes,
        landingCountryNames: nodes.landingCountryNames,
        lowCostNodes: nodes.lowCostNodes,
        nonLandingNodes: nodes.nonLandingNodes,
        tailscaleNodes: nodes.tailscaleNodes,
        regexFilter: flags.regexFilter,
        regions: nodes.regionLayout,
    });
    const proxyGroups = buildProxyGroups({ flags, nodes, lists });
    return assembleConfig(config, { flags, nodes, proxyGroups });
}

function group(config: ClashConfig, name: string): ProxyGroup | undefined {
    return config["proxy-groups"]?.find((item) => item.name === name);
}

const CONFIG: ClashConfig = {
    proxies: [{ name: "香港01" }, { name: "香港02" }, { name: "美国01" }, { name: "美国02" }],
    hosts: { "example.com": ["1.2.3.4"] },
};

describe("assembleConfig", () => {
    it("追加 GLOBAL 组并以其前置组为候选", () => {
        const result = run({}, CONFIG);
        const groups = result["proxy-groups"] ?? [];
        const global = groups.at(-1);

        assert.equal(global?.name, PROXY_GROUPS.GLOBAL);
        assert.equal(global?.["include-all"], true);
        const expected = groups.slice(0, -1).map((item) => item.name);
        assert.deepEqual(global?.proxies, expected);
    });

    it("迅雷始终生成一个默认直连、可拒绝的独立选择组", () => {
        for (const result of [
            run({}, CONFIG),
            run({ regex: "true" }, CONFIG),
            run({}, { proxies: [{ name: "NodeA" }] }),
        ]) {
            const groups = result["proxy-groups"] ?? [];
            assert.equal(groups.filter((item) => item.name === "迅雷").length, 1);
            const xunlei = group(result, PROXY_GROUPS.XUNLEI);
            assert.equal(xunlei?.type, "select");
            assert.deepEqual(xunlei?.proxies, ["DIRECT", "REJECT"]);
            assert.ok(!xunlei?.["include-all"]);
            assert.ok(result.rules?.includes("GEOSITE,xunlei,迅雷"));
        }
    });

    it("保留上游 proxies 与 hosts", () => {
        const result = run({}, CONFIG);
        assert.deepEqual(result.proxies, CONFIG.proxies);
        assert.deepEqual(result.hosts, CONFIG.hosts);
    });

    it("丢弃无名称节点，不写入 proxies 或代理组", () => {
        const result = run({}, { proxies: [{ name: "" }, { name: "香港01" }] });

        assert.deepEqual(result.proxies, [{ name: "香港01" }]);
        assert.deepEqual(group(result, PROXY_GROUPS.SELECT)?.proxies, ["香港01", "DIRECT"]);
    });

    it("无上游 hosts 时不输出 hosts 字段", () => {
        const result = run({}, { proxies: [{ name: "香港01" }] });
        assert.ok(!("hosts" in result));
    });

    it("full=true 时追加完整内核参数，仅 fakeip=true 时启用 store-fake-ip", () => {
        const redirResult = run({ full: "true" }, CONFIG);
        assert.equal(redirResult["mixed-port"], 7890);
        assert.equal(redirResult["external-controller"], ":9999");
        assert.equal(redirResult.mode, "rule");
        assert.deepEqual(redirResult.profile, { "store-selected": true });

        const fakeIpResult = run({ full: "true", fakeip: "true" }, CONFIG);
        assert.deepEqual(fakeIpResult.profile, {
            "store-selected": true,
            "store-fake-ip": true,
        });
    });

    it("full 默认关闭", () => {
        const result = run({}, CONFIG);
        assert.equal(result["mixed-port"], undefined);
    });

    it("无地区组时三大主组直接使用节点（回归 #64）", () => {
        const result = run({}, { proxies: [{ name: "NodeA" }, { name: "NodeB" }] });

        // 展平后没有 AUTO / FALLBACK 的相互嵌套，也不再生成「手动选择」组。
        assert.deepEqual(group(result, PROXY_GROUPS.SELECT)?.proxies, ["NodeA", "NodeB", "DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.AUTO)?.proxies, ["NodeA", "NodeB"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FALLBACK)?.proxies, ["NodeA", "NodeB"]);
        assert.equal(group(result, PROXY_GROUPS.MANUAL), undefined);

        // 服务组也直接使用展平节点，不再引用「选择代理」。
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, ["NodeA", "NodeB", "DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FINANCE)?.proxies, [
            "NodeA",
            "NodeB",
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.STEAM_DOWNLOAD)?.proxies, [
            "DIRECT",
            "NodeA",
            "NodeB",
        ]);
        // 没有低倍率组时，静态资源组保持正常顺序。
        assert.deepEqual(group(result, PROXY_GROUPS.STATIC_RESOURCES)?.proxies, [
            "NodeA",
            "NodeB",
            "DIRECT",
        ]);
    });

    it("存在低倍率组时静态资源组优先使用低倍率节点", () => {
        const result = run(
            {},
            {
                proxies: [
                    { name: "香港01" },
                    { name: "香港02" },
                    { name: "美国01" },
                    { name: "美国02" },
                    { name: "香港 0.2x 大流量" },
                ],
            }
        );

        assert.deepEqual(group(result, PROXY_GROUPS.STATIC_RESOURCES)?.proxies, [
            PROXY_GROUPS.LOW_COST,
            PROXY_GROUPS.SELECT,
            "香港节点",
            "美国节点",
            PROXY_GROUPS.MANUAL,
            "DIRECT",
        ]);
        // 其他服务组仍保持正常顺序，低倍率组只移动一次。
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, [
            PROXY_GROUPS.SELECT,
            "香港节点",
            "美国节点",
            PROXY_GROUPS.LOW_COST,
            PROXY_GROUPS.MANUAL,
            "DIRECT",
        ]);
    });

    it("展平模式下静态资源组同样优先使用低倍率节点", () => {
        const result = run({}, { proxies: [{ name: "NodeA" }, { name: "NodeB 0.2x 大流量" }] });

        assert.deepEqual(group(result, PROXY_GROUPS.STATIC_RESOURCES)?.proxies, [
            PROXY_GROUPS.LOW_COST,
            "NodeA",
            "NodeB 0.2x 大流量",
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, [
            "NodeA",
            "NodeB 0.2x 大流量",
            PROXY_GROUPS.LOW_COST,
            "DIRECT",
        ]);
    });

    it("空 proxies 时所有代理组都不为空，且展平模式不生成手动选择组", () => {
        const result = run({}, { proxies: [] });
        const groups = result["proxy-groups"] ?? [];

        assert.deepEqual(group(result, PROXY_GROUPS.SELECT)?.proxies, ["DIRECT"]);
        assert.equal(group(result, PROXY_GROUPS.MANUAL), undefined);
        assert.deepEqual(group(result, PROXY_GROUPS.AUTO)?.proxies, ["DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FALLBACK)?.proxies, ["DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, ["DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.STEAM_DOWNLOAD)?.proxies, ["DIRECT"]);

        for (const item of groups) {
            if (item.proxies) {
                assert.ok(item.proxies.length > 0, `${item.name} 不应包含空 proxies`);
            }
        }
    });

    it("全落地时保留落地节点组，前置代理仅包含 DIRECT", () => {
        const result = run({}, { proxies: [{ name: "落地A", "dialer-proxy": "前置代理" }] });

        assert.deepEqual(group(result, PROXY_GROUPS.LANDING)?.proxies, ["落地A"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies, ["DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.SELECT)?.proxies, [
            PROXY_GROUPS.LANDING,
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.FALLBACK)?.proxies, [PROXY_GROUPS.LANDING]);
        assert.equal(group(result, PROXY_GROUPS.MANUAL), undefined);
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, [
            PROXY_GROUPS.LANDING,
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.FINANCE)?.proxies, [
            PROXY_GROUPS.LANDING,
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.STEAM_DOWNLOAD)?.proxies, [
            "DIRECT",
            PROXY_GROUPS.LANDING,
        ]);
    });

    it("展平 + regex 时前置代理仍显式排除落地节点", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    { name: "香港01" },
                    { name: "香港02" },
                    { name: "落地A", "dialer-proxy": "前置代理" },
                ],
            }
        );

        assert.deepEqual(group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies, [
            PROXY_GROUPS.AUTO,
            PROXY_GROUPS.FALLBACK,
            "DIRECT",
            "香港01",
            "香港02",
        ]);
        assert.equal(group(result, PROXY_GROUPS.SELECT)?.["exclude-filter"], "^(?:落地A)$");
        assert.equal(group(result, PROXY_GROUPS.SELECT)?.["include-all"], true);

        const google = group(result, PROXY_GROUPS.GOOGLE);
        assert.equal(google?.["include-all"], true);
        assert.equal(google?.["exclude-filter"], "^(?:落地A)$");
        assert.deepEqual(google?.proxies, [PROXY_GROUPS.LANDING, PROXY_GROUPS.LOW_COST, "DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FINANCE)?.proxies, [
            PROXY_GROUPS.LANDING,
            PROXY_GROUPS.LOW_COST,
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.STEAM_DOWNLOAD)?.proxies, [
            "DIRECT",
            PROXY_GROUPS.LANDING,
            PROXY_GROUPS.LOW_COST,
        ]);
    });

    it("仅有台湾节点时哔哩哔哩不引用不存在的地区组", () => {
        const result = run({}, { proxies: [{ name: "台湾01" }, { name: "台湾02" }] });
        assert.equal(group(result, "台湾节点"), undefined);
        assert.deepEqual(group(result, PROXY_GROUPS.BILIBILI)?.proxies, [
            "DIRECT",
            "台湾01",
            "台湾02",
        ]);
    });

    it("海外及 Fallback 域名策略组默认代理优先且保留 DIRECT 选项", () => {
        const result = run({}, CONFIG);
        for (const name of [
            PROXY_GROUPS.GOOGLE_CN,
            PROXY_GROUPS.OPENCODE,
            PROXY_GROUPS.ONEDRIVE,
            PROXY_GROUPS.FINANCE,
            PROXY_GROUPS.PAYMENT_ECOMMERCE,
            PROXY_GROUPS.GAME_SERVICE,
        ]) {
            const target = group(result, name);
            assert.equal(target?.type, "select", name);
            assert.equal(target?.proxies?.[0], PROXY_GROUPS.SELECT, name);
            assert.ok(target?.proxies?.includes("DIRECT"), name);
        }
        assert.deepEqual(group(run({}, { proxies: [] }), PROXY_GROUPS.GOOGLE_CN)?.proxies, [
            "DIRECT",
        ]);
    });

    it("国内及专用直连组保持默认 DIRECT 优先", () => {
        const result = run({}, CONFIG);
        for (const name of [
            PROXY_GROUPS.STEAM_DOWNLOAD,
            PROXY_GROUPS.PT_BT_TRACKER,
            PROXY_GROUPS.VOWIFI,
            PROXY_GROUPS.BILIBILI,
            PROXY_GROUPS.WEIBO,
        ]) {
            const target = group(result, name);
            assert.equal(target?.proxies?.[0], "DIRECT", name);
        }
    });

    it("regex=true 时手动选择组使用 include-all，不枚举节点名称", () => {
        const result = run({ regex: "true" }, CONFIG);
        const manual = (result["proxy-groups"] ?? []).find(
            (group) => group.name === PROXY_GROUPS.MANUAL
        );

        assert.equal(manual?.["include-all"], true);
        assert.equal(manual?.proxies, undefined);
    });

    it("regex=false 时手动选择组仍按上游顺序枚举节点名称", () => {
        const result = run({}, CONFIG);
        const manual = (result["proxy-groups"] ?? []).find(
            (group) => group.name === PROXY_GROUPS.MANUAL
        );

        assert.equal(manual?.["include-all"], undefined);
        const expected = CONFIG.proxies?.map((node) => node.name);
        assert.deepEqual(manual?.proxies, expected);
    });

    it("Tailscale 组隐藏且不进入手动选择列表", () => {
        const result = run(
            {},
            {
                proxies: [
                    { name: "香港01" },
                    { name: "香港02" },
                    { name: "美国01" },
                    { name: "美国02" },
                    { name: "Tailscale出口", type: "tailscale" },
                ],
            }
        );

        const tailscale = group(result, PROXY_GROUPS.TAILSCALE);
        assert.equal(tailscale?.hidden, true);
        assert.deepEqual(tailscale?.proxies, ["Tailscale出口"]);

        assert.deepEqual(group(result, PROXY_GROUPS.MANUAL)?.proxies, [
            "香港01",
            "香港02",
            "美国01",
            "美国02",
        ]);
    });

    it("展平模式下 Tailscale 节点不进入任何常规选择列表", () => {
        const result = run(
            {},
            {
                proxies: [{ name: "香港01" }, { name: "Tailscale出口", type: "tailscale" }],
            }
        );

        assert.equal(group(result, PROXY_GROUPS.MANUAL), undefined);
        assert.deepEqual(group(result, PROXY_GROUPS.SELECT)?.proxies, ["香港01", "DIRECT"]);
        assert.deepEqual(group(result, PROXY_GROUPS.AUTO)?.proxies, ["香港01"]);
        assert.deepEqual(group(result, PROXY_GROUPS.FALLBACK)?.proxies, ["香港01"]);
        assert.deepEqual(group(result, PROXY_GROUPS.GOOGLE)?.proxies, ["香港01", "DIRECT"]);
        assert.equal(group(result, PROXY_GROUPS.TAILSCALE)?.hidden, true);
    });

    it("regex 分组模式下手动选择组排除 Tailscale", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    { name: "香港01" },
                    { name: "香港02" },
                    { name: "美国01" },
                    { name: "美国02" },
                    { name: "Tailscale出口", type: "tailscale" },
                ],
            }
        );

        const manual = group(result, PROXY_GROUPS.MANUAL);
        assert.equal(manual?.["include-all"], true);
        assert.equal(manual?.["exclude-filter"], "^(?:Tailscale出口)$");
    });

    it("regex 地区组与低倍率组均排除 Tailscale", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    { name: "香港01" },
                    { name: "香港02" },
                    { name: "美国01" },
                    { name: "美国02" },
                    { name: "美国-Tailscale 低倍率", type: "tailscale" },
                ],
            }
        );

        assert.equal(
            group(result, "美国节点")?.["exclude-filter"],
            "美属|亚美尼亚|圣多美|普林西比|^(?:美国-Tailscale 低倍率)$"
        );
        assert.equal(
            group(result, PROXY_GROUPS.LOW_COST)?.["exclude-filter"],
            "^(?:美国-Tailscale 低倍率)$"
        );
    });

    it("regex 分组模式下地区组与低倍率组同时排除落地节点与 Tailscale，避免前置循环", () => {
        const result = run(
            { regex: "true", threshold: "1" },
            {
                proxies: [
                    { name: "HK.01" },
                    { name: "JP.01" },
                    { name: "US.01" },
                    { name: "DE.01" },
                    { name: "US.ZGO.中转", "dialer-proxy": "前置代理" },
                    { name: "DE.Saltyfish.fra.中转", "dialer-proxy": "前置代理" },
                    { name: "美国-Tailscale 低倍率", type: "tailscale" },
                ],
            }
        );

        const nodeExclude =
            "^(?:US\\.ZGO\\.中转|DE\\.Saltyfish\\.fra\\.中转|美国-Tailscale 低倍率)$";
        assert.equal(
            group(result, "美国节点")?.["exclude-filter"],
            `美属|亚美尼亚|圣多美|普林西比|${nodeExclude}`
        );
        assert.equal(group(result, "德国节点")?.["exclude-filter"], `瓜德罗普|${nodeExclude}`);
        assert.equal(group(result, PROXY_GROUPS.LOW_COST)?.["exclude-filter"], nodeExclude);
        assert.ok(group(result, "美国前置")?.proxies?.includes("美国节点"));
        assert.ok(group(result, "德国前置")?.proxies?.includes("德国节点"));
    });

    it("regex 展平模式同时排除落地节点与 Tailscale", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    { name: "香港01" },
                    { name: "落地A", "dialer-proxy": "前置代理" },
                    { name: "Tailscale出口", type: "tailscale" },
                ],
            }
        );

        const expected = "^(?:落地A|Tailscale出口)$";
        assert.equal(group(result, PROXY_GROUPS.SELECT)?.["exclude-filter"], expected);
        assert.equal(group(result, PROXY_GROUPS.GOOGLE)?.["exclude-filter"], expected);
        assert.equal(group(result, PROXY_GROUPS.TAILSCALE)?.hidden, true);
    });

    it("引用同一份规则集与 Geo 数据源", () => {
        const result = run({ adblock: "2", aiservices: "true" }, CONFIG);
        assert.deepEqual(result["rule-providers"], ruleSets);
        assert.equal(result["geodata-mode"], true);
        assert.equal(result["geo-auto-update"], true);
        assert.equal(result["geo-update-interval"], 168);
        assert.equal(result["etag-support"], true);
        assert.ok(result["geox-url"]?.geoip);
        assert.ok(!("EHentai" in (result["rule-providers"] ?? {})));
    });

    it("存在 Tailscale 节点时自动注入 ts.net MagicDNS 策略", () => {
        const withTs = run(
            {},
            {
                proxies: [{ name: "香港01" }, { name: "Tailscale出口", type: "tailscale" }],
            }
        );
        const withoutTs = run({}, { proxies: [{ name: "香港01" }] });
        assert.deepEqual(withTs.dns?.["nameserver-policy"]?.["+.ts.net"], [
            "100.100.100.100#DIRECT",
        ]);
        assert.equal(withoutTs.dns?.["nameserver-policy"]?.["+.ts.net"], undefined);
    });

    it("广告拦截与 HTTPDNS 组包含 PASS 选项", () => {
        const result = run({}, CONFIG);
        assert.deepEqual(group(result, PROXY_GROUPS.AD_BLOCK)?.proxies, [
            "REJECT",
            "REJECT-DROP",
            "PASS",
            "DIRECT",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.HTTPDNS)?.proxies, [
            "REJECT",
            "PASS",
            "DIRECT",
        ]);
    });

    it("adblock=0 时广告拦截组隐藏", () => {
        const result = run({ adblock: "0" }, CONFIG);
        assert.equal(group(result, PROXY_GROUPS.AD_BLOCK)?.hidden, true);
    });

    it("adblock>0 时广告拦截组可见", () => {
        const result = run({ adblock: "2" }, CONFIG);
        assert.equal(group(result, PROXY_GROUPS.AD_BLOCK)?.hidden, undefined);
    });

    it("adblock=0 时 rule-providers 不包含广告规则集", () => {
        const result = run({ adblock: "0" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.ok(!("ADBlock" in providers));
        assert.ok(!("AdditionalFilter" in providers));
    });

    it("adblock=1 时 ADBlock 指向 adrules.top", () => {
        const result = run({ adblock: "1" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.equal(providers.ADBlock?.url, "https://adrules.top/adrules-mihomo.mrs");
        assert.equal(providers.ADBlock?.format, "mrs");
        assert.ok("AdditionalFilter" in providers);
    });

    it("adblock=2 时 ADBlock 使用新版 217heidai MRS 规则集", () => {
        const result = run({ adblock: "2" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.equal(providers.ADBlock, ruleSets.ADBlock);
        assert.match(providers.ADBlock?.url ?? "", /@dist\/adblockmihomolite\.mrs$/);
        assert.equal(providers.ADBlock?.format, "mrs");
        assert.ok("AdditionalFilter" in providers);
    });

    it("默认广告规则为 AWAvenue，并隔离不同来源的缓存路径", () => {
        const defaults = run({}, CONFIG);
        const sources = ["1", "2", "3"].map((adblock) => run({ adblock }, CONFIG));
        const paths = sources.map((result) => result["rule-providers"]?.ADBlock?.path);
        assert.equal(new Set(paths).size, 3);
        const expected = sources[2]["rule-providers"]?.ADBlock;
        assert.deepEqual(defaults["rule-providers"]?.ADBlock, expected);
    });

    it("adblock=3 时 ADBlock 指向 AWAvenue", () => {
        const result = run({ adblock: "3" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.match(providers.ADBlock?.url ?? "", /AWAvenue-Ads-Rule/);
        assert.equal(providers.ADBlock?.format, "mrs");
        assert.ok("AdditionalFilter" in providers);
    });

    it("非 regex 模式下 Weibo 组不使用 include-all", () => {
        const result = run({}, CONFIG);
        const weibo = group(result, PROXY_GROUPS.WEIBO);
        assert.equal(weibo?.["include-all"], undefined);
        assert.ok(weibo?.proxies !== undefined);
        assert.ok(weibo?.proxies?.length);
    });

    it("regex 模式下 Weibo 组使用 include-all", () => {
        const result = run({ regex: "true" }, CONFIG);
        const weibo = group(result, PROXY_GROUPS.WEIBO);
        assert.equal(weibo?.["include-all"], true);
    });

    it("Telegram DC 子组紧随主组生成，默认跟随 Telegram 并在各模式下无悬空引用", () => {
        const dcGroupNames = [
            PROXY_GROUPS.TELEGRAM_US,
            PROXY_GROUPS.TELEGRAM_EU,
            PROXY_GROUPS.TELEGRAM_SG,
        ];

        const grouped = run({}, CONFIG);
        const groupedNames = (grouped["proxy-groups"] ?? []).map((item) => item.name);
        const tgIdx = groupedNames.indexOf(PROXY_GROUPS.TELEGRAM);
        assert.ok(tgIdx >= 0);
        assert.deepEqual(groupedNames.slice(tgIdx + 1, tgIdx + 4), dcGroupNames);

        const tgProxies = group(grouped, PROXY_GROUPS.TELEGRAM)?.proxies ?? [];
        for (const name of dcGroupNames) {
            const dcGroup = group(grouped, name);
            assert.equal(dcGroup?.type, "select", name);
            assert.deepEqual(dcGroup?.proxies, [PROXY_GROUPS.TELEGRAM, ...tgProxies], name);
        }

        const flattened = run({}, { proxies: [{ name: "NodeA" }, { name: "NodeB" }] });
        for (const name of dcGroupNames) {
            assert.deepEqual(
                group(flattened, name)?.proxies,
                [PROXY_GROUPS.TELEGRAM, "NodeA", "NodeB", "DIRECT"],
                name
            );
        }

        const flattenedRegex = run(
            { regex: "true" },
            { proxies: [{ name: "香港01" }, { name: "落地A", "dialer-proxy": "前置代理" }] }
        );
        for (const name of dcGroupNames) {
            const dcGroup = group(flattenedRegex, name);
            assert.equal(dcGroup?.["include-all"], true, name);
            assert.equal(dcGroup?.["exclude-filter"], "^(?:落地A)$", name);
            assert.deepEqual(
                dcGroup?.proxies,
                [PROXY_GROUPS.TELEGRAM, PROXY_GROUPS.LANDING, PROXY_GROUPS.LOW_COST, "DIRECT"],
                name
            );
        }

        const emptyResult = run({}, { proxies: [] });
        for (const name of dcGroupNames) {
            assert.deepEqual(
                group(emptyResult, name)?.proxies,
                [PROXY_GROUPS.TELEGRAM, "DIRECT"],
                name
            );
        }
    });

    it("存在多地区落地节点时生成按地区落地组与按地区前置组且自动组排除落地", () => {
        const inputConfig: ClashConfig = {
            proxies: [
                { name: "HK.01" },
                { name: "JP.01" },
                { name: "DE.Saltyfish" },
                { name: "DE.Saltyfish.fra.中转", "dialer-proxy": "前置代理" },
                { name: "US.ZGO.中转", "dialer-proxy": "前置代理" },
                { name: "落地A", "dialer-proxy": "前置代理" },
            ],
        };
        const snapshot = structuredClone(inputConfig);
        const result = run({ grouptype: "1", threshold: "1" }, inputConfig);

        const groupNames = (result["proxy-groups"] ?? []).map((item) => item.name);
        const frontIdx = groupNames.indexOf(PROXY_GROUPS.FRONT_PROXY);
        assert.ok(frontIdx >= 0);
        assert.deepEqual(groupNames.slice(frontIdx, frontIdx + 4), [
            PROXY_GROUPS.FRONT_PROXY,
            "美国前置",
            "德国前置",
            PROXY_GROUPS.LANDING,
        ]);

        const frontProxies = group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies ?? [];
        const usFront = group(result, "美国前置");
        const deFront = group(result, "德国前置");
        assert.equal(usFront?.type, "select");
        assert.equal(deFront?.type, "select");
        assert.equal(usFront?.icon, countriesMeta["美国"].icon);
        assert.equal(deFront?.icon, countriesMeta["德国"].icon);
        assert.deepEqual(usFront?.proxies, [PROXY_GROUPS.FRONT_PROXY, ...frontProxies]);
        assert.deepEqual(deFront?.proxies, [PROXY_GROUPS.FRONT_PROXY, ...frontProxies]);

        assert.equal(
            result.proxies?.find((node) => node.name === "US.ZGO.中转")?.["dialer-proxy"],
            "美国前置"
        );
        assert.equal(
            result.proxies?.find((node) => node.name === "DE.Saltyfish.fra.中转")?.["dialer-proxy"],
            "德国前置"
        );
        assert.equal(
            result.proxies?.find((node) => node.name === "落地A")?.["dialer-proxy"],
            PROXY_GROUPS.FRONT_PROXY
        );
        assert.deepEqual(inputConfig, snapshot);

        assert.deepEqual(group(result, PROXY_GROUPS.LANDING)?.proxies, [
            "DE.Saltyfish.fra.中转",
            "US.ZGO.中转",
            "落地A",
        ]);
        assert.deepEqual(group(result, "美国落地")?.proxies, ["US.ZGO.中转"]);
        assert.deepEqual(group(result, "德国落地")?.proxies, ["DE.Saltyfish.fra.中转"]);
        assert.equal(group(result, "美国落地")?.type, "select");
        assert.equal(group(result, "德国落地")?.type, "select");

        assert.deepEqual(group(result, PROXY_GROUPS.AUTO)?.proxies, [
            "香港节点",
            "日本节点",
            "德国节点",
        ]);
        assert.deepEqual(group(result, PROXY_GROUPS.FALLBACK)?.proxies, [
            "香港节点",
            "日本节点",
            "德国节点",
        ]);
        assert.ok(group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies?.includes(PROXY_GROUPS.AUTO));
        assert.ok(
            group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies?.includes(PROXY_GROUPS.FALLBACK)
        );
        assert.ok(group(result, PROXY_GROUPS.TELEGRAM_EU)?.proxies?.includes("德国落地"));
        assert.ok(group(result, PROXY_GROUPS.AI_SERVICE)?.proxies?.includes("美国落地"));

        for (const name of [
            PROXY_GROUPS.SELECT,
            PROXY_GROUPS.AUTO,
            PROXY_GROUPS.FALLBACK,
            PROXY_GROUPS.AI_SERVICE,
        ]) {
            const candidates = group(result, name)?.proxies ?? [];
            assert.ok(!candidates.includes("美国前置"), `${name} 不应包含 美国前置`);
            assert.ok(!candidates.includes("德国前置"), `${name} 不应包含 德国前置`);
        }
        assert.ok(group(result, PROXY_GROUPS.GLOBAL)?.proxies?.includes("美国前置"));
        assert.ok(group(result, PROXY_GROUPS.GLOBAL)?.proxies?.includes("德国前置"));
    });

    it("全落地含地区节点时对应前置组回退为 [前置代理, DIRECT]", () => {
        const result = run({}, { proxies: [{ name: "US.落地A", "dialer-proxy": "前置代理" }] });

        assert.deepEqual(group(result, PROXY_GROUPS.FRONT_PROXY)?.proxies, ["DIRECT"]);
        assert.deepEqual(group(result, "美国前置")?.proxies, [PROXY_GROUPS.FRONT_PROXY, "DIRECT"]);
        assert.equal(
            result.proxies?.find((node) => node.name === "US.落地A")?.["dialer-proxy"],
            "美国前置"
        );
    });

    it("展平 + regex 含地区落地节点与 Tailscale 时前置组排除落地与 Tailscale 并改写 dialer-proxy", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    { name: "香港01" },
                    { name: "US.落地A", "dialer-proxy": "前置代理" },
                    { name: "Tailscale出口", type: "tailscale" },
                ],
            }
        );

        assert.deepEqual(group(result, "美国前置")?.proxies, [
            PROXY_GROUPS.FRONT_PROXY,
            PROXY_GROUPS.AUTO,
            PROXY_GROUPS.FALLBACK,
            "DIRECT",
            "香港01",
        ]);
        assert.equal(
            result.proxies?.find((node) => node.name === "US.落地A")?.["dialer-proxy"],
            "美国前置"
        );
    });
});
