// "What people are saying": public GitHub Discussions and open problems,
// read through our own Worker (the browser never needs a GitHub token).
// Every text is set with textContent, so a title can never become markup.
// Without JavaScript, or when the Worker is down, the static GitHub links in
// the section stay usable.

const TABS = Object.freeze([
  { key: "ideas", label: "Ideas", empty: "No ideas yet. Be the first to suggest one." },
  { key: "questions", label: "Questions", empty: "No questions yet." },
  { key: "problems", label: "Known problems", empty: "No open problems are reported." },
]);
const SHOWN = 6;

export async function loadCommunity(endpoint, fetcher = fetch) {
  try {
    const response = await fetcher(endpoint, { credentials: "omit", signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.json();
    return body && TABS.every(tab => Array.isArray(body[tab.key])) ? body : null;
  } catch { return null; }
}

function relative(iso, now) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const days = Math.floor((now - then) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(then).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function safeGitHubLink(value) {
  try { const url = new URL(value); return url.origin === "https://github.com" ? url.href : null; } catch { return null; }
}

function item(doc, entry, kind, now) {
  const href = safeGitHubLink(entry.url);
  if (!href || typeof entry.title !== "string") return null;
  const li = doc.createElement("li");
  const a = doc.createElement("a");
  a.href = href; a.className = "community-title"; a.textContent = entry.title;
  a.rel = "noopener"; a.target = "_blank";
  const meta = doc.createElement("span");
  meta.className = "community-meta";
  const parts = [];
  parts.push(`${Number(entry.comments) || 0} ${Number(entry.comments) === 1 ? "reply" : "replies"}`);
  if (kind === "questions" && entry.answered) parts.push("answered");
  const when = relative(entry.updatedAt || entry.createdAt, now);
  if (when) parts.push(when);
  meta.textContent = parts.join(" · ");
  li.append(a);
  // A few lines of the post itself, as text; the stylesheet clamps them.
  if (typeof entry.excerpt === "string" && entry.excerpt.trim()) {
    const excerpt = doc.createElement("p");
    excerpt.className = "community-excerpt"; excerpt.textContent = entry.excerpt.trim().slice(0, 300);
    li.append(excerpt);
  }
  li.append(meta);
  // Votes have their own place: a signed-in page turns it into the ▲ button.
  const upvotes = Number.isSafeInteger(entry.upvotes) && entry.upvotes > 0 ? entry.upvotes : 0;
  if (kind !== "problems" && upvotes) {
    const votes = doc.createElement("span");
    votes.className = "community-votes"; votes.textContent = `▲ ${upvotes}`;
    li.append(votes);
  }
  // A discussion can be answered from the site once the visitor signs in.
  if (kind !== "problems" && typeof entry.id === "string" && /^[A-Za-z0-9_=-]{1,100}$/.test(entry.id)) {
    li.setAttribute("data-discussion-id", entry.id);
    li.setAttribute("data-discussion-title", entry.title);
    li.setAttribute("data-discussion-upvotes", String(upvotes));
  }
  return li;
}

export function renderCommunity(section, data, now = Date.now()) {
  const doc = section.ownerDocument;
  const panel = section.querySelector("[data-community-panel]");
  const status = section.querySelector("[data-community-status]");
  if (!panel) return;
  if (!data) {
    if (status) status.textContent = "The latest discussions could not be loaded here. They are always on GitHub.";
    return;
  }
  const tablist = doc.createElement("div");
  tablist.className = "community-tabs"; tablist.setAttribute("role", "tablist"); tablist.setAttribute("aria-label", "Community topics");
  const panels = [];
  const buttons = TABS.map((tab, index) => {
    const button = doc.createElement("button");
    button.type = "button"; button.id = `community-tab-${tab.key}`; button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `community-list-${tab.key}`);
    const count = data[tab.key].length;
    button.textContent = count ? `${tab.label} (${count})` : tab.label;
    const list = doc.createElement("ul");
    list.id = `community-list-${tab.key}`; list.className = "community-list"; list.setAttribute("role", "tabpanel");
    list.setAttribute("aria-labelledby", button.id);
    // The Community page lists everything the Worker returns; the home page a few.
    const shown = section.hasAttribute("data-community-full") ? Infinity : SHOWN;
    const entries = data[tab.key].map(entry => item(doc, entry, tab.key, now)).filter(Boolean).slice(0, shown);
    if (entries.length) list.append(...entries);
    else { const empty = doc.createElement("li"); empty.className = "community-empty"; empty.textContent = tab.empty; list.append(empty); }
    panels.push(list);
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", event => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const next = (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
        select(next); buttons[next].focus(); event.preventDefault();
      }
    });
    return button;
  });
  function select(chosen) {
    buttons.forEach((button, index) => {
      const on = index === chosen;
      button.setAttribute("aria-selected", String(on)); button.tabIndex = on ? 0 : -1; panels[index].hidden = !on;
    });
  }
  tablist.append(...buttons);
  panel.replaceChildren(tablist, ...panels);
  select(0);
  panel.hidden = false;
  if (status) status.textContent = data.stale ? "Showing a recent copy; GitHub could not be reached just now." : "";
}

export async function setupCommunity(doc, endpoint, live, fetcher = fetch) {
  const section = doc.querySelector("[data-community]");
  if (!section) return;
  const status = section.querySelector("[data-community-status]");
  if (!live || !endpoint) {
    // Local and review copies never call the production Worker.
    if (status) status.textContent = "Local preview: the latest discussions are shown on the live site.";
    return;
  }
  if (status) status.textContent = "Loading the latest discussions…";
  renderCommunity(section, await loadCommunity(endpoint, fetcher));
}
