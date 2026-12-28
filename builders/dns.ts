/**
 * DNS 配置构建：生成脚本控制的核心设置，并按字段规则继承上游配置。
 */

import {
    DEFAULT_BOOTSTRAP_DNS,
    DEFAULT_FALLBACK_DNS,
    DEFAULT_FALLBACK_FILTER,
    DEFAULT_NAMESERVER_POLICY,
    DEFAULT_NAMESERVERS,
    FAKE_IP_FILTER,
    TAILSCALE_MAGIC_DNS,
} from "../data/dns";
import type { DnsConfig, DnsFallbackFilter, DnsPolicyValue } from "../types/clash";

/** 可继承的上游 DNS Policy 字段。 */
const POLICY_FIELDS = ["nameserver-policy", "proxy-server-nameserver-policy"] as const;

/** 可继承的上游 DNS 字符串列表字段。 */
const LIST_FIELDS = ["proxy-server-nameserver", "fake-ip-filter"] as const;

/** 可继承的上游 DNS 标量字段。 */
const SCALAR_FIELDS = ["listen"] as const;

type PolicyField = (typeof POLICY_FIELDS)[number];
type ListField = (typeof LIST_FIELDS)[number];
type ScalarField = (typeof SCALAR_FIELDS)[number];

/** 判断值是否为非数组对象。 */
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 读取仅包含字符串的数组，拒绝格式错误的上游字段。 */
function toStringList(value: unknown): string[] | undefined {
    return Array.isArray(value) && value.every((item) => typeof item === "string")
        ? value
        : undefined;
}

/** 合并两个字符串列表并移除重复值，保留当前配置的优先顺序。 */
function mergeStringList(
    current: readonly string[] | undefined,
    upstream: unknown
): string[] | undefined {
    const upstreamList = toStringList(upstream);
    if (!current && !upstreamList) return undefined;

    return [...new Set([...(current ?? []), ...(upstreamList ?? [])])];
}

/** 合并 DNS Policy，仅保留 Clash 支持的字符串或字符串数组值。 */
function mergePolicyMap(
    current: Record<string, DnsPolicyValue> | undefined,
    upstream: unknown
): Record<string, DnsPolicyValue> | undefined {
    if (!isRecord(upstream)) return current;

    const inherited: Record<string, DnsPolicyValue> = {};
    for (const [domain, value] of Object.entries(upstream)) {
        if (typeof value === "string") {
            inherited[domain] = value;
            continue;
        }

        const list = toStringList(value);
        if (list) inherited[domain] = list;
    }

    return { ...(current ?? {}), ...inherited };
}

/** 合并所有可继承的 Policy 字段。 */
function inheritPolicyFields(
    generated: DnsConfig,
    upstream: Partial<DnsConfig>
): Partial<Record<PolicyField, Record<string, DnsPolicyValue>>> {
    const inherited: Partial<Record<PolicyField, Record<string, DnsPolicyValue>>> = {};

    for (const field of POLICY_FIELDS) {
        const merged = mergePolicyMap(generated[field], upstream[field]);
        if (merged !== undefined) inherited[field] = merged;
    }

    return inherited;
}

/** 继承上游的标量字段；当前配置已设置时保持优先。 */
function inheritScalarFields(
    generated: DnsConfig,
    upstream: Partial<DnsConfig>
): Partial<Record<ScalarField, string>> {
    const inherited: Partial<Record<ScalarField, string>> = {};

    for (const field of SCALAR_FIELDS) {
        const current = generated[field];
        const value = upstream[field];
        if (current === undefined && typeof value === "string" && value.length > 0) {
            inherited[field] = value;
        }
    }

    return inherited;
}

/** 合并所有可继承的字符串列表字段。 */
function inheritListFields(
    generated: DnsConfig,
    upstream: Partial<DnsConfig>
): Partial<Record<ListField, string[]>> {
    const inherited: Partial<Record<ListField, string[]>> = {};

    for (const field of LIST_FIELDS) {
        const merged = mergeStringList(generated[field], upstream[field]);
        if (merged !== undefined) inherited[field] = merged;
    }

    return inherited;
}

