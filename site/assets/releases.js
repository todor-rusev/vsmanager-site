export const REPOSITORY = "todor-rusev/vsmanager";
export const STORE_PRODUCT_ID = "9N4365X8K6VB";
export const STORE_URL = `https://apps.microsoft.com/detail/${STORE_PRODUCT_ID}`;
export const RELEASES = `https://github.com/${REPOSITORY}/releases`;
export const LATEST_API = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
export const SYSTEMS = Object.freeze({ windows: "Windows", mac: "macOS", linux: "Linux" });
const extensions = { windows: "exe", mac: "dmg", linux: "deb" };

// Production Electron shell naming, also accepting GitHub's space-to-dash
// asset normalization. Strict installer allowlist excludes QA, update YAML,
// blockmaps, macOS updater ZIPs, source and npm archives.
const installerName = /^vs[ -]?manager-(\d+\.\d+\.\d+)-(windows|mac|linux)-(x64|arm64|amd64)\.(exe|dmg|deb)$/i;

export function classifyInstaller(asset) {
  if (typeof asset?.name !== "string" || asset.state !== "uploaded") return null;
  const match = installerName.exec(asset.name);
  if (!match) return null;
  const [, version, system, assetArch, extension] = match.map(part => part.toLowerCase());
  if (extensions[system] !== extension || (assetArch === "amd64" && system !== "linux")) return null;
  const architecture = assetArch === "amd64" ? "x64" : assetArch;
  let url;
  try { url = new URL(asset.browser_download_url); } catch { return null; }
  if (url.origin !== "https://github.com" || url.username || url.password || url.search || url.hash ||
    !url.pathname.toLowerCase().startsWith(`/${REPOSITORY}/releases/download/`)) return null;
  const parts = url.pathname.split("/");
  if (parts.length !== 7) return null;
  try {
    if (decodeURIComponent(parts.at(-1)).replaceAll(" ", "-").toLowerCase() !== asset.name.replaceAll(" ", "-").toLowerCase()) return null;
  } catch { return null; }
  return { id: asset.id, name: asset.name, version, system, architecture, extension, url: url.href,
    size: Number.isSafeInteger(asset.size) && asset.size > 0 ? asset.size : null,
    downloadCount: Number.isSafeInteger(asset.download_count) && asset.download_count >= 0 ? asset.download_count : null };
}

// The public release feed supplies metadata, not Authenticode verification.
// A release-agent-confirmed version/architecture is needed for a direct EXE.
export function windowsInstallerSigning(asset, verifications = {}) {
  if (asset?.system !== "windows") return null;
  const key = `${asset.version}/${asset.architecture}`;
  const status = Object.hasOwn(verifications, key) ? verifications[key] : "pending";
  return status === "signed" || status === "unsigned" ? status : "pending";
}

export function installersInRelease(release) {
  if (!release || release.draft !== false || release.prerelease !== false || !Array.isArray(release.assets)) return [];
  return release.assets.map(classifyInstaller).filter(Boolean);
}

export function formatBytes(bytes) {
  if (bytes === null) return "";
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`;
}

export function architectureLabel(system, arch) {
  if (system === "mac") return arch === "arm64" ? "Apple silicon" : "Intel";
  return arch === "arm64" ? "ARM64" : "x64";
}

export function visitorSystem(nav) {
  const ua = nav.userAgent || "";
  if (/android|iphone|ipad|ipod|mobile/i.test(ua)) return null;
  const platform = `${nav.userAgentData?.platform || ""} ${nav.platform || ""} ${ua}`;
  if (/win/i.test(platform)) return "windows";
  if (/mac/i.test(platform)) return "mac";
  if (/linux|x11/i.test(platform) && !/cros/i.test(platform)) return "linux";
  return null;
}

export async function visitorMacArchitecture(nav) {
  const hints = nav.userAgentData;
  if (visitorSystem(nav) !== "mac" || hints?.platform !== "macOS" ||
      typeof hints.getHighEntropyValues !== "function") return null;
  try {
    const { architecture, bitness } = await hints.getHighEntropyValues(["architecture", "bitness"]);
    if (bitness !== "64") return null;
    if (architecture === "arm") return "arm64";
    if (architecture === "x86") return "x64";
  } catch {
    // Both installers stay equally visible if the browser withholds the hints.
  }
  return null;
}

export async function loadLatest(fetcher = fetch) {
  try {
    const response = await fetcher(LATEST_API, { headers: { Accept: "application/vnd.github+json" },
      credentials: "omit", signal: AbortSignal.timeout(8000) });
    if (response.status === 404) return { state: "none", installers: [] };
    if (!response.ok) return { state: "unreachable", installers: [] };
    const release = await response.json();
    const installers = installersInRelease(release);
    const versions = [...new Set(installers.map(asset => asset.version))];
    const publishedAt = typeof release.published_at === "string" && Number.isFinite(Date.parse(release.published_at)) ? release.published_at : null;
    return { state: installers.length ? "ready" : "none", installers, ...(versions.length === 1 ? { release: { version: versions[0], publishedAt } } : {}) };
  } catch { return { state: "unreachable", installers: [] }; }
}
