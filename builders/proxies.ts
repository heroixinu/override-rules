import type { ProxyNode } from "../types/proxy";
import type { ForceUDP } from "../types/args";

/** 仅覆写显式要求的 UDP 属性，不修改输入节点。 */
export function buildProxies(nodes: ProxyNode[], forceUDP: ForceUDP): ProxyNode[] {
    if (forceUDP === 1) return nodes;
    return nodes.map((node) => ({ ...node, udp: forceUDP === 2 }));
}
