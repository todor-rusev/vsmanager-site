// Writing from the site as the visitor's own GitHub account (TASK-VYSY-134):
// report a problem, start an idea or a question, reply under a discussion.
// The sign-in and the GitHub token live in our Worker; the page only sends
// the text with the site's header and gets back a link or a reason in words.
// Every text is set with textContent or as a form value, never as markup.

const OS_NAMES = Object.freeze({ windows: "Windows", mac: "macOS", linux: "Linux" });
const SIGNIN_MESSAGES = Object.freeze({
  ok: "You are signed in with GitHub.",
  cancelled: "Sign-in was cancelled.",
  failed: "Sign-in with GitHub did not work. Please try again.",
});

export function signInMessage(value) { return Object.hasOwn(SIGNIN_MESSAGES, value) ? SIGNIN_MESSAGES[value] : null; }

export function signInUrl(api, location) {
  const url = new URL("/auth/start", api);
  url.searchParams.set("return", `${location.origin}${location.pathname}`);
  return url.href;
}

export async function loadAccount(api, fetcher = fetch) {
  try {
    const response = await fetcher(new URL("/auth/me", api).href, { credentials: "include", signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.json();
    return body?.signedIn === true && typeof body.login === "string" ? { login: body.login, avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : null } : { signedOut: true };
  } catch { return null; }
}

/** Sends one post; the answer is {url} or {error, message} in words. */
export async function sendPost(api, path, body, fetcher = fetch) {
  try {
    const response = await fetcher(new URL(path, api).href, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json", "X-VSM-Request": "1" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && typeof answer?.url === "string" && answer.url.startsWith("https://github.com/")) return { url: answer.url };
    return { error: answer?.error || "unavailable", message: typeof answer?.message === "string" ? answer.message : "The post could not be sent. Please try again." };
  } catch { return { error: "unavailable", message: "Our service could not be reached. Please try again, or post directly on GitHub." }; }
}

/** Adds or removes the visitor's vote; the answer is {upvotes, voted} or {error, message}. */
export async function sendVote(api, subjectId, on, discussionId, fetcher = fetch) {
  try {
    const response = await fetcher(new URL("/upvote", api).href, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json", "X-VSM-Request": "1" },
      body: JSON.stringify({ subjectId, on, discussionId }), signal: AbortSignal.timeout(20000),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && Number.isSafeInteger(answer?.upvotes)) return { upvotes: answer.upvotes, voted: answer.voted === true };
    return { error: answer?.error || "unavailable", message: typeof answer?.message === "string" ? answer.message : "The vote could not be sent. Please try again." };
  } catch { return { error: "unavailable", message: "Our service could not be reached. Please try again." }; }
}

/** The ids, among these, that the signed-in visitor has voted for. */
export async function loadVotes(api, ids, fetcher = fetch) {
  if (!ids.length) return new Set();
  try {
    const url = new URL("/votes", api);
    for (const id of ids) url.searchParams.append("id", id);
    const response = await fetcher(url.href, { credentials: "include", signal: AbortSignal.timeout(8000) });
    const body = response.ok ? await response.json() : null;
    return new Set(Array.isArray(body?.voted) ? body.voted.filter(id => typeof id === "string") : []);
  } catch { return new Set(); }
}

/** The ▲ button: votes as the signed-in visitor, or leads to sign-in. */
export function voteButton(doc, { subjectId, discussionId, count, voted, api, account, signInHref, fetcher = fetch }) {
  const number = el(doc, "span", { className: "vote-count" });
  const button = el(doc, "button", { type: "button", className: "vote-button" }, el(doc, "span", { className: "vote-arrow", "aria-hidden": "true" }), number);
  let current = { upvotes: count || 0, voted: voted === true };
  const paint = () => {
    number.textContent = String(current.upvotes);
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
    // A short lift after each change; the stylesheet drops it for reduced motion.
    button.classList.remove("vote-bump", "vote-drop"); void button.offsetWidth; button.classList.add(current.voted ? "vote-bump" : "vote-drop");
    const settle = event => { if (event.target !== button) return; button.classList.remove("vote-bump", "vote-drop"); button.removeEventListener("animationend", settle); };
    button.addEventListener("animationend", settle);
  });
  return button;
}

export function el(doc, tag, props = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === "text") node.textContent = value;
    else if (name in node && !name.startsWith("aria") && !name.startsWith("data")) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

function input(doc, form, name, label, { multiline = false, required = false, max = 200, value = "", hint = "" } = {}) {
  const id = `community-form-${name}`;
  const control = multiline
    ? el(doc, "textarea", { id, name, rows: 5, maxLength: 20000 })
    : el(doc, "input", { id, name, type: "text", maxLength: max });
  control.required = required; control.value = value;
  form.append(el(doc, "label", { for: id, text: required ? label : `${label} (optional)` }), control);
  if (hint) form.append(el(doc, "small", { text: hint }));
  return control;
}

const FORMS = Object.freeze({
  problem: { heading: "Report a problem", path: "/issues", build(doc, form, context) {
    input(doc, form, "title", "Short title", { required: true });
    input(doc, form, "what", "What happened", { multiline: true, required: true });
    input(doc, form, "steps", "How to make it happen again", { multiline: true });
    input(doc, form, "version", "VS Manager version", { hint: "Shown in Settings → About." });
    const os = el(doc, "select", { id: "community-form-os", name: "os" }, ...Object.values(OS_NAMES).map(name => el(doc, "option", { value: name, text: name })));
    if (OS_NAMES[context.system]) os.value = OS_NAMES[context.system];
    form.append(el(doc, "label", { for: "community-form-os", text: "Operating system" }), os);
    input(doc, form, "osVersion", "Operating system version");
  } },
  topic: { heading: "Start an idea or a question", path: "/discussions", build(doc, form) {
    const category = el(doc, "select", { id: "community-form-category", name: "category" },
      el(doc, "option", { value: "ideas", text: "Idea" }), el(doc, "option", { value: "q-a", text: "Question" }), el(doc, "option", { value: "general", text: "General discussion" }));
    form.append(el(doc, "label", { for: "community-form-category", text: "Topic" }), category);
    input(doc, form, "title", "Title", { required: true });
    input(doc, form, "body", "Text", { multiline: true, required: true });
  } },
  reply: { heading: "Reply", path: "/discussions/comments", build(doc, form, context) {
    form.append(el(doc, "p", { className: "community-form-context", text: context.title }), el(doc, "input", { type: "hidden", name: "discussionId", value: context.discussionId }));
    input(doc, form, "body", "Your reply", { multiline: true, required: true });
  } },
});

function values(form) {
  const out = {};
  for (const control of form.querySelectorAll("input, textarea, select")) if (control.name) out[control.name] = control.value.trim();
  return out;
}

/** Opens the writing dialog of one kind; resolves when it closes. */
export function openForm(doc, api, account, kind, context = {}, fetcher = fetch, refresh = () => {}) {
  const spec = FORMS[kind];
  const dialog = el(doc, "dialog", { className: "community-dialog", "aria-labelledby": "community-dialog-title" });
  const title = el(doc, "h2", { id: "community-dialog-title", text: spec.heading });
  const form = el(doc, "form", { className: "community-form", method: "dialog", noValidate: true });
  spec.build(doc, form, context);
  const notice = el(doc, "p", { className: "community-public", text: `This will be public on GitHub under @${account.login}. Do not include personal or confidential information.` });
  const error = el(doc, "p", { className: "community-error", role: "alert" });
  const preview = el(doc, "div", { className: "community-preview", hidden: true });
  const cancel = el(doc, "button", { type: "button", className: "button outline", text: "Cancel" });
  const next = el(doc, "button", { type: "submit", className: "button primary", text: "Preview" });
  const actions = el(doc, "div", { className: "community-form-actions" }, cancel, next);
  form.append(notice, preview, error, actions);
  dialog.append(title, form);
  let previewing = false, sending = false;
  const close = () => { if (dialog.open) dialog.close(); dialog.remove(); };
  cancel.addEventListener("click", () => {
    if (previewing) { previewing = false; preview.hidden = true; for (const c of form.querySelectorAll("input, textarea, select, label, small")) c.hidden = false; next.textContent = "Preview"; cancel.textContent = "Cancel"; return; }
    close();
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sending) return;
    error.textContent = "";
    const body = values(form);
    const missing = [...form.querySelectorAll("[required]")].find(control => !control.value.trim());
    if (missing) { error.textContent = "Please fill in the required fields."; missing.focus(); return; }
    if (!previewing) {
      previewing = true;
      const shown = Object.entries(body).filter(([name, value]) => value && name !== "discussionId" && name !== "category");
      preview.replaceChildren(...shown.map(([name, value]) => el(doc, "div", {}, el(doc, "strong", { text: form.querySelector(`label[for="community-form-${name}"]`)?.textContent || name }), el(doc, "p", { text: value }))));
      for (const c of form.querySelectorAll("input, textarea, select, label, small")) c.hidden = true;
      preview.hidden = false; next.textContent = "Post on GitHub"; cancel.textContent = "Back"; next.focus();
      return;
    }
    sending = true; next.disabled = true; next.textContent = "Posting…";
    const result = await sendPost(api, spec.path, body, fetcher);
    sending = false; next.disabled = false;
    if (result.url) {
      const link = el(doc, "a", { href: result.url, target: "_blank", rel: "noopener", className: "button primary", text: "Open it on GitHub" });
      const done = el(doc, "button", { type: "button", className: "button outline", text: "Close" });
      done.addEventListener("click", close);
      form.replaceChildren(el(doc, "p", { className: "community-done", role: "status", text: "Posted. Thank you!" }), el(doc, "div", { className: "community-form-actions" }, done, link));
      link.focus();
      refresh();
      return;
    }
    next.textContent = "Post on GitHub";
    error.textContent = result.message;
    if (result.error === "signed-out") refresh();
  });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  doc.body.append(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  form.querySelector("input:not([type=hidden]), textarea, select")?.focus();
  return dialog;
}

/** The account bar and the reply buttons; refreshed after sign-in changes. */
export async function setupWriting(doc, api, live, { fetcher = fetch, location = doc.defaultView?.location, history = doc.defaultView?.history, system = null, reload = () => {}, open = null } = {}) {
  const section = doc.querySelector("[data-community]");
  const bar = section?.querySelector("[data-community-account]");
  if (!bar || !live || !api) return;
  const status = section.querySelector("[data-community-status]");
  const params = new URLSearchParams(location?.search || "");
  const signin = signInMessage(params.get("signin"));
  if (signin && history?.replaceState) { params.delete("signin"); const query = params.toString(); history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`); }
  async function render() {
    const account = await loadAccount(api, fetcher);
    if (!account) { bar.hidden = true; return; }
    bar.hidden = false;
    for (const old of section.querySelectorAll(".community-reply")) old.remove();
    listVotes(account);
    // Signed in, the bar's own buttons post here; the GitHub links above step aside.
    const githubLinks = section.querySelector(".community-actions");
    if (githubLinks) githubLinks.hidden = !account.signedOut;
    if (account.signedOut) {
      bar.replaceChildren(el(doc, "a", { className: "pill ink sm", href: signInUrl(api, location), text: "Sign in with GitHub to post here" }),
        el(doc, "small", { text: "Or use the links below to post directly on GitHub." }));
      return;
    }
    const who = el(doc, "span", { className: "community-who" });
    if (account.avatarUrl?.startsWith("https://avatars.githubusercontent.com/")) who.append(el(doc, "img", { src: account.avatarUrl, alt: "", width: 24, height: 24 }));
    who.append(el(doc, "span", { text: `@${account.login}` }));
    const problem = el(doc, "button", { type: "button", className: "pill coral sm", text: "Report a problem" });
    const topic = el(doc, "button", { type: "button", className: "pill ink sm", text: "New idea or question" });
    const out = el(doc, "button", { type: "button", className: "community-signout", text: "Sign out" });
    problem.addEventListener("click", () => openForm(doc, api, account, "problem", { system }, fetcher, after));
    topic.addEventListener("click", () => openForm(doc, api, account, "topic", {}, fetcher, after));
    out.addEventListener("click", async () => {
      await fetcher(new URL("/auth/signout", api).href, { method: "POST", credentials: "include", headers: { "X-VSM-Request": "1" } }).catch(() => null);
      if (status) status.textContent = "You are signed out. You can also revoke access at github.com/settings/applications.";
      render();
    });
    bar.replaceChildren(who, problem, topic, out);
    for (const item of section.querySelectorAll("[data-discussion-id]")) {
      const answer = el(doc, "button", { type: "button", className: "community-reply", text: "Read and reply" });
      // The discussion opens on the site with its replies and the reply box.
      answer.addEventListener("click", () => open ? open(item.getAttribute("data-discussion-id"), item.querySelector("a")?.href) : openForm(doc, api, account, "reply", { discussionId: item.getAttribute("data-discussion-id"), title: item.getAttribute("data-discussion-title") }, fetcher, after));
      item.append(answer);
    }
  }
  // Each idea and question gets the same ▲ button as its opened discussion.
  async function listVotes(account) {
    const items = [...section.querySelectorAll("[data-discussion-id]")];
    const voted = account.signedOut ? new Set() : await loadVotes(api, items.map(item => item.getAttribute("data-discussion-id")), fetcher);
    for (const item of items) {
      const id = item.getAttribute("data-discussion-id");
      const button = voteButton(doc, { subjectId: id, discussionId: id, count: Number(item.getAttribute("data-discussion-upvotes")) || 0, voted: voted.has(id), api, account, signInHref: signInUrl(api, location), fetcher });
      const old = item.querySelector(".community-votes, .vote-button");
      if (old) old.replaceWith(button); else item.append(button);
    }
  }
  async function after() { await reload(); await render(); }
  await render();
  if (signin && status) status.textContent = signin;
  return render;
}
