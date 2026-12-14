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
};
