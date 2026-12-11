// Remembers the exact page and scroll position a visitor leaves for the live demo,
// so the demo's Back button returns them to the same place.
(() => {
  const KEY = "vsm-demo-return";
  addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || !/\/demo\/(?:index\.html)?$/.test(target.pathname)) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ url: location.href, scroll: scrollY })); } catch {}
  }, true);
  try {
    const from = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (!from || from.url !== location.href) return;
    sessionStorage.removeItem(KEY);
    // The browser may still jump to the address's #fragment after load, so the
    // remembered place is applied again until layout and fonts have settled.
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const target = Number(from.scroll) || 0;
    const restore = () => { for (const wait of [0, 120, 400, 900]) setTimeout(() => scrollTo(0, target), wait); };
    // Apply it as soon as the page is parsed, and again once images have loaded.
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", restore, { once: true });
    else restore();
    if (document.readyState !== "complete") addEventListener("load", restore, { once: true });
  } catch {}
})();
