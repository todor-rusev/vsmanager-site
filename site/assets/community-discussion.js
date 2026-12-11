// A discussion read on the site itself (TASK-VYSY-138): its text, the replies
// with their authors, the votes, and a reply box for a signed-in visitor.
// GitHub stays the store; a small link opens the same page there.
//
// Texts arrive as GitHub's rendered HTML. They are parsed into an inert
// document (nothing in it runs or loads) and rebuilt element by element from
// an allowlist into the page, so only plain formatting, safe links and
// images from GitHub's own hosts can come through.

import { el, sendPost, sendVote, loadVotes } from "./community-write.js";

const ID = /^[A-Za-z0-9_=-]{1,100}$/;

// Allowed elements, some renamed to keep the page's heading order.
const KEEP = Object.freeze({
  p: "p", br: "br", hr: "hr", strong: "strong", b: "strong", em: "em", i: "em", del: "del", s: "del",
  code: "code", pre: "pre", kbd: "kbd", sup: "sup", sub: "sub", blockquote: "blockquote",
  ul: "ul", ol: "ol", li: "li", a: "a", img: "img", details: "details", summary: "summary",
  h1: "h3", h2: "h3", h3: "h4", h4: "h4", h5: "h4", h6: "h4",
  table: "table", thead: "thead", tbody: "tbody", tr: "tr", th: "th", td: "td",
});
// Dropped together with everything inside them.
const DROP = new Set(["script", "style", "iframe", "frame", "frameset", "object", "embed", "template", "svg", "math", "form",
  "button", "textarea", "select", "option", "noscript", "link", "meta", "title", "head", "base", "audio", "video", "source", "canvas", "dialog"]);
const MAX_DEPTH = 40;

