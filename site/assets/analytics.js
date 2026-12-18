export const PRODUCTION_HOSTS = Object.freeze(["vibestaffmanager.com", "www.vibestaffmanager.com"]);
const buttonEvents = new Set(["download_section", "explore_workflow", "demo_launch_click", "windows_unsigned_notice_open"]);
const osValues = new Set(["windows", "mac", "linux"]);
const archValues = new Set(["x64", "arm64"]);

export function trackingAllowed(hostname, nav, config) {
  if (!PRODUCTION_HOSTS.includes(hostname) || nav.doNotTrack === "1" || nav.globalPrivacyControl === true) return false;
  if (config?.provider !== "umami" || !/^[a-f0-9-]{36}$/i.test(config.websiteId)) return false;
  try { const url = new URL(config.scriptUrl); return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash; }
  catch { return false; }
}

// Only bounded, product-level events. No email, distinct ID, chat contents,
// arbitrary URL parameters, credentials or full download URL in event data.
export function eventForLink(data) {
  if (data.storeProduct === "9N4365X8K6VB") return { name: "installer_download_click", properties: { os: "windows", channel: "microsoft_store" } };
  if (buttonEvents.has(data.event)) return { name: data.event, properties: {} };
  if (osValues.has(data.releaseFallback)) return { name: "release_listing_click", properties: { os: data.releaseFallback } };
  if (!osValues.has(data.downloadOs) || !archValues.has(data.downloadArch) || !/^\d+\.\d+\.\d+$/.test(data.downloadVersion)) return null;
  return { name: "installer_download_click", properties: { os: data.downloadOs, architecture: data.downloadArch, version: data.downloadVersion, channel: "github" } };
}

function originOnly(value) {
  try { return new URL(value).origin; } catch { return ""; }
}

// Umami's before-send hook keeps referrers at origin granularity and strips
// search and fragments. This deliberately does not collect arbitrary UTM
// strings. If campaign statistics are later needed, use an allowlisted set.
export function sanitizeAnalytics(type, payload) {
  if (!payload || typeof payload !== "object" || type !== "event") return false;
  const result = {};
  for (const key of ["website", "hostname", "language", "screen", "title", "url", "referrer", "name"]) {
    if (typeof payload[key] === "string") result[key] = payload[key];
  }
  if (typeof result.url === "string") result.url = result.url.split(/[?#]/, 1)[0];
  if (typeof result.referrer === "string") result.referrer = originOnly(result.referrer);
  if (!result.name) return result;
  if (buttonEvents.has(result.name) || result.name === "team_video_start") return result;
  const data = payload.data || {};
  if (result.name === "release_listing_click" && osValues.has(data.os)) return { ...result, data: { os: data.os } };
  if (result.name === "installer_download_click" && data.channel === "microsoft_store" && data.os === "windows")
    return { ...result, data: { os: "windows", channel: "microsoft_store" } };
  if (result.name === "installer_download_click" && osValues.has(data.os) && archValues.has(data.architecture) && /^\d+\.\d+\.\d+$/.test(data.version))
    return { ...result, data: { os: data.os, architecture: data.architecture, version: data.version, channel: "github" } };
  return false;
}

export function setupAnalytics(win, doc, config) {
  if (!trackingAllowed(win.location.hostname, win.navigator, config)) return false;
  win.vsmAnalyticsBeforeSend = sanitizeAnalytics;
  const script = doc.createElement("script");
  script.src = config.scriptUrl;
  script.defer = true;
  script.dataset.websiteId = config.websiteId;
  script.dataset.domains = PRODUCTION_HOSTS.join(",");
  script.dataset.excludeSearch = "true";
  script.dataset.excludeHash = "true";
  script.dataset.doNotTrack = "true";
  script.dataset.beforeSend = "vsmAnalyticsBeforeSend";
  const video = doc.querySelector("#team-film video");
  video?.addEventListener("playing", () => {
    const trackStart = () => win.umami?.track?.("team_video_start");
    if (win.umami?.track) trackStart();
    else script.addEventListener("load", trackStart, { once: true });
  }, { once: true });
  doc.head.append(script);
  doc.addEventListener("click", event => {
    const link = event.target.closest?.("a,button[data-event]");
    if (!link) return;
    const detail = eventForLink(link.dataset);
    if (detail) win.umami?.track?.(detail.name, detail.properties);
  });
  return true;
}
