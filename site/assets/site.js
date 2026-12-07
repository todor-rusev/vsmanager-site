import { SYSTEMS, formatBytes, architectureLabel, visitorSystem, loadLatest } from "./releases.js";
import { PRODUCTION_HOSTS, setupAnalytics } from "./analytics.js";

const config = window.VSM_SITE_CONFIG || {};
setupAnalytics(window, document, config.analytics);

const cards = [...document.querySelectorAll("[data-os]")];
const current = visitorSystem(navigator);
for (const card of cards) {
  if (card.dataset.os === current) card.classList.add("is-current");
  if (card.dataset.os === current) card.querySelector("h3")?.setAttribute("aria-label", `${SYSTEMS[current]}, your platform`);
}

export function renderDownloads(cards, result) {
  for (const card of cards) {
    const system = card.dataset.os;
    const output = card.querySelector("[data-release-state]");
    const links = card.querySelector("[data-links]");
    const matching = result.installers.filter(asset => asset.system === system);
    const storeAvailable = system === "windows" && config.windowsStoreAvailable === true;
    const storeButton = () => {
      const link = document.createElement("a");
      link.className = "button primary";
      link.href = "https://apps.microsoft.com/detail/9N4365X8K6VB";
      link.textContent = "Get it from Microsoft Store";
      link.dataset.storeProduct = "9N4365X8K6VB";
      return link;
    };
    if (!matching.length) {
      output.textContent = result.state === "unreachable" ? "Release feed could not be reached. Check the releases page." :
        result.state === "preview" ? "Local preview — public release availability is checked on the live site." :
        "No public installer for this platform is listed yet.";
      if (storeAvailable) {
        output.textContent = "Available on Microsoft Store. Check GitHub Releases for direct downloads.";
        if (!links.querySelector("[data-store-product]")) links.prepend(storeButton());
      }
      continue; // The direct release fallback remains usable.
    }
    output.textContent = `Available installer${matching.length === 1 ? "" : "s"}. Choose your architecture.`;
    const fragment = document.createDocumentFragment();
    if (storeAvailable) fragment.append(storeButton());
    for (const asset of matching) {
      const a = document.createElement("a");
      a.className = storeAvailable ? "button outline" : "button primary";
      a.href = asset.url;
      a.textContent = [`Download ${architectureLabel(system, asset.architecture)} from GitHub`, `v${asset.version}`, formatBytes(asset.size)].filter(Boolean).join(" · ");
      a.setAttribute("aria-label", `Download VS Manager for ${SYSTEMS[system]}, ${architectureLabel(system, asset.architecture)}, version ${asset.version}${asset.size === null ? "" : `, ${formatBytes(asset.size)}`}`);
      a.dataset.downloadOs = system;
      a.dataset.downloadArch = asset.architecture;
      a.dataset.downloadVersion = asset.version;
      fragment.append(a);
    }
    if (system === "windows" && matching.some(asset => asset.version === "1.0.6" && asset.architecture === "x64")) {
      output.textContent = "The direct Windows 1.0.6 x64 installer has no publisher signature. Windows may show an unknown publisher warning.";
    }
    links.replaceChildren(fragment);
  }
}

if (cards.length) {
  // Network-free local and staging previews; no production counts are faked.
  if (PRODUCTION_HOSTS.includes(location.hostname)) for (const card of cards) card.querySelector("[data-release-state]").textContent = "Checking public release availability…";
  const result = PRODUCTION_HOSTS.includes(location.hostname) ? await loadLatest() : { state: "preview", installers: [] };
  renderDownloads(cards, result);
}
