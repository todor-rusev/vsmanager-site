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
    const restore = () => scrollTo(0, Number(from.scroll) || 0);
    if (document.readyState === "complete") requestAnimationFrame(restore);
    else addEventListener("load", () => requestAnimationFrame(restore), { once: true });
  } catch {}
})();
