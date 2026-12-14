/**
 * 域名嗅探（sniffer）配置。
 */

import type { SnifferConfig } from "../types/clash";

export const snifferConfig: SnifferConfig = {
    sniff: {
        TLS: {
            ports: [443, 8443],
        },
        HTTP: {
            ports: [80, "8080-8880"],
        },
        QUIC: {
            ports: [443, 8443],
        },
    },
    "override-destination": true,
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    "skip-domain": [
        "Mijia Cloud",
        "dlg.io.mi.com",
        "+.push.apple.com",
        "+.oray.com",
        "+.sunlogin.net",
    ],
    // 跳过私网段与 Telegram 核心网段，避免内网服务与 MTProto 协议无效嗅探增加首包延迟
    "skip-dst-address": [
        "10.0.0.0/8",
        "172.16.0.0/12",
        "192.168.0.0/16",
        "100.64.0.0/10",
        "fc00::/7",
        "5.28.192.0/21",
        "91.105.192.0/23",
        "91.108.4.0/22",
        "91.108.8.0/21",
        "91.108.16.0/21",
        "91.108.56.0/22",
        "95.161.64.0/20",
        "149.154.160.0/20",
        "185.76.151.0/24",
        "2001:67c:4e8::/48",
        "2001:b28:f23c::/47",
        "2001:b28:f23f::/48",
        "2a0a:f280::/32",
    ],
};
