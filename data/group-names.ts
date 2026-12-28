/**
 * 代理组的展示名称与命名辅助函数。
 */

/** 地区代理组名称的统一后缀，例如「香港」→「香港节点」。 */
const NODE_SUFFIX = "节点";

/** 地区落地组名称的统一后缀，例如「德国」→「德国落地」。 */
const LANDING_SUFFIX = "落地";

/** 地区前置组名称的统一后缀，例如「美国」→「美国前置」。 */
const FRONT_PROXY_SUFFIX = "前置";

/** 所有策略组的显示名称。 */
export const PROXY_GROUPS = {
    SELECT: "选择代理",
    MANUAL: "手动选择",
    AUTO: "自动选择",
    FALLBACK: "故障转移",
    LANDING: "落地节点",
    LOW_COST: "低倍率节点",
    FRONT_PROXY: "前置代理",
    STATIC_RESOURCES: "静态资源",
    NETWORK_TEST: "网络测试",
    REGION_DETECTION: "地区检测",
    DEVELOPER: "开发者服务",
    GAME_SERVICE: "游戏服务",
    HTTPDNS: "HTTPDNS",
    PAYMENT_ECOMMERCE: "支付电商",
    OPENCODE: "OpenCode",
    ONEDRIVE: "OneDrive",
    BING_COPILOT: "Bing/Copilot",
    STEAM_DOWNLOAD: "Steam下载代理",
    XUNLEI: "迅雷",
    PT_BT_TRACKER: "PT/BT/Tracker",
    VOWIFI: "VoWiFi/WiFi Calling",
    AI_SERVICE: "AI服务",
    CRYPTO: "加密货币",
    FINANCE: "金融服务",
    APPLE: "苹果服务",
    GOOGLE: "谷歌服务",
    GOOGLE_CN: "谷歌中国",
    MICROSOFT: "微软服务",
    BILIBILI: "哔哩哔哩",
    XBOX: "Xbox",
    TAILSCALE: "Tailscale",
    GITHUB: "Github",
    YOUTUBE: "Youtube",
    NETFLIX: "Netflix",
    TIKTOK: "TikTok",
    SPOTIFY: "Spotify",
    TELEGRAM: "Telegram",
    TELEGRAM_US: "Telegram-美",
    TELEGRAM_EU: "Telegram-欧",
    TELEGRAM_SG: "Telegram-新",
    TWITTER: "Twitter",
    WEIBO: "新浪微博",
    PIKPAK: "PikPak网盘",
    SOGOU_INPUT: "搜狗输入法",
    AD_BLOCK: "广告拦截",
    GLOBAL: "GLOBAL",
    FINAL: "Final",
} as const;

/**
 * 将纯地区名转换为带后缀的代理组名称。
 * @param country - 纯地区名（不含后缀），例如「香港」
 */
export function countryGroupName(country: string): string {
    return `${country}${NODE_SUFFIX}`;
}

/**
 * 将纯地区名转换为带落地后缀的代理组名称。
 * @param country - 纯地区名（不含后缀），例如「德国」
 */
export function landingCountryGroupName(country: string): string {
    return `${country}${LANDING_SUFFIX}`;
}

/**
 * 将纯地区名转换为带前置后缀的代理组名称。
 * @param country - 纯地区名（不含后缀），例如「美国」
 */
export function frontProxyCountryGroupName(country: string): string {
    return `${country}${FRONT_PROXY_SUFFIX}`;
}
