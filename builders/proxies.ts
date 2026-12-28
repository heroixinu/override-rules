import { frontProxyCountryGroupName, PROXY_GROUPS } from "../data/group-names";
import type { ProxyNode } from "../types/proxy";
import type { ForceUDP } from "../types/args";

/** 按需覆写 UDP 属性及已识别地区落地节点的 `dialer-proxy`，不修改输入节点。 */
export function buildProxies(
    nodes: ProxyNode[],
    forceUDP: ForceUDP,
    landingCountryNodes: Record<string, ProxyNode[]> = {}
): ProxyNode[] {
    const dialerProxyByNodeName = new Map<string, string>();
    for (const [country, countryNodes] of Object.entries(landingCountryNodes)) {
        const frontProxyName = frontProxyCountryGroupName(country);
        for (const node of countryNodes) {
            dialerProxyByNodeName.set(node.name, frontProxyName);
        }
    }

    if (forceUDP === 1 && dialerProxyByNodeName.size === 0) return nodes;

    return nodes.map((node) => {
        const targetFrontProxy =
            node["dialer-proxy"] === PROXY_GROUPS.FRONT_PROXY
                ? dialerProxyByNodeName.get(node.name)
                : undefined;

        if (forceUDP === 1 && !targetFrontProxy) return node;

        return {
            ...node,
            ...(forceUDP !== 1 && { udp: forceUDP === 2 }),
            ...(targetFrontProxy && { "dialer-proxy": targetFrontProxy }),
        };
    });
}
