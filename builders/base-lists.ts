/**
 * 基础候选列表构建：为各策略组提供可复用的代理选项集合。
 */

import { countryGroupName, landingCountryGroupName, PROXY_GROUPS } from "../data/group-names";
import { buildList } from "../utils/common";
import { buildNodeExcludeFilter } from "../utils/regex";
import type {
    BaseLists,
    BuildBaseListsInput,
    ProxyGroupCandidate,
    ProxyGroupNodeSource,
    ProxyNode,
} from "../types/proxy";

/**
 * 展平模式下直接引用非落地节点。
 *
 * `regex=true` 时使用 `include-all`，并通过 `exclude-filter` 排除落地节点与
 * Tailscale 节点，避免链式代理形成循环、也避免 Tailscale 混入通用选择列表；
 * 没有可枚举的非落地节点时返回 `null`，由调用方回退到「落地节点」/`DIRECT`。
 */
function buildFlattenedNodeSource(
    nodes: ProxyNode[],
    landingNodes: ProxyNode[],
    tailscaleNodes: ProxyNode[],
    regexFilter: boolean
): ProxyGroupNodeSource | null {
    if (nodes.length === 0) return null;

    if (regexFilter) {
        const excludeFilter = buildNodeExcludeFilter([...landingNodes, ...tailscaleNodes]);
        return {
            "include-all": true,
            ...(excludeFilter ? { "exclude-filter": excludeFilter } : {}),
        };
    }

    const proxies = nodes.map((node) => node.name);
    return proxies.length > 0 ? { proxies } : null;
}

/**
 * 展平布局下的基础候选列表。
 */
interface FlattenedListsInput {
    landingGroups: string[];
    hasLowCost: boolean;
    flattenedNodeSource: ProxyGroupNodeSource | null;
    flattenedNodes: ProxyNode[];
}

function buildFlattenedBaseLists({
    landingGroups,
    hasLowCost,
    flattenedNodeSource,
    flattenedNodes,
}: FlattenedListsInput): BaseLists {
    // 展平模式下「选择代理」已直接列出全部非落地节点
    // 因此不再生成「手动选择」组，也不再在候选列表中引用它。
    // 展平模式下服务组也不再引用「选择代理」，而是与 SELECT 共用同一份展平节点来源，
    // 避免服务组仍然停留在「引用一个已展平的组」的中间状态。
    const defaultSelector: ProxyGroupCandidate[] = buildList<ProxyGroupCandidate>(
        landingGroups,
        flattenedNodeSource,
        hasLowCost && PROXY_GROUPS.LOW_COST,
        "DIRECT"
    );

    // 存在非落地节点时，自动选择/故障转移排除落地组，避免海外 DNS fallback 绕道落地节点，
    // 也保证前置代理可以安全引用自动选择/故障转移而不形成循环；全落地时才回退到落地组。
    const hasNonLanding = flattenedNodeSource !== null;
    const defaultFallback: ProxyGroupCandidate[] = hasNonLanding
        ? buildList<ProxyGroupCandidate>(flattenedNodeSource)
        : buildList<ProxyGroupCandidate>(landingGroups);

    // 展平模式即使启用 regex 也要显式枚举非落地节点：前置代理组不能包含落地节点，
    // 否则会和 `dialer-proxy: "前置代理"` 形成循环引用。Tailscale 节点同理不应作为前置代理。
    const frontProxySelector = hasNonLanding
        ? buildList(
              PROXY_GROUPS.AUTO,
              PROXY_GROUPS.FALLBACK,
              "DIRECT",
              flattenedNodes.map((node) => node.name)
          )
        : buildList("DIRECT");

    return {
        defaultSelector,
        // 展平模式下与 defaultSelector 候选完全一致，仅独立成数组避免共享引用。
        defaultProxies: [...defaultSelector],
        defaultProxiesDirect: buildList<ProxyGroupCandidate>(
            "DIRECT",
            landingGroups,
            flattenedNodeSource,
            hasLowCost && PROXY_GROUPS.LOW_COST
        ),
        defaultFallback,
        frontProxySelector,
    };
}

