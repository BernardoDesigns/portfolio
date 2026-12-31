/**
 * The draft sheet (Bernardo, Dec 26, 2026): what you see between the public page and the editor, where the screen used
 * to go blank. Going in, a sheet of tracing paper comes down over the live page, says the rules (changes save as you
 * type, nothing is public until Publish), and clears to the editor. Going out it is the same sheet in reverse: it
 * frosts over the editor, says where the work stands, and lifts off the public page. While its words are up the mouse
 * pointer turns into the edit dot, or back.
 *
 * The way in and the way out each cross from one document to another, so the sheet is not React's: it is one element
 * this script puts on <body>, and a note in sessionStorage tells the next document to put it back before its first
 * paint. The root layout runs the script on every page (`sheetScript`), and everything else calls `draftSheet`.
 * It imports nothing, so a public page that ships it ships no editor code. The stylesheet draws it (.draft-sheet).
 */

export type SheetWords = { title: string; text: string };
export type SheetPoint = { x: number; y: number };

/** What the sheet says. Going out, which one depends on whether a draft is waiting. */
export const SHEET_WORDS = {
  in: { title: "You\u2019re on the draft.", text: "Changes save as you type. The public page stays as it is until you press Publish." },
  outDraft: { title: "Your draft is saved.", text: "Visitors still see the published page. Come back any time to pick it up." },
  outClean: { title: "You\u2019re back on the public page.", text: "Everything here is published." },
} satisfies Record<string, SheetWords>;

/**
 * The sheet's times, in pours (--duration-pour, 320ms), the same numbers the stylesheet uses. A test holds the two
 * together. `hold` is how long the sheet stays from its first move, however fast the next page is: 3 seconds, the pace
 * Bernardo picked so the words can be read.
 */
export const SHEET_POURS = { fall: 3.25, words: 2.25, wordsWait: 2.375, morphWait: 4.75, dotWait: 0.375, arrow: 1.25, dot: 1.5, clear: 2.625, hold: 9.375 } as const;

type Api = {
  lower: (words: SheetWords, point?: SheetPoint | null) => Promise<void>;
  clear: () => Promise<void>;
  frost: (words: SheetWords, point?: SheetPoint | null) => Promise<void>;
  lift: () => Promise<void>;
};

/**
 * Everything the sheet does, as one function with nothing outside it, so its text can run in the page's first script.
 * Plain script only: no imports, no helpers, nothing a compiler would lift out of it.
 */
