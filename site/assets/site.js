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
    if (!matching.length) {
      output.textContent = result.state === "unreachable" ? "Release feed could not be reached. Check the releases page." :
        result.state === "preview" ? "Local preview — public release availability is checked on the live site." :
        "No public installer for this platform is listed yet.";
      continue; // Honest fallback link remains usable.
    }
    output.textContent = `Available installer${matching.length === 1 ? "" : "s"}. Choose your architecture.`;
    const fragment = document.createDocumentFragment();
    for (const asset of matching) {
      const a = document.createElement("a");
      a.className = "button primary";
      a.href = asset.url;
      a.textContent = [`Download ${architectureLabel(system, asset.architecture)}`, `v${asset.version}`, formatBytes(asset.size)].filter(Boolean).join(" · ");
      a.setAttribute("aria-label", `Download VS Manager for ${SYSTEMS[system]}, ${architectureLabel(system, asset.architecture)}, version ${asset.version}${asset.size === null ? "" : `, ${formatBytes(asset.size)}`}`);
      a.dataset.downloadOs = system;
      a.dataset.downloadArch = asset.architecture;
      a.dataset.downloadVersion = asset.version;
      fragment.append(a);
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
