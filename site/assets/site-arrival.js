// Play the shell entrance once. Its looping gestures can continue while the
// page loads, but a slow network or a stalled animation cannot hold the page.
(() => {
  const root = document.documentElement;
  const host = document.getElementById('site-arrival');
  const scene = host?.shadowRoot;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const release = () => {
    root.classList.remove('site-arriving');
    host?.remove();
  };
  if (!scene || !root.classList.contains('site-arriving')) return release();
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    if (reduced) return release();
    host.classList.add('gone');
    setTimeout(release, 220);
  }
  const deadline = setTimeout(finish, 4200);
  const finite = scene.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity);
  Promise.allSettled([document.fonts.ready, ...finite.map(a => a.finished)]).then(finish);
})();