/**
 * 分组布局下的基础候选列表。
 */
interface GroupedListsInput {
    landingGroups: string[];
    regexFilter: boolean;
    hasLowCost: boolean;
    suffixedCountryNames: string[];
    tailscaleNodes: ProxyNode[];
    nonLandingNodes: ProxyNode[];
}

function buildGroupedBaseLists({
    landingGroups,
    regexFilter,
    hasLowCost,
    suffixedCountryNames,
    tailscaleNodes,
    nonLandingNodes,
}: GroupedListsInput): BaseLists {
    // 前置代理组不能包含落地节点（会与 `dialer-proxy: "前置代理"` 形成循环引用），
    // Tailscale 节点同理不应作为前置代理。
    const tailscaleNames = new Set(tailscaleNodes.map((node) => node.name));
    const frontProxyNames = nonLandingNodes
        .filter((node) => !tailscaleNames.has(node.name))
        .map((node) => node.name);

    // 分组模式必然存在非落地地区组；自动选择/故障转移仅使用非落地地区组，
    // 防止故障转移与海外 DNS fallback 被落地节点抢占，并允许前置代理安全引用这两个自动组。
    const defaultFallback: ProxyGroupCandidate[] =
        buildList<ProxyGroupCandidate>(suffixedCountryNames);

    return {
        defaultSelector: buildList<ProxyGroupCandidate>(
            PROXY_GROUPS.AUTO,
            PROXY_GROUPS.FALLBACK,
            landingGroups,
            suffixedCountryNames,
            hasLowCost && PROXY_GROUPS.LOW_COST,
            PROXY_GROUPS.MANUAL,
            "DIRECT"
        ),
        defaultProxies: buildList(
            PROXY_GROUPS.SELECT,
            landingGroups,
            suffixedCountryNames,
            hasLowCost && PROXY_GROUPS.LOW_COST,
            PROXY_GROUPS.MANUAL,
            "DIRECT"
        ),
        defaultProxiesDirect: buildList(
            "DIRECT",
            landingGroups,
            suffixedCountryNames,
            hasLowCost && PROXY_GROUPS.LOW_COST,
            PROXY_GROUPS.SELECT,
            PROXY_GROUPS.MANUAL
        ),
        defaultFallback,
        frontProxySelector: buildList(
            PROXY_GROUPS.AUTO,
            PROXY_GROUPS.FALLBACK,
            suffixedCountryNames,
            "DIRECT",
            !regexFilter && frontProxyNames
        ),
    };
}

/**
 * 根据功能开关和节点分类结果，构建各代理组所需的基础候选列表。
 * @param input - 详见 `BuildBaseListsInput`
 */
export function buildBaseLists({
    landing,
    landingNodes,
    landingCountryNames,
    lowCostNodes,
    nonLandingNodes,
    tailscaleNodes,
    regexFilter,
    regions,
}: BuildBaseListsInput): BaseLists {
    const suffixedCountryNames = regions.groupedCountries.map(countryGroupName);
    const landingGroups = landing
        ? [PROXY_GROUPS.LANDING, ...landingCountryNames.map(landingCountryGroupName)]
        : [];
    const hasLowCost = lowCostNodes.length > 0 || regexFilter;

    if (regions.mode === "flattened") {
        return buildFlattenedBaseLists({
            landingGroups,
            hasLowCost,
            flattenedNodeSource: buildFlattenedNodeSource(
                regions.flattenedNodes,
                landingNodes,
                tailscaleNodes,
                regexFilter
            ),
            flattenedNodes: regions.flattenedNodes,
        });
    }

    return buildGroupedBaseLists({
        landingGroups,
        regexFilter,
        hasLowCost,
        suffixedCountryNames,
        tailscaleNodes,
        nonLandingNodes,
    });
}