function safeHref(value) {
  if (!value || value.startsWith("#")) return null;
  try {
    const url = new URL(value, "https://github.com/");
    return (url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:") && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function safeImage(value) {
  try {
    // Absolute addresses only: GitHub's image hosts, or files attached on GitHub.
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const github = url.hostname.endsWith(".githubusercontent.com") || (url.hostname === "github.com" && url.pathname.startsWith("/user-attachments/"));
    return github ? url.href : null;
  } catch { return null; }
}

/** Rebuilds GitHub's HTML in `doc` through the allowlist; returns a fragment. */
export function cleanHtml(doc, html, parse = text => new doc.defaultView.DOMParser().parseFromString(text, "text/html")) {
  const out = doc.createDocumentFragment();
  if (typeof html !== "string" || !html) return out;
  const source = parse(html);
  copy(source.body, out, 0);
  return out;

  function copy(from, into, depth) {
    for (const node of from.childNodes) {
      if (node.nodeType === 3) { into.append(doc.createTextNode(node.data)); continue; }
      if (node.nodeType !== 1) continue;
      const tag = node.localName;
      if (DROP.has(tag)) continue;
      if (depth >= MAX_DEPTH) { into.append(doc.createTextNode(node.textContent)); continue; }
      if (tag === "input") {
        // Task list boxes become plain marks.
        if (node.getAttribute("type") === "checkbox") into.append(doc.createTextNode(node.hasAttribute("checked") ? "☑ " : "☐ "));
        continue;
      }
      const name = KEEP[tag];
      if (!name) { copy(node, into, depth + 1); continue; } // unknown wrapper: keep only its content
      if (name === "img") {
        const src = safeImage(node.getAttribute("src") || node.getAttribute("data-canonical-src"));
        const alt = (node.getAttribute("alt") || "").slice(0, 300);
        if (!src) { if (alt) into.append(doc.createTextNode(alt)); continue; }
        const img = doc.createElement("img");
        img.setAttribute("src", src); img.setAttribute("alt", alt);
        img.setAttribute("loading", "lazy"); img.setAttribute("referrerpolicy", "no-referrer"); img.setAttribute("decoding", "async");
        into.append(img);
        continue;
      }
      const made = doc.createElement(name);
      if (name === "a") {
        const href = safeHref(node.getAttribute("href"));
        if (!href) { copy(node, into, depth + 1); continue; }
        made.href = href; made.target = "_blank"; made.rel = "noopener noreferrer nofollow ugc";
      }
      if (name === "ol") { const start = Number.parseInt(node.getAttribute("start"), 10); if (Number.isSafeInteger(start) && start > 1) made.start = start; }
      if (name === "details" && node.hasAttribute("open")) made.open = true;
      copy(node, made, depth + 1);
      into.append(made);
    }
  }
}

export async function loadDiscussion(api, id, fetcher = fetch) {
  if (!ID.test(id)) return null;
  try {
    const url = new URL("/discussion", api); url.searchParams.set("id", id);
    const response = await fetcher(url.href, { credentials: "omit", signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.json();
    return body?.id === id && typeof body.title === "string" && Array.isArray(body.comments) ? body : null;
  } catch { return null; }
}

function when(iso) {
  const time = Date.parse(iso);
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

function byline(doc, author, createdAt, extra = [], vote = null) {
  const line = el(doc, "div", { className: "thread-byline" });
  if (author?.avatarUrl?.startsWith("https://avatars.githubusercontent.com/")) line.append(el(doc, "img", { src: author.avatarUrl, alt: "", width: 28, height: 28, loading: "lazy", referrerpolicy: "no-referrer" }));
  line.append(el(doc, "strong", { text: author?.login ? `@${author.login}` : "Someone" }));
  const parts = [when(createdAt), ...extra].filter(Boolean);
  if (parts.length) line.append(el(doc, "span", { text: parts.join(" · ") }));
  if (vote) line.append(vote);
  return line;
}

/** The ▲ button: votes as the signed-in visitor, or leads to sign-in. */
export function voteButton(doc, { subjectId, discussionId, count, voted, api, account, signInHref, fetcher = fetch }) {
  const button = el(doc, "button", { type: "button", className: "vote-button" });
  let current = { upvotes: count || 0, voted: voted === true };
  const paint = () => {
    button.textContent = `▲ ${current.upvotes}`;
    button.setAttribute("aria-pressed", String(current.voted));
    button.setAttribute("aria-label", current.voted ? `Remove your vote (${current.upvotes} votes)` : `Vote for this (${current.upvotes} votes)`);
  };
  paint();
  const signedIn = account && !account.signedOut;
  if (!signedIn) {
    button.title = "Sign in with GitHub to vote";
    button.addEventListener("click", () => { if (signInHref) doc.defaultView.location.assign(signInHref); });
    return button;
  }
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    const result = await sendVote(api, subjectId, !current.voted, discussionId, fetcher);
    button.disabled = false;
    if (result.error) { button.title = result.message; return; }
    current = result; button.title = ""; paint();
  });
  return button;
}

function body(doc, html) {
  const box = el(doc, "div", { className: "thread-text" });
  box.append(cleanHtml(doc, html));
  return box;
}

function reply(doc, comment, vote) {
  const extra = [comment.answer ? "✓ Answer" : ""];
  const item = el(doc, "li", { className: comment.answer ? "thread-post thread-answer" : "thread-post" }, byline(doc, comment.author, comment.createdAt, extra, vote(comment.id, comment.upvotes)), body(doc, comment.html));
  if (Array.isArray(comment.replies) && comment.replies.length) {
    item.append(el(doc, "ul", { className: "thread-replies" }, ...comment.replies.map(inner => el(doc, "li", { className: "thread-post" }, byline(doc, inner.author, inner.createdAt), body(doc, inner.html)))));
  }
  if (comment.totalReplies > (comment.replies?.length || 0) && comment.url) item.append(el(doc, "a", { className: "thread-more", href: comment.url, target: "_blank", rel: "noopener", text: "More replies on GitHub ↗" }));
  return item;
}

/** Fills the dialog with one discussion; `account` decides the reply box. */
export function renderDiscussion(doc, dialog, data, { api, account, signInHref, fetcher = fetch, reopen = () => {}, voted = new Set() } = {}) {
  const vote = (subjectId, count) => voteButton(doc, { subjectId, discussionId: data.id, count, voted: voted.has(subjectId), api, account, signInHref, fetcher });
  const head = el(doc, "div", { className: "thread-head" });
  const category = [data.category?.name, data.answered ? "answered" : ""].filter(Boolean).join(" · ");
  if (category) head.append(el(doc, "span", { className: "thread-category", text: category }));
  head.append(el(doc, "h2", { id: "thread-title", text: data.title }), byline(doc, data.author, data.createdAt, [], vote(data.id, data.upvotes)));
  const count = data.totalComments || data.comments.length;
  const list = el(doc, "ol", { className: "thread-list" }, ...data.comments.map(comment => reply(doc, comment, vote)));
  const parts = [head, body(doc, data.html), el(doc, "h3", { className: "thread-count", text: count === 1 ? "1 reply" : `${count} replies` })];
  if (data.comments.length) parts.push(list);
  if (data.totalComments > data.comments.length) parts.push(el(doc, "a", { className: "thread-more", href: data.url, target: "_blank", rel: "noopener", text: "Older replies on GitHub ↗" }));
  parts.push(answerBox(doc, data, { api, account, signInHref, fetcher, reopen }));
  const close = el(doc, "button", { type: "button", className: "button outline", text: "Close" });
  close.addEventListener("click", () => dialog.close());
  parts.push(el(doc, "div", { className: "thread-foot" }, el(doc, "a", { className: "thread-github", href: data.url, target: "_blank", rel: "noopener", text: "Open on GitHub ↗" }), close));
  dialog.replaceChildren(...parts);
}

function answerBox(doc, data, { api, account, signInHref, fetcher, reopen }) {
  const box = el(doc, "form", { className: "thread-answer-box community-form", noValidate: true });
  if (!account || account.signedOut) {
    box.append(signInHref ? el(doc, "a", { className: "pill ink sm", href: signInHref, text: "Sign in with GitHub to reply" }) : el(doc, "p", { className: "community-form-context", text: "Replying here is not available right now." }));
    return box;
  }
  const text = el(doc, "textarea", { id: "thread-reply", name: "body", rows: 4, maxLength: 20000, required: true });
  const error = el(doc, "p", { className: "community-error", role: "alert" });
  const send = el(doc, "button", { type: "submit", className: "button primary", text: "Post reply" });
  box.append(el(doc, "label", { for: "thread-reply", text: `Reply as @${account.login}` }), text,
    el(doc, "small", { text: "Your reply is public on GitHub. Formatting with Markdown works." }), error, el(doc, "div", { className: "community-form-actions" }, send));
  box.addEventListener("submit", async event => {
    event.preventDefault();
    if (send.disabled) return;
    error.textContent = "";
    if (!text.value.trim()) { error.textContent = "Please write your reply first."; text.focus(); return; }
    send.disabled = true; send.textContent = "Posting…";
    const result = await sendPost(api, "/discussions/comments", { discussionId: data.id, body: text.value.trim() }, fetcher);
    send.disabled = false; send.textContent = "Post reply";
    if (result.url) { reopen(); return; }
    error.textContent = result.message;
  });
  return box;
}

/** Opens one discussion in a dialog; the address keeps it for back and sharing. */
export async function openDiscussion(doc, api, id, { account = null, signInHref = null, fetcher = fetch, location = doc.defaultView?.location, history = doc.defaultView?.history, fallbackUrl = null } = {}) {
  if (!ID.test(id)) return null;
  for (const old of doc.querySelectorAll(".thread-dialog")) old.remove();
  const dialog = el(doc, "dialog", { className: "community-dialog thread-dialog", "aria-labelledby": "thread-title" });
  dialog.append(el(doc, "p", { className: "community-status", role: "status", text: "Loading the discussion…" }));
  doc.body.append(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  const hash = `#discussion-${id}`;
  if (history?.pushState && location && location.hash !== hash) history.pushState({ discussion: id }, "", `${location.pathname}${location.search}${hash}`);
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (history?.replaceState && location?.hash === hash) history.replaceState(null, "", `${location.pathname}${location.search}#community`);
  }, { once: true });
  const show = async () => {
    const data = await loadDiscussion(api, id, fetcher);
    if (!dialog.isConnected) return;
    if (!data) {
      const parts = [el(doc, "h2", { id: "thread-title", text: "This discussion could not be loaded" }), el(doc, "p", { text: "It may have moved, or our service could not reach GitHub just now." })];
      const close = el(doc, "button", { type: "button", className: "button outline", text: "Close" });
      close.addEventListener("click", () => dialog.close());
      const foot = el(doc, "div", { className: "thread-foot" });
      if (fallbackUrl) foot.append(el(doc, "a", { className: "thread-github", href: fallbackUrl, target: "_blank", rel: "noopener", text: "Open on GitHub ↗" }));
      foot.append(close);
      dialog.replaceChildren(...parts, foot);
      return;
    }
    const signedIn = account && !account.signedOut;
    const voted = signedIn ? await loadVotes(api, [data.id, ...data.comments.map(comment => comment.id)], fetcher) : new Set();
    if (!dialog.isConnected) return;
    renderDiscussion(doc, dialog, data, { api, account, signInHref, fetcher, reopen: show, voted });
    dialog.querySelector("h2")?.focus?.();
  };
  await show();
  return dialog;
}

export function discussionFromHash(hash) {
  const match = /^#discussion-([A-Za-z0-9_=-]{1,100})$/.exec(hash || "");
  return match ? match[1] : null;
}
