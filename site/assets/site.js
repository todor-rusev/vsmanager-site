import { SYSTEMS, RELEASES, STORE_URL, STORE_PRODUCT_ID, windowsInstallerSigning, formatBytes, architectureLabel, visitorSystem, visitorMacArchitecture, loadLatest } from "./releases.js";
import { PRODUCTION_HOSTS, setupAnalytics } from "./analytics.js";
import { setupCommunity } from "./community.js";
import { setupWriting, loadAccount, signInUrl } from "./community-write.js";
import { openDiscussion, discussionFromHash } from "./community-discussion.js";

const config = window.VSM_SITE_CONFIG || {};
setupAnalytics(window, document, config.analytics);
{
  // Reading first, then the account bar and the reply buttons under the items.
  const live = PRODUCTION_HOSTS.includes(location.hostname);
  const api = config.communityApi && new URL(config.communityApi).origin;
  const reload = () => setupCommunity(document, config.communityApi, live);
  // A discussion opens on the site; GitHub stays one click away inside it.
  const open = async (id, fallbackUrl = null) => {
    const account = await loadAccount(api);
    return openDiscussion(document, api, id, { account, fallbackUrl, signInHref: account?.signedOut ? signInUrl(api, location) : null });
  };
  if (live && api) {
    document.querySelector("[data-community]")?.addEventListener("click", event => {
      const title = event.target.closest?.("[data-discussion-id] a.community-title");
      if (!title || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(title.closest("[data-discussion-id]").getAttribute("data-discussion-id"), title.href);
    });
    const shown = () => { const id = discussionFromHash(location.hash); if (id && !document.querySelector(".thread-dialog")) open(id); };
    window.addEventListener("popstate", () => { if (!discussionFromHash(location.hash)) document.querySelector(".thread-dialog")?.close(); else shown(); });
    shown();
  }
  reload().then(() => setupWriting(document, api, live, { system: visitorSystem(navigator), reload, open }));
}

const cards = [...document.querySelectorAll("[data-os]")];
const current = visitorSystem(navigator);
for (const card of cards) {
  if (card.dataset.os === current) card.classList.add("is-current");
  if (card.dataset.os === current) card.querySelector("h3")?.setAttribute("aria-label", `${SYSTEMS[current]}, your platform`);
}

const metadata=asset=>[formatBytes(asset.size),`v${asset.version}`].filter(Boolean).join(" · ");
function installerLink(system,asset,caption,appearance) {
  const a=document.createElement("a");a.className=appearance;a.href=asset.url;a.textContent=caption;
  a.setAttribute("aria-label",`Download VS Manager for ${SYSTEMS[system]}, ${architectureLabel(system,asset.architecture)}, version ${asset.version}${asset.size===null?"":`, ${formatBytes(asset.size)}`}, from GitHub`);
  a.dataset.downloadOs=system;a.dataset.downloadArch=asset.architecture;a.dataset.downloadVersion=asset.version;return a;
}
function fallbackLink(system,appearance="button outline") {
  const link=document.createElement("a");link.className=appearance;link.href=RELEASES;link.textContent="View GitHub releases ↗";link.dataset.releaseFallback=system;return link;
}
function storeAction() {
  const text=document.createElement("span");text.textContent="Microsoft Store";
  const badge=document.createElement("span");badge.className="recommended-badge";badge.textContent="✓ Recommended";
  const link=document.createElement("a");link.className="button primary store-action";link.href=STORE_URL;link.dataset.storeProduct=STORE_PRODUCT_ID;
  link.setAttribute("aria-label","Get it from Microsoft Store, recommended");
  link.append(text,badge);return link;
}
// The initial control is a button, not a download URL: no modifier click
// or context-menu shortcut can start the transfer before the notice.
function showUnsignedNotice(asset, trigger, storeAvailable) {
  const dialog=document.createElement("dialog");
  dialog.className="unsigned-download-dialog";
  dialog.setAttribute("aria-labelledby","unsigned-download-title");
  dialog.setAttribute("aria-describedby","unsigned-download-description");
  const icon=document.createElement("span");icon.className="unsigned-notice-icon";icon.textContent="!";icon.setAttribute("aria-hidden","true");
  const title=document.createElement("h2");title.id="unsigned-download-title";title.textContent="Before you download";
  const description=document.createElement("p");description.id="unsigned-download-description";
  description.textContent="The Windows installer from GitHub is not digitally signed. Windows may show an unknown publisher warning.";
  const note=document.createElement("p");note.className="unsigned-notice-detail";
  note.textContent=storeAvailable?"We recommend the Microsoft Store version. You can choose either source or cancel the download.":"You can continue with the direct installer or cancel the download.";
  const actions=document.createElement("div");actions.className="unsigned-notice-actions";
  const direct=installerLink("windows",asset,"Download from GitHub",storeAvailable?"button outline":"button primary");
  const cancel=document.createElement("button");cancel.type="button";cancel.className="notice-cancel";cancel.textContent="Cancel";
  const close=()=>{if(typeof dialog.close==="function"&&dialog.open)dialog.close();else{dialog.remove();trigger.focus();}};
  if(storeAvailable){const store=storeAction();store.addEventListener("click",close);actions.append(store);}
  actions.append(direct,cancel);
  cancel.addEventListener("click",close);direct.addEventListener("click",close);
  dialog.addEventListener("close",()=>{dialog.remove();if(trigger.isConnected)trigger.focus();},{once:true});
  dialog.append(icon,title,description,note,actions);
  document.body.append(dialog);
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  // Prefer the recommended channel, or the non-downloading choice.
  (storeAvailable?actions.querySelector("[data-store-product]"):cancel).focus();
}
function installerControl(system,asset,caption,appearance,storeAvailable,signing) {
  if(signing==="pending")throw Error("Unverified Windows installer cannot be linked");
  if(signing!=="unsigned")return installerLink(system,asset,caption,appearance);
  const trigger=document.createElement("button");trigger.type="button";trigger.className=appearance;trigger.textContent=caption;
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.dataset.event="windows_unsigned_notice_open";
  trigger.dataset.unsignedDownloadPrompt="true";
  trigger.addEventListener("click",()=>showUnsignedNotice(asset,trigger,storeAvailable));
  return trigger;
}
function directAlternative(asset,system,withArch,signing) {
  const wrapper=document.createElement("p");wrapper.className="direct-channel";
  const link=installerControl(system,asset,withArch?`or download ${architectureLabel(system,asset.architecture)} from GitHub`:"or download from GitHub","direct-download",true,signing);
  const details=document.createElement("span");details.textContent=" · "+metadata(asset);wrapper.append(link,details);return wrapper;
}
export function renderDownloads(cards, result, availability=config, macArchitecture=null) {
  const summary=document.querySelector("[data-release-summary]");
  if(summary){const versions=[...new Set(result.installers.map(a=>a.version))],version=result.release?.version??(versions.length===1?versions[0]:null);summary.hidden=!version;summary.textContent=version?`Newest release: v${version}${result.release?.publishedAt?` · ${new Date(result.release.publishedAt).toLocaleDateString("en-GB")}`:""}`:"";}
  for (const card of cards) {
    const system = card.dataset.os;
    const output = card.querySelector("[data-release-state]");
    const links = card.querySelector("[data-links]");
    const allMatching = result.installers.filter(asset => asset.system === system).sort((a,b)=>system==="mac"?(a.architecture==="arm64"?-1:1)-(b.architecture==="arm64"?-1:1):(a.architecture==="x64"?-1:1)-(b.architecture==="x64"?-1:1));
    const signatures=availability.windowsInstallerSignatures ?? config.windowsInstallerSignatures ?? {};
    const signing=asset=>windowsInstallerSigning(asset,signatures);
    const pending=allMatching.filter(asset=>signing(asset)==="pending");
    const matching=allMatching.filter(asset=>signing(asset)!=="pending");
    const storeAvailable = system === "windows" && availability.windowsStoreAvailable === true;
    const fragment=document.createDocumentFragment();output.classList.remove("unsigned-note","is-pending");
    const addListing=()=>{
      if(storeAvailable){const direct=document.createElement("p");direct.className="direct-channel";direct.append(fallbackLink(system,"direct-download"));fragment.append(direct);}
      else fragment.append(fallbackLink(system));
    };
    const pendingMessage=()=>pending.length===allMatching.length
      ? "Direct Windows downloads are awaiting signature verification."
      : `Signature verification is pending for ${pending.map(a=>architectureLabel(system,a.architecture)).join(", ")}.`;
    if(storeAvailable)fragment.append(storeAction());
    if (!matching.length) {
      output.classList.add("is-pending");
      output.textContent = pending.length ? (storeAvailable ? "Available on Microsoft Store. " : "")+pendingMessage() :
        storeAvailable ? "Available on Microsoft Store; check GitHub for direct downloads." :
        result.state === "unreachable" ? "Release feed could not be reached. Check the releases page." :
        result.state === "preview" ? "Local preview — public release availability is checked on the live site." :
        "No public installer for this platform is listed yet.";
      addListing();links.replaceChildren(fragment);continue;
    }
    if(storeAvailable){for(const asset of matching)fragment.append(directAlternative(asset,system,allMatching.length>1,signing(asset)));}
    else if(system==="mac"){
      const preferred=matching.find(asset=>asset.architecture===macArchitecture);
      for(const asset of matching){
        const label=`Download for ${architectureLabel(system,asset.architecture)}`;
        const link=installerLink(system,asset,label,!preferred||asset===preferred?"button primary":"button outline");
        if(asset===preferred){
          const badge=document.createElement("span");badge.className="mac-match-badge";badge.textContent="For this Mac";
          link.classList.add("mac-download-match");
          link.setAttribute("aria-label",link.getAttribute("aria-label")+", recommended for this Mac");
          link.append(badge);
        }
        fragment.append(link);
      }
    }else for(const [i,asset] of matching.entries()){
      const label=allMatching.length>1?`Download · ${architectureLabel(system,asset.architecture)}`:`Download for ${SYSTEMS[system]}`;
      fragment.append(installerControl(system,asset,label,i===0?"button primary":"button outline",false,signing(asset)));
    }
    const sharedVersion=matching.every(asset=>asset.version===matching[0].version);
    const details=storeAvailable?"":matching.length===1?metadata(matching[0]):sharedVersion?[...matching.map(asset=>`${architectureLabel(system,asset.architecture)} ${formatBytes(asset.size)}`.trim()),`v${matching[0].version}`].join(" · "):matching.map(asset=>`${architectureLabel(system,asset.architecture)} ${metadata(asset)}`).join(" · ");
    const messages=[details];
    const unsigned=matching.filter(asset=>signing(asset)==="unsigned");
    if(unsigned.length){
      const label=allMatching.length>1?unsigned.map(asset=>architectureLabel(system,asset.architecture)).join(", ")+" Windows installer":"direct Windows installer";
      messages.push(`The ${label}${unsigned.length>1?"s are":" is"} unsigned. Windows may show an unknown publisher warning.`);
      output.classList.add("unsigned-note");
    }
    if(pending.length){messages.push(pendingMessage());output.classList.add("is-pending");addListing();}
    output.textContent=messages.filter(Boolean).join(" · ");
    links.replaceChildren(fragment);
  }
}

if (cards.length) {
  // Network-free local and staging previews; no production counts are faked.
  if (PRODUCTION_HOSTS.includes(location.hostname)) for (const card of cards) card.querySelector("[data-release-state]").textContent = "Checking public release availability…";
  const [result, macArchitecture] = await Promise.all([
    PRODUCTION_HOSTS.includes(location.hostname) ? loadLatest() : { state: "preview", installers: [] },
    cards.some(card=>card.dataset.os==="mac") ? visitorMacArchitecture(navigator) : null,
  ]);
  renderDownloads(cards, result, config, macArchitecture);
}
