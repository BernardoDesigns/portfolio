(() => {
  // The site's own values (app/globals.css): the pour, and how a study's header lands.
  const POUR = "cubic-bezier(0.7, 0, 0.2, 1)";
  const CASE = { drain: 320, wait: 340, slide: 48, slideMs: 770, slideEase: "cubic-bezier(0.1, 0.9, 0.2, 1)", fadeMs: 450, lag: 120, restMs: 430 };
  // The headline's band on the captured study, top and bottom in page pixels.
  const SIZES = { desk: { w: 1280, h: 1000, h1: [213, 630] }, phone: { w: 390, h: 760, h1: [154, 339] } };
  const NOTES = {
    today: {
      title: "Today",
      what: "A study opened from a row: the old page stands until the server answers. Then it drains over 320ms, the title starts sliding in at 340ms and the header anchor draws. For about a quarter of a second in between, the ground is bare.",
      list: ["Any other link swaps with no motion and has no bare beat, so the pour is for a study opening from a row only."],
    },
    boards: {
      title: "Board pour, behind the page",
      what: "The page drains as today. As it does, 14 boards pour down the columns behind it in the ground's own color, each bringing its seam back. The title slides in and the header anchor draws exactly as today, at the same moments, over the pour.",
      list: [
        "Nothing covers the page and nothing is added to the wait.",
        "A pour in the ground's color on the ground cannot be seen by itself. What shows it: the seams leave with the old page and come back with each board, and a fresh board is a touch darker, then dries once it is down. A rule on the front of the pour is there to try.",
        "Corrected from the first version of this page: the title starts 340ms after the page starts to change, not 340ms after the drain ends. So the title lands while the last boards are still pouring.",
        "The old page stands until the server answers, as today. The pour starts when the page starts to change. Try 1500ms.",
        "The pour starts under whatever was pressed. Click the page to choose where.",
      ],
    },
  };

  const $ = (id) => document.getElementById(id);
  const stage = $("stage");
  const view = $("view");
  const state = { opt: "boards", route: "home>study", size: "desk", theme: "light", edge: "none", calm: "off" };
  const EDGE = { slab: 6, line: 2, none: 0 };
  let run = 0;

  const columns = (w) => {
    const gutter = Math.min(96, Math.max(20, w * 0.06));
    const content = Math.min(1280, w - 2 * gutter);
    const left = (w - content) / 2;
    return { left, col: content / 12 };
  };

  const key = (page) => `${page}-${state.size}-${state.theme}`;
  const el = (tag, style, cls) => Object.assign(document.createElement(tag), { style, className: cls || "" });

  function slabEl(s) {
    return el("b", `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;opacity:${s.soft ?? 1}`);
  }

  // A page as layers: its type (the headline apart on a study) and its slabs.
  function fillLayer(layer, page) {
    layer.replaceChildren();
    const { w, h, h1 } = SIZES[state.size];
    const shot = () => Object.assign(new Image(), { src: `shots/${key(page)}.png`, alt: "", draggable: false });
    const rest = shot();
    let head = null;
    if (page === "study") {
      const [top, bottom] = h1;
      head = shot();
      head.style.clipPath = `inset(${top}px 0 ${h - bottom}px 0)`;
      rest.style.clipPath = `polygon(0 0, ${w}px 0, ${w}px ${top}px, 0 ${top}px, 0 ${bottom}px, ${w}px ${bottom}px, ${w}px ${h}px, 0 ${h}px)`;
      layer.append(head);
    }
    layer.append(rest);
    const rects = [...(window.SLABS[key(page)] || [])].sort((a, b) => a.y - b.y);
    const slabs = rects.map(slabEl);
    layer.append(...slabs);
    return { head, rest, slabs };
  }

  function scale() {
    const { w, h } = SIZES[state.size];
    const k = stage.clientWidth / w || 1;
    view.style.transform = `scale(${k})`;
    stage.style.height = `${h * k}px`;
  }

  function layout() {
    const { w, h } = SIZES[state.size];
    stage.dataset.size = state.size;
    view.dataset.theme = state.theme;
    view.style.width = `${w}px`;
    view.style.height = `${h}px`;
    scale();
    const { left, col } = columns(w);
    const lines = Array.from({ length: 13 }, (_, k) => left + k * col);
    $("seams").replaceChildren(...lines.map((x) => el("i", `left:${x}px`)));
    const edges = [0, ...lines, w];
    const tone = +$("tone").value / 100;
    const front = EDGE[state.edge];
    $("boards").replaceChildren(
      ...edges.slice(0, -1).map((x, k) => {
        const board = el("i", `left:${x}px;width:${edges[k + 1] - x}px`);
        board.append(el("u", `opacity:${tone}`));
        if (k > 0) board.append(el("s", ""));
        return board;
      }),
    );
    $("fronts").replaceChildren(...edges.slice(0, -1).map((x, k) => el("i", `left:${x}px;width:${edges[k + 1] - x}px;height:${front}px;top:${-front}px`)));
  }

  function rest() {
    run++;
    for (const a of view.getAnimations({ subtree: true })) a.cancel();
    layout();
    fillLayer($("from"), state.route.split(">")[0]);
    $("to").replaceChildren();
    $("from").style.opacity = 1;
    $("to").style.opacity = 0;
  }

  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  const go = (node, frames, duration, delay = 0, easing = POUR) => node.animate(frames, { duration, delay, easing, fill: "both" }).finished.catch(() => {});
  const fadeIn = [{ opacity: 0 }, { opacity: 1 }];
  const fadeOut = [{ opacity: 1 }, { opacity: 0 }];
  // The header anchor's own draw: each piece from both of its ends in to its middle.
  const anchorRun = [
    { clipPath: "polygon(0 0, 0 0, 0 100%, 0 100%, 0 0, 100% 0, 100% 100%, 100% 100%, 100% 0, 100% 0)" },
    { clipPath: "polygon(0 0, 50% 0, 50% 100%, 0 100%, 0 0, 100% 0, 100% 100%, 50% 100%, 50% 0, 100% 0)" },
  ];

  // A study's header lands as it does on the site today.
  function landStudy(next, P) {
    const jobs = [
      go(next.head, [{ translate: `${-CASE.slide}px 0` }, { translate: "0 0" }], CASE.slideMs, 0, CASE.slideEase),
      go(next.head, fadeIn, CASE.fadeMs, 0, "linear"),
      go(next.rest, fadeIn, CASE.restMs, CASE.lag, "ease-out"),
    ];
    const last = next.slabs.length - 1;
    next.slabs.forEach((b, k) => {
      const soft = +b.style.opacity;
      const delay = CASE.lag + (k === 0 ? 0 : k === last ? P * 1.5 : P * 0.5 + (k - 1) * P * 0.3);
      // P here is the site's own pour, 320ms: the header anchor is not the board pour's to change.
      jobs.push(go(b, [{ opacity: 0 }, { opacity: soft }], CASE.restMs, CASE.lag, "ease-out"));
      jobs.push(go(b, anchorRun, P * 2.5, delay));
    });
    return Promise.all(jobs);
  }

  function times() {
    const P = +$("pour").value;
    const G = +$("gap").value;
    const start = +$("start").value;
    const wait = +$("wait").value;
    return { P, G, start, wait, pourEnds: start + P * 1.25 + 13 * G, lands: CASE.wait };
  }

  async function play(pressX) {
    rest();
    const mine = run;
    const alive = () => mine === run;
    const { P, G, start, wait, lands } = times();
    const toPage = state.route.split(">")[1];
    const from = $("from");
    const to = $("to");
    const next = fillLayer(to, toPage);
    const done = () => {
      if (!alive()) return;
      from.replaceChildren(...to.childNodes);
      for (const a of view.getAnimations({ subtree: true })) a.cancel();
      from.style.opacity = 1;
      to.style.opacity = 0;
    };
    const swap = () => {
      to.style.opacity = 1;
      from.style.opacity = 0;
    };

    // The old page stands until the server answers, as on the site.
    await sleep(wait);
    if (!alive()) return;
    if (state.calm === "on") {
      swap();
      return done();
    }
    const t0 = performance.now();
    const until = (ms) => sleep(Math.max(0, ms - (performance.now() - t0)));
    const jobs = [];

    if (state.opt === "boards") {
      // Each board brings its seam back, and is a touch darker until it has dried.
      const w = SIZES[state.size].w;
      const h = SIZES[state.size].h;
      const boards = [...$("boards").children];
      const fronts = [...$("fronts").children];
      const origin = pressX ?? w * 0.3;
      const rank = boards.map((b) => Math.abs(parseFloat(b.style.left) + parseFloat(b.style.width) / 2 - origin));
      const order = [...rank].sort((a, b) => a - b);
      const delay = (k) => start + order.indexOf(rank[k]) * G;
      const front = EDGE[state.edge];
      for (const s of $("seams").children) go(s, [{ opacity: 0.09 }, { opacity: 0 }], CASE.drain);
      boards.forEach((b, k) => {
        jobs.push(go(b, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], P * 1.25, delay(k)));
        jobs.push(go(b.firstChild, [{ opacity: +b.firstChild.style.opacity }, { opacity: 0 }], P * 1.5, delay(k) + P * 1.25));
        go(fronts[k], [{ translate: "0 0" }, { translate: `0 ${h + front}px` }], P * 1.25, delay(k));
      });
    }

    go(from, fadeOut, CASE.drain);
    await until(lands);
    if (!alive()) return;
    swap();
    await Promise.all([...jobs, landStudy(next, CASE.drain)]);
    return done();
  }

  function paint() {
    for (const pick of document.querySelectorAll(".sk-pick")) for (const b of pick.children) b.setAttribute("aria-pressed", String(state[pick.dataset.axis] === b.dataset.v));
    for (const node of document.querySelectorAll("[data-for]")) node.hidden = node.dataset.for !== state.opt;
    for (const id of ["pour", "gap", "wait", "start"]) document.querySelector(`output[for="${id}"]`).textContent = `${$(id).value}ms`;
    document.querySelector('output[for="tone"]').textContent = `${$("tone").value}%`;
    const note = NOTES[state.opt];
    $("note-title").textContent = note.title;
    $("note-what").textContent = note.what;
    $("note-list").replaceChildren(...note.list.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    const { P, pourEnds, lands } = times();
    $("clock").textContent =
      state.opt === "boards"
        ? `From the moment the page starts to change: the title starts at ${lands}ms, as today. The last board is down at ${Math.round(pourEnds)}ms and dry at ${Math.round(pourEnds + P * 1.5)}ms.`
        : `From the moment the page starts to change: the title starts at ${lands}ms.`;
  }

  document.addEventListener("click", (event) => {
    const b = event.target.closest(".sk-pick button");
    if (!b) return;
    state[b.parentElement.dataset.axis] = b.dataset.v;
    paint();
    play();
  });
  for (const id of ["pour", "gap", "wait", "start", "tone"]) {
    $(id).addEventListener("input", paint);
    $(id).addEventListener("change", () => play());
  }
  $("play").addEventListener("click", () => play());
  stage.addEventListener("click", (event) => {
    const box = stage.getBoundingClientRect();
    play(((event.clientX - box.left) / box.width) * SIZES[state.size].w);
  });
  // A change of width only rescales the page: it never stops a pour that is playing.
  new ResizeObserver(scale).observe(stage);

  paint();
  rest();
})();