export function installDraftSheet(P: typeof SHEET_POURS) {
  const w = window as unknown as { __draftSheet?: Api };
  if (w.__draftSheet) return;
  const KEY = "draft-sheet";
  const POUR = 320;
  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ms = (pours: number) => (still() ? 0 : pours * POUR);
  const wait = (time: number) => new Promise<void>((done) => setTimeout(done, Math.max(0, time)));
  const note = (): { way: string; until: number; title: string; text: string } | null => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEY) || "null");
      return kept && typeof kept.until === "number" ? kept : null;
    } catch {
      return null;
    }
  };
  const keep = (value: object | null) => {
    try {
      if (value) sessionStorage.setItem(KEY, JSON.stringify(value));
      else sessionStorage.removeItem(KEY);
    } catch {}
  };
  const sheet = () => document.querySelector<HTMLElement>(".draft-sheet");
  // Where the mouse was when the last document went away. A new document hears nothing of the mouse until it moves
  // again, and the sheet crosses documents: without this the drawn pointer was gone for the editor's half of the way in.
  const AT = "draft-sheet-at";
  let last: SheetPoint | null = null;
  try {
    const at = JSON.parse(sessionStorage.getItem(AT) || "null");
    if (at && typeof at.x === "number" && typeof at.y === "number") last = { x: at.x, y: at.y };
    sessionStorage.removeItem(AT);
  } catch {}
  window.addEventListener("pagehide", () => {
    try {
      if (last) sessionStorage.setItem(AT, JSON.stringify(last));
    } catch {}
  });
  const place = (el: HTMLElement, point: SheetPoint | null) => {
    const pointer = el.querySelector<HTMLElement>(".draft-sheet-pointer");
    if (!pointer || !point) return;
    pointer.style.translate = point.x + "px " + point.y + "px";
    pointer.hidden = false;
  };
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      last = { x: event.clientX, y: event.clientY };
      const el = sheet();
      if (el) place(el, last);
    },
    { passive: true },
  );
  const build = (way: string, stage: string, words: { title: string; text: string }, point?: SheetPoint | null) => {
    const old = sheet();
    if (old) old.remove();
    const el = document.createElement("div");
    el.className = "draft-sheet";
    el.dataset.way = way;
    el.dataset.stage = stage;
    el.setAttribute("role", "status");
    el.innerHTML =
      // His B sits over the words, the top of the stack (Bernardo, Dec 30, 2026). It is the site bar's own picture, so
      // it is already in the browser when the sheet moves.
      '<p class="draft-sheet-words"><i class="draft-sheet-logo" aria-hidden="true"></i><strong></strong><span></span></p><i class="draft-sheet-tab" aria-hidden="true">Draft</i>' +
      '<i class="draft-sheet-pointer" aria-hidden="true" hidden><svg class="draft-sheet-arrow" viewBox="0 0 16 24"><path d="M1 1v18l4.6-4.2 3 7.2 3-1.3-3-7.1H15Z"/></svg>' +
      '<b><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></b></i>';
    el.querySelector("strong")!.textContent = words.title;
    el.querySelector("span")!.textContent = words.text;
    document.body.append(el);
    place(el, point || last);
    return el;
  };
  const begin = (way: string, stage: string, words: { title: string; text: string }, point?: SheetPoint | null) => {
    build(way, stage, words, point);
    const until = Date.now() + P.hold * POUR;
    keep({ way, until, title: words.title, text: words.text });
    return until;
  };
  const end = (stage: string, time: number) => {
    const el = sheet();
    keep(null);
    if (!el) return Promise.resolve();
    el.dataset.stage = stage;
    return wait(ms(time)).then(() => el.remove());
  };
  const api: Api = {
    // Going in, on the page you are leaving: the sheet comes down, its words arrive, the arrow turns into the dot.
    // Answers when all that has played: go to the editor then.
    lower(words, point) {
      if (sheet()) return Promise.resolve();
      begin("in", "fall", words, point);
      return wait(ms(P.morphWait + P.dotWait + P.dot));
    },
    // Going in, once the editor is ready: the sheet stays its 3 seconds, then clears. With no sheet up (the way in
    // through the sign-in dialog), nothing happens.
    clear() {
      const kept = note();
      if (!sheet()) return Promise.resolve(keep(null));
      return wait(kept ? kept.until - Date.now() : 0).then(() => end("clear", P.clear));
    },
    // Going out, over the editor: the sheet frosts in, its words arrive, the dot turns back into the arrow. Answers
    // when it has stayed its 3 seconds: go to the public page then, with a full page load, and it lifts there.
    frost(words, point) {
      const until = begin("out", "frost", words, point);
      return wait(until - Date.now());
    },
    // The sheet goes up off the page. The next document does this by itself after frost; call it only if the way out
    // did not load a new document.
    lift() {
      return end("lift", P.fall);
    },
  };
  w.__draftSheet = api;

  // A new document: put the sheet back as the last one left it, before the first paint.
  const kept = note();
  const editing = /^\/edit(\/|$)/.test(location.pathname) && !/^\/edit\/sign-in/.test(location.pathname);
  // The way in stopped at the sign-in dialog with the sheet already seen: the editor is told, so it does not come down a
  // second time after the password (Bernardo, Dec 27, 2026). Any other page load forgets it.
  const SEEN = "draft-sheet-seen";
  const signing = /^\/edit\/sign-in/.test(location.pathname);
  try {
    if (signing && kept && kept.way === "in" && Date.now() - kept.until <= 20000) sessionStorage.setItem(SEEN, "1");
    else if (!signing) sessionStorage.removeItem(SEEN);
  } catch {}
  if (!kept || Date.now() - kept.until > 20000 || (kept.way === "in") !== editing) return keep(null);
  if (kept.way === "in") {
    build("in", "down", kept);
    // If no editor ever says it is ready, the sheet still goes.
    setTimeout(() => (sheet()?.dataset.stage === "down" ? void api.clear() : undefined), Math.max(0, kept.until - Date.now()) + 12000);
  } else {
    build("out", "up", kept);
    requestAnimationFrame(() => requestAnimationFrame(() => void api.lift()));
  }
}

/** The page's first script in <body>: the root layout writes it into every page. */
export const sheetScript = `try{(${installDraftSheet.toString()})(${JSON.stringify(SHEET_POURS)})}catch(e){}`;

const none: Api = { lower: async () => {}, clear: async () => {}, frost: async () => {}, lift: async () => {} };
/** The sheet, from any client code: `await draftSheet().lower(SHEET_WORDS.in)`, then go. Does nothing on the server. */
export const draftSheet = (): Api => (typeof window === "undefined" ? none : ((window as unknown as { __draftSheet?: Api }).__draftSheet ?? none));
