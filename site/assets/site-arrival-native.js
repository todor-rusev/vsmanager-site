// The arrival scene and the waiting after it (TASK-566; Todor, 06.11.2026: the scene played again and again looked
// like a broken animation). The arrival is index.html's drawing and app.css's motion: a vibemate's head is drawn, its
// eyes and antenna come up, waves start to go out from it, its three mates rise. It always plays to its end, also when
// the window is ready sooner (app.js waits for `arrived`). A start that takes longer does not begin again: the robots
// stay and wait together, the main one looking at the small ones and they at it and at each other, while the waves go
// on. Each face speaks through its eyes alone, and a change of mood happens behind a blink, as a face changes. Nobody
// frowns (TASK-604; Todor, 08.11.2026: "I am not sure an angry agent is good to have"): no lid falls across an eye at a
// slant, and the main robot, which has no mouth, only opens, widens or smiles its eyes. The same scene serves the
// window's own loading (app.js) and the starting window (starting.js).
//
// Every time is a multiple of the look's unit (--splash-u, its entering time): a look without motion, and reduced
// motion, show the scene at rest. The eyes' vocabulary draws the static markup in index.html too
// (src/ui-arrival-scene.test.ts holds the two together).
(function (root) {
  "use strict";
  const n = (v) => Math.round(v * 100) / 100;

  /** Points of a circle, clipped by the lids: a lid is a line, and the eye keeps the side away from it. */
  function lidded(cx, cy, r, lids) {
    let poly = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    for (const { y0, slope = 0, keep = "below" } of lids) {
      // the line passes through (cx, y0) with this slope; keep the points below (larger y) or above it
      const side = ([x, y]) => (keep === "below" ? 1 : -1) * (y - (y0 + slope * (x - cx)));
      const next = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
        if (sa >= 0) next.push(a);
        if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
      }
      poly = next;
    }
    return `M${poly.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
  }

  /** One eye in a mood; `side` is -1 for the left eye and 1 for the right, so the curious eyes mirror. */
  function eye(mood, cx, cy, r, side, cls) {
    const circle = (radius) => `<circle class="${cls}" cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}"/>`;
    const path = (lids, radius = r) => `<path class="${cls}" d="${lidded(cx, cy, radius, lids)}"/>`;
    const line = (width, d) => `<path class="${cls}-line" stroke-width="${n(width)}" d="${d}"/>`;
    switch (mood) {
      case "open": return circle(r);
      case "wide": return circle(r * 1.3);
      case "small": return circle(r * 0.7);
      // a smile of the eyes: the lower lid rises
      case "pleased": return path([{ y0: cy + r * 0.25, keep: "above" }]);
      // closed in joy: an arc
      case "happy": return line(r * 0.85, `M${n(cx - r)} ${n(cy + r * 0.35)}Q${n(cx)} ${n(cy - r * 1.15)} ${n(cx + r)} ${n(cy + r * 0.35)}`);
      // heavy upper lids
      case "sleepy": return path([{ y0: cy + r * 0.1 }]);
      case "dozing": return line(r * 0.6, `M${n(cx - r)} ${n(cy + r * 0.3)}h${n(2 * r)}`);
      // one eye open, the other narrowed: curious
      case "curious": return side < 0 ? circle(r * 1.15) : path([{ y0: cy - r * 0.05 }], r * 0.95);
      default: throw new Error(`An unknown mood of the eyes: ${mood}`);
    }
  }

  /**
   * The cast, in the order of the faces in the drawing: the main robot, then Pip (curious), Doz (sleepy), Zip (happy).
   * `look` is a face's own mood, the one it rests in; `reach` how far its eyes move for a glance (a small face moves
   * them further than their size, so a glance reads at the window's size).
   */
  const CAST = [
    { cx: 110, cy: 97, gap: 36, r: 8, look: "open", reach: 1, eye: "eye" },
    { cx: 30, cy: 166, gap: 18, r: 5.2, look: "curious", reach: 1.4, eye: "mate-eye" },
    { cx: 110, cy: 186, gap: 18, r: 4.8, look: "sleepy", reach: 1.4, eye: "mate-eye" },
    { cx: 190, cy: 166, gap: 18, r: 4.8, look: "happy", reach: 1.4, eye: "mate-eye" },
  ];

  /** Both eyes of a face in a mood: the markup index.html draws at rest, and the waiting draws as moods change. */
  function eyes(face, mood = CAST[face].look) {
    const { cx, cy, gap, r, eye: cls } = CAST[face];
    return eye(mood, cx - gap / 2, cy, r, -1, cls) + eye(mood, cx + gap / 2, cy, r, 1, cls);
  }

  /**
   * The waiting's poses: each face's mood and where it looks (the offset its eyes move by; a face without one rests in
   * its own look, straight ahead). Up-right from Pip is the main robot, and so on. The main robot's moods are open,
   * wide and happy: a lid that cuts into its round eyes reads as a frown on a face without a mouth.
   */
  const POSES = {
    up: [{ gaze: [0, 4] }, { gaze: [4, -3] }, { gaze: [0, -3.5] }, { gaze: [-4, -3] }],
    toPip: [{ mood: "happy", gaze: [-7, 4] }, { mood: "happy", gaze: [3, -2] }, { gaze: [-3, -1] }, { mood: "open", gaze: [-4, 0] }],
    overDoz: [{ gaze: [0, 2] }, { mood: "pleased", gaze: [4, 0] }, { mood: "dozing" }, { mood: "pleased", gaze: [-4, 0] }],
    dozWakes: [{ mood: "wide", gaze: [0, 5] }, { gaze: [4, 2] }, { mood: "wide", gaze: [0, -3] }, { gaze: [-4, 2] }],
    toZip: [{ mood: "open", gaze: [7, 4] }, { mood: "curious", gaze: [4, -2] }, { mood: "sleepy", gaze: [3, -1] }, { mood: "happy", gaze: [-3, -2] }],
    // a start that takes long: they smile at whoever waits with them
    glad: [{ mood: "happy", gaze: [0, 0] }, { mood: "pleased", gaze: [3, -2] }, { mood: "open", gaze: [0, -3] }, { mood: "happy", gaze: [-3, -2] }],
  };
  /** The order of the poses, round after round: the first round is the one designed, the next ones vary it. */
  const ROUNDS = [["up", "toPip", "overDoz", "dozWakes", "toZip"], ["up", "toZip", "overDoz", "toPip", "dozWakes"],
    ["up", "overDoz", "toZip", "dozWakes", "toPip"], ["up", "dozWakes", "toPip", "toZip", "overDoz"]];

  /** The waiting's times in units of the look (380 ms in VibeClassic). */
  const TIME = { hold: 6, holdSpread: 1.5, answer: 0.4, answerSpread: 0.2, close: 0.2, open: 0.3, idle: 4, idleSpread: 5.5, long: 36 };
  /** Moods with the eyes already closed: an idle blink would not show. */
  const CLOSED = new Set(["happy", "dozing"]);

  /** The look's unit in milliseconds, as the scene's style has it (0 for a look without motion). */
  function unitOf(view, splash) {
    const value = view.getComputedStyle(splash).getPropertyValue("--splash-u").trim();
    const match = /^(-?[\d.]+)(ms|s)$/.exec(value);
    return match ? Number(match[1]) * (match[2] === "s" ? 1000 : 1) : 0;
  }
  /** An animation that ends: the arrival's; the starting window's dots go on for as long as it waits. */
  const ends = (animation) => animation.effect?.getComputedTiming?.().endTime !== Infinity;

  /**
   * The scene of a loading screen (`.splash` with index.html's `.splash-art` drawing). `arrived` settles when the
   * arrival has played to its end; the robots then wait together until `dispose` or the owner's signal. A screen without
   * the drawing's faces only arrives.
   */
  function create(splash, { window: view = root, signal: owner } = {}) {
    const controller = new view.AbortController(), signal = controller.signal;
    const ownAnimations = new Set();
    // the arrival is the drawing's own animations (app.css), as they are now; a look without motion has none
    const arriving = splash.getAnimations({ subtree: true }).filter((animation) => animation.playState !== "finished" && ends(animation));
    const arrived = Promise.all(arriving.map((animation) => animation.finished.catch(() => {}))).then(() => {});
    const faces = [...splash.querySelectorAll(".splash-art .face")].map((element, index) => ({ element, index, mood: CAST[index]?.look, busy: false }));
    if (faces.length && faces.length !== CAST.length) throw new Error("The arrival scene has not the faces of its cast");
    let unit = 0;

    const wait = (units) => new Promise((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      const timer = view.setTimeout(resolve, units * unit);
      signal.addEventListener("abort", () => { view.clearTimeout(timer); reject(signal.reason); }, { once: true });
    });
    const spread = (base, width) => base + Math.random() * width;
    const lidsOf = (face) => face.element.querySelector(".lids");

    /** The eyes glide toward a direction (app.css gives the glide its time). */
    function look(face, [x, y] = [0, 0]) {
      const reach = CAST[face.index].reach;
      face.element.querySelector(".gaze").style.transform = `translate(${n(x * reach)}px, ${n(y * reach)}px)`;
    }
    /** One move of the lids, owned by the scene until it ends. */
    async function lids(face, frames, duration, easing) {
      const animation = lidsOf(face).animate(frames, { duration, easing, fill: "forwards" });
      ownAnimations.add(animation);
      try { await animation.finished; } finally { ownAnimations.delete(animation); }
    }
    /** A blink; with a mood, the eyes open in it. */
    async function blink(face, mood) {
      const open = { transform: "scaleY(1)" }, closed = { transform: "scaleY(0.08)" };
      await lids(face, [open, closed], TIME.close * unit, "ease-in");
      if (signal.aborted) return;
      if (mood && mood !== face.mood) { face.mood = mood; lidsOf(face).innerHTML = eyes(face.index, mood); }
      await lids(face, [closed, open], TIME.open * unit, "ease-out");
    }
    /** A pose: the main robot moves first, the small ones answer a moment later, each in its own time. */
    function pose(wanted) {
      return Promise.all(faces.map(async (face) => {
        face.busy = true;
        try {
          if (face.index) await wait(spread(TIME.answer * face.index, TIME.answerSpread));
          const mood = wanted[face.index].mood ?? CAST[face.index].look;
          if (mood !== face.mood) await blink(face, mood);
          if (!signal.aborted) look(face, wanted[face.index].gaze);
        } finally { face.busy = false; }
      }));
    }
    /** Now and then someone blinks on their own, never while a pose is changing their face. */
    async function idle() {
      for (;;) {
        await wait(spread(TIME.idle, TIME.idleSpread));
        const face = faces[Math.floor(Math.random() * faces.length)];
        if (face.busy || CLOSED.has(face.mood)) continue;
        face.busy = true;
        try { await blink(face, null); } finally { face.busy = false; }
      }
    }
    async function waiting() {
      const began = view.performance.now();
      idle().catch(() => {});
      for (let round = 0; ; round++) {
        const order = [...ROUNDS[round % ROUNDS.length]];
        // a start that takes long turns to whoever waits, once in a round, then the glances go on
        if (view.performance.now() - began > TIME.long * unit) order.splice(2 + (round % 3), 0, "glad");
        for (const name of order) {
          await pose(POSES[name]);
          await wait(spread(TIME.hold, TIME.holdSpread));
        }
      }
    }
    function dispose() {
      if (signal.aborted) return;
      controller.abort(new view.DOMException("The arrival scene is gone", "AbortError"));
      for (const animation of ownAnimations) animation.cancel();
    }
    owner?.addEventListener("abort", dispose, { once: true });
    if (owner?.aborted) dispose();
    arrived.then(() => {
      if (signal.aborted || !faces.length) return;
      // the look and the system's wish as they are when the arrival ends: at rest, the scene stays as it arrived
      unit = unitOf(view, splash);
      if (unit <= 0 || view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      waiting().catch(() => {});
    });
    return { arrived, dispose };
  }
  create.disposable = true;

  root.VIBEROOM_ARRIVAL = { create, eyes, CAST, POSES, ROUNDS, TIME };
})(typeof window !== "undefined" ? window : globalThis);