/** 合并上游允许继承的字段；脚本生成的核心字段始终优先。 */
function inheritDnsFields(generated: DnsConfig, upstream?: Partial<DnsConfig>): DnsConfig {
    if (!isRecord(upstream)) return generated;

    return {
        ...generated,
        ...inheritPolicyFields(generated, upstream),
        ...inheritListFields(generated, upstream),
        ...inheritScalarFields(generated, upstream),
    };
}

function buildDefaultNameserverPolicy(hasTailscale: boolean): Record<string, DnsPolicyValue> {
    const policy: Record<string, DnsPolicyValue> = Object.fromEntries(
        Object.entries(DEFAULT_NAMESERVER_POLICY).map(([pattern, servers]) => [
            pattern,
            [...servers],
        ])
    );

    if (hasTailscale) {
        policy["+.ts.net"] = [TAILSCALE_MAGIC_DNS];
    }

    return policy;
}

function cloneDefaultFallbackFilter(): DnsFallbackFilter {
    return {
        geoip: DEFAULT_FALLBACK_FILTER.geoip,
        "geoip-code": DEFAULT_FALLBACK_FILTER["geoip-code"],
        ipcidr: [...DEFAULT_FALLBACK_FILTER.ipcidr],
        domain: [...DEFAULT_FALLBACK_FILTER.domain],
    };
}

/** 生成脚本控制的核心 DNS 设置。 */
function createBaseDnsConfig(
    mode: DnsConfig["enhanced-mode"],
    dnsIpv6Enabled: boolean,
    hasTailscale: boolean
): DnsConfig {
    if (mode === "fake-ip") {
        return {
            enable: true,
            ipv6: dnsIpv6Enabled,
            "prefer-h3": false,
            "enhanced-mode": "fake-ip",
            "fake-ip-range": "198.18.0.1/16",
            "fake-ip-filter-mode": "blacklist",
            "use-hosts": true,
            "cache-algorithm": "arc",
            "respect-rules": false,
            "default-nameserver": [...DEFAULT_BOOTSTRAP_DNS],
            nameserver: [...DEFAULT_NAMESERVERS],
            "proxy-server-nameserver": [...DEFAULT_NAMESERVERS],
            "direct-nameserver": [...DEFAULT_NAMESERVERS],
            "direct-nameserver-follow-policy": false,
            ...(hasTailscale && {
                "nameserver-policy": { "+.ts.net": [TAILSCALE_MAGIC_DNS] },
            }),
            "fake-ip-filter": [...FAKE_IP_FILTER],
        };
    }

    return {
        enable: true,
        ipv6: dnsIpv6Enabled,
        "prefer-h3": false,
        "enhanced-mode": mode,
        "use-hosts": true,
        "cache-algorithm": "arc",
        "default-nameserver": [...DEFAULT_BOOTSTRAP_DNS],
        nameserver: [...DEFAULT_NAMESERVERS],
        fallback: [...DEFAULT_FALLBACK_DNS],
        "proxy-server-nameserver": [...DEFAULT_NAMESERVERS],
        "direct-nameserver": [...DEFAULT_NAMESERVERS],
        "direct-nameserver-follow-policy": false,
        "nameserver-policy": buildDefaultNameserverPolicy(hasTailscale),
        "fallback-filter": cloneDefaultFallbackFilter(),
    };
}

/** 构建 DNS 配置的输入参数。 */
export interface BuildDnsInput {
    fakeIPEnabled: boolean;
    dnsIpv6Enabled: boolean;
    /** 是否存在 Tailscale 节点，存在时追加 `+.ts.net` MagicDNS 策略。 */
    hasTailscale?: boolean;
    /** 上游订阅提供的 DNS 配置，将按字段规则继承或融合。 */
    upstreamDns?: Partial<DnsConfig>;
}

/**
 * 根据 fakeIP 与独立的 DNS IPv6 开关生成最终 DNS 配置，并合并上游允许继承的字段。
 * @param input - 详见 `BuildDnsInput`
 */
export function buildDns({
    fakeIPEnabled,
    dnsIpv6Enabled,
    hasTailscale = false,
    upstreamDns,
}: BuildDnsInput): DnsConfig {
    const generated = createBaseDnsConfig(
        fakeIPEnabled ? "fake-ip" : "redir-host",
        dnsIpv6Enabled,
        hasTailscale
    );

    return inheritDnsFields(generated, upstreamDns);
}
