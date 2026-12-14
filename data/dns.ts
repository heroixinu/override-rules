/**
 * DNS 相关的静态默认值。
 */

import { PROXY_GROUPS } from "./group-names";
import type { DnsFallbackFilter } from "../types/clash";

/**
 * 默认的 fake-ip 过滤域名列表：这些域名不会被 fake-ip 机制代理。
 */
export const FAKE_IP_FILTER: readonly string[] = [
    "geosite:connectivity-check",
    "Mijia Cloud",
    "dlg.io.mi.com",
    "localhost.ptlogin2.qq.com",
    "*.icloud.com",
    "*.stun.*.*",
    "*.stun.*.*.*",
    "*.lan",
    "*.localdomain",
    "*.example",
    "*.invalid",
    "*.localhost",
    "*.test",
    "*.local",
    "*.home.arpa",
    "time.*.com",
    "time.*.gov",
    "time.*.edu.cn",
    "time.*.apple.com",
    "time1.*.com",
    "time2.*.com",
    "time3.*.com",
    "time4.*.com",
    "time5.*.com",
    "time6.*.com",
    "time7.*.com",
    "ntp.*.com",
    "ntp1.*.com",
    "ntp2.*.com",
    "ntp3.*.com",
    "ntp4.*.com",
    "ntp5.*.com",
    "ntp6.*.com",
    "ntp7.*.com",
    "*.time.edu.cn",
    "*.ntp.org.cn",
    "+.pool.ntp.org",
    "time1.cloud.tencent.com",
    "stun.*.*",
    "stun.*.*.*",
    "swscan.apple.com",
    "mesu.apple.com",
    "music.163.com",
    "*.music.163.com",
    "*.126.net",
    "musicapi.taihe.com",
    "music.taihe.com",
    "songsearch.kugou.com",
    "trackercdn.kugou.com",
    "*.kuwo.cn",
    "api-jooxtt.sanook.com",
    "api.joox.com",
    "y.qq.com",
    "*.y.qq.com",
    "streamoc.music.tc.qq.com",
    "mobileoc.music.tc.qq.com",
    "isure.stream.qqmusic.qq.com",
    "dl.stream.qqmusic.qq.com",
    "aqqmusic.tc.qq.com",
    "amobile.music.tc.qq.com",
    "*.msftconnecttest.com",
    "*.msftncsi.com",
    "*.music.migu.cn",
    "music.migu.cn",
    "+.wotgame.cn",
    "+.wggames.cn",
    "+.wowsgame.cn",
    "+.wargaming.net",
    "*.*.*.srv.nintendo.net",
    "*.*.stun.playstation.net",
    "xbox.*.*.microsoft.com",
    "*.*.xboxlive.com",
    "*.ipv6.microsoft.com",
    "teredo.*.*.*",
    "teredo.*.*",
    "speedtest.cros.wr.pvp.net",
    "+.jjvip8.com",
    "www.douyu.com",
    "activityapi.huya.com",
    "activityapi.huya.com.w.cdngslb.com",
    "www.bilibili.com",
    "api.bilibili.com",
    "a.w.bilicdn1.com",
    "+.apt-agent.com",
];

/** 引导 DNS 服务器（纯 IP，避免域名型上游解析死循环）。 */
export const DEFAULT_BOOTSTRAP_DNS: readonly string[] = [
    "223.5.5.5",
    "119.29.29.29",
    "180.184.1.1",
];

/** 默认直连 DNS 服务器（纯 IP 国内加密 DoH，防 UDP 53 劫持且零 bootstrap 依赖）。 */
export const DEFAULT_NAMESERVERS: readonly string[] = [
    "https://223.5.5.5/dns-query#DIRECT",
    "https://120.53.53.53/dns-query#DIRECT",
];

/** 默认回退 DNS 服务器（显式经由「故障转移」组出口，纯 IP 加密上游避免 bootstrap 依赖）。 */
export const DEFAULT_FALLBACK_DNS: readonly string[] = [
    `https://1.1.1.1/dns-query#${PROXY_GROUPS.FALLBACK}`,
    `tls://8.8.8.8:853#${PROXY_GROUPS.FALLBACK}`,
];

/** Tailscale MagicDNS 解析地址。 */
export const TAILSCALE_MAGIC_DNS = "100.100.100.100#DIRECT";

/**
 * 默认 DNS 分流策略：
 * - 谷歌中国默认走代理，显式域名与规则集优先指向海外加密上游，避免拿到国内 CDN IP 后与代理出口错配；
 * - 私有与国内域名走国内加密 DoH；
 * - 其余海外与 GFW 域名直接走海外加密上游，减少冗余并发与泄漏。
 */
export const DEFAULT_NAMESERVER_POLICY: Readonly<Record<string, readonly string[]>> = {
    "dl.google.com": DEFAULT_FALLBACK_DNS,
    "+.googleapis.cn": DEFAULT_FALLBACK_DNS,
    "+.xn--ngstr-lra8j.com": DEFAULT_FALLBACK_DNS,
    "geosite:google-cn,google@cn": DEFAULT_FALLBACK_DNS,
    "geosite:private,cn,apple@cn,microsoft@cn,steam@cn": DEFAULT_NAMESERVERS,
    "geosite:geolocation-!cn,gfw": DEFAULT_FALLBACK_DNS,
};

/** 默认 fallback 过滤规则：拦截 CN IP、常见 Bogon/保留段及已知易污染域名。 */
export const DEFAULT_FALLBACK_FILTER: Readonly<{
    geoip: boolean;
    "geoip-code": string;
    geosite: readonly string[];
    ipcidr: readonly string[];
    domain: readonly string[];
}> = {
    geoip: true,
    "geoip-code": "CN",
    geosite: ["gfw"],
    ipcidr: [
        "::/128",
        "::1/128",
        "2001::/32",
        "0.0.0.0/8",
        "127.0.0.0/8",
        "169.254.0.0/16",
        "192.0.0.0/24",
        "192.0.2.0/24",
        "192.88.99.0/24",
        "198.18.0.0/15",
        "198.51.100.0/24",
        "203.0.113.0/24",
        "224.0.0.0/4",
        "240.0.0.0/4",
        "255.255.255.255/32",
    ],
    domain: ["+.githubusercontent.com", "+.googlevideo.com"],
} satisfies Readonly<DnsFallbackFilter>;
