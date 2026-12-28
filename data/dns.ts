/**
 * DNS 相关的静态默认值。
 */

import { PROXY_GROUPS } from "./group-names";
import type { DnsFallbackFilter } from "../types/clash";

/**
 * 默认的 fake-ip 过滤域名列表：这些域名不会被 fake-ip 机制代理。
 *
 * 部分条目同步自 ShellCrash 的 fake_ip_filter.list：
 * https://github.com/juewuy/ShellCrash/blob/dev/public/fake_ip_filter.list
 */
export const FAKE_IP_FILTER: readonly string[] = [
    // 规则集
    "geosite:connectivity-check",
    "geosite:private",
    "geosite:cn",

    // 局域网与保留域名
    "*.lan",
    "*.localdomain",
    "*.example",
    "*.invalid",
    "*.localhost",
    "*.test",
    "*.local",
    "*.home.arpa",
    "*.direct",

    // NTP 时间同步
    "time.*.com",
    "time.*.gov",
    "time.*.edu.cn",
    "time.*.apple.com",
    "time-ios.apple.com",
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

    // STUN / Teredo
    "*.stun.*.*",
    "*.stun.*.*.*",
    "+.stun.*.*",
    "+.stun.*.*.*",
    "+.stun.*.*.*.*",
    "+.stun.*.*.*.*.*",
    "stun.*.*",
    "stun.*.*.*",
    "*.*.stun.playstation.net",
    "teredo.*.*.*",
    "teredo.*.*",

    // Apple 软件更新与 iCloud
    "*.icloud.com",
    "swscan.apple.com",
    "mesu.apple.com",
    "swquery.apple.com",
    "swdownload.apple.com",
    "swcdn.apple.com",
    "swdist.apple.com",

    // 网易云音乐
    "music.163.com",
    "*.music.163.com",
    "*.126.net",

    // 百度音乐
    "musicapi.taihe.com",
    "music.taihe.com",

    // 酷狗音乐
    "songsearch.kugou.com",
    "trackercdn.kugou.com",

    // 酷我音乐
    "*.kuwo.cn",

    // JOOX 音乐
    "api-jooxtt.sanook.com",
    "api.joox.com",
    "joox.com",

    // QQ 音乐
    "y.qq.com",
    "*.y.qq.com",
    "streamoc.music.tc.qq.com",
    "mobileoc.music.tc.qq.com",
    "isure.stream.qqmusic.qq.com",
    "dl.stream.qqmusic.qq.com",
    "aqqmusic.tc.qq.com",
    "amobile.music.tc.qq.com",

    // 咪咕音乐
    "*.music.migu.cn",
    "music.migu.cn",

    // Windows 网络连接检测
    "*.msftconnecttest.com",
    "+.msftconnecttest.com",
    "*.msftncsi.com",
    "+.msftncsi.com",

    // QQ / 微信登录
    "localhost.ptlogin2.qq.com",
    "localhost.sec.qq.com",
    "localhost.*.weixin.qq.com",
    "+.kk-rays.com",

    // Steam
    "+.steamcontent.com",

    // Nintendo Switch
    "*.*.*.srv.nintendo.net",
    "+.srv.nintendo.net",
    "*.n.n.srv.nintendo.net",
    "+.cdn.nintendo.net",

    // Microsoft Xbox
    "xbox.*.*.microsoft.com",
    "xbox.*.microsoft.com",
    "*.*.xboxlive.com",
    "xnotify.xboxlive.com",
    "*.ipv6.microsoft.com",

    // Wotgame / Battle.net
    "+.battle.net",
    "+.battlenet.com.cn",
    "+.wotgame.cn",
    "+.wggames.cn",
    "+.wowsgame.cn",
    "+.wargaming.net",

    // Golang 模块代理
    "proxy.golang.org",

    // Linksys 路由器
    "heartbeat.belkin.com",
    "*.linksys.com",
    "*.linksyssmartwifi.com",

    // ASUS 路由器
    "*.router.asus.com",

    // Google
    "lens.l.google.com",
    "na.b.g-tun.com",

    // Final Fantasy XIV
    "*.square-enix.com",
    "*.finalfantasyxiv.com",
    "*.ffxiv.com",
    "*.ff14.sdo.com",
    "ff.dorado.sdo.com",

    // Bilibili
    "*.mcdn.bilivideo.cn",
    "www.bilibili.com",
    "api.bilibili.com",
    "a.w.bilicdn1.com",

    // Disney Plus
    "+.media.dssott.com",

    // shark007 Codecs
    "shark007.net",

    // 米家 / 小米
    "Mijia Cloud",
    "dlg.io.mi.com",
    "+.market.xiaomi.com",

    // 招商银行
    "+.cmbchina.com",
    "+.cmbimg.com",

    // AdGuard
    "adguardteam.github.io",
    "adrules.top",
    "anti-ad.net",
    "local.adguard.org",
    "static.adtidy.org",

    // 迅雷
    "+.sandai.net",
    "+.n0808.com",

    // VoWiFi / WiFi Calling
    "+.3gppnetwork.org",
    "+.pub.3gppnetwork.org",
    "gspe1-ssl.ls.apple.com",
    "+.wo.vzwwo.com",
    "+.vowifi.jio.com",
    "+.wlan.three.com.hk",
    "+.wlan.three.com.mo",
    "+.ims.beeline.kz",
    "+.vowifi.mobifone.vn",
    "+.weconnect.globe.com.ph",
    "+.vowifi.mtnirancell.ir",
    "+.vowifi.rm-n.jp",

    // 网易 UU 加速器
    "+.uu.163.com",
    "ps.res.netease.com",

    // 向日葵远程控制
    "+.oray.com",
    "+.orayimg.com",

    // LOL 语音
    "+.gcloudcs.com",
    "+.gcloudsdk.com",

    // DDNS
    "+.dynv6.net",

    // 国内直播
    "+.jjvip8.com",
    "www.douyu.com",
    "activityapi.huya.com",
    "activityapi.huya.com.w.cdngslb.com",

    // 其他
    "speedtest.cros.wr.pvp.net",
    "+.apt-agent.com",
    "tailscale.com",
    "*.tailscale.com",
];

/** 引导 DNS 服务器（纯 IP，避免域名型上游解析死循环）。 */
export const DEFAULT_BOOTSTRAP_DNS: readonly string[] = [
    "223.5.5.5",
    "119.29.29.29",
    "180.184.1.1",
];

/** 默认直连 DNS 服务器（纯 IP 国内加密 DoH，不附加 `#DIRECT` 避免触发 OpenClash 防回环正则误判）。 */
export const DEFAULT_NAMESERVERS: readonly string[] = [
    "https://223.5.5.5/dns-query",
    "https://120.53.53.53/dns-query",
];

/** 默认回退 DNS 服务器（显式经由「故障转移」组出口，纯 IP 加密上游避免 bootstrap 依赖）。 */
export const DEFAULT_FALLBACK_DNS: readonly string[] = [
    `https://1.1.1.1/dns-query#${PROXY_GROUPS.FALLBACK}`,
    `https://8.8.8.8/dns-query#${PROXY_GROUPS.FALLBACK}`,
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
    ipcidr: readonly string[];
    domain: readonly string[];
}> = {
    geoip: true,
    "geoip-code": "CN",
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
