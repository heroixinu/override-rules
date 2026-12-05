/**
 * 参数默认值的唯一来源。
 *
 * 若需修改脚本的默认行为（例如默认开启 IPv6），只需调整此处的取值。
 */
export const ARG_DEFAULTS = {
    /** 地区代理组类型：0=select，1=url-test，2=load-balance，3=fallback。 */
    groupType: 1,
    /** 地区节点数量小于该值时不生成地区组。 */
    countryThreshold: 2,
    /** 启用 IPv6 支持。 */
    ipv6Enabled: false,
    /** DNS AAAA 响应独立开关。 */
    dnsIpv6Enabled: false,
    /** 输出完整内核配置。 */
    fullConfig: false,
    /** 启用 TCP keep-alive。 */
    keepAliveEnabled: false,
    /** 使用 fake-ip 增强模式。 */
    fakeIPEnabled: false,
    /** QUIC 兼容参数，本 Fork 不全局拦截 UDP 443。 */
    quicEnabled: false,
    /** 使用正则过滤模式。 */
    regexFilter: false,
    /** 启用 TUN 模式。 */
    tunEnabled: false,
    /** 去广告规则来源：0=关闭，1=adrules.top，2=217heidai，3=AWAvenue。 */
    adblockSource: 3,
    /** 节点 UDP：0=关闭，1=保持原样，2=开启。 */
    forceUDP: 1,
    /** 额外 AI 规则集包含共享域名与 IP，默认不启用。 */
    aiServicesEnabled: false,
} as const;
