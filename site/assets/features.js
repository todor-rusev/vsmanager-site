// Key Features page: the menu shows one feature at a time; without script every feature stays visible.
(() => {
  const stories = [...document.querySelectorAll(".features-stage .feature-story")];
  const links = [...document.querySelectorAll(".features-menu a[data-feature]")];
  if (!stories.length) return;
  document.documentElement.classList.add("features-one");
  const show = (id, scroll) => {
    const target = stories.find((s) => s.id === id) || stories[0];
    for (const s of stories) s.hidden = s !== target;
    for (const a of links) {
      if (a.dataset.feature === target.id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
    if (scroll) document.querySelector(matchMedia("(max-width: 760px)").matches ? ".features-stage" : ".features-layout")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  show(location.hash.slice(1), false);
  addEventListener("hashchange", () => show(location.hash.slice(1), true));
})();
