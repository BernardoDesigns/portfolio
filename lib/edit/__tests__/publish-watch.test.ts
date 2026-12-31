import { describe, expect, it } from "vitest";
import { clearLater, endWatch, endWatchAt, markLater, pageOf, readWatch, studyName, watchPublish, watchStatus, watchText, watchWords, WATCH_LIFE } from "../publish-watch";

// Bernardo, Dec 31, 2026: "I just made am edit to a case study page that is mid publish, then navigated back to the home
// page and it didnt alert me that a publish action was in progress." His pick on the sketch: "The publish follows you".

const COMMIT = "a".repeat(40);
const NOW = 1_800_000_000_000;

function store(text?: string) {
  const kept = new Map<string, string>(text === undefined ? [] : [["publish-watch", text]]);
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}
const read = (from: ReturnType<typeof store>, now = NOW) => readWatch(watchText(from), now);

describe("the record of a publish", () => {
  it("is written as the publish lands and read back by any editor page", () => {
    const tab = store();
    watchPublish({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT }, NOW, tab);
    expect(read(tab)).toEqual({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT, at: NOW });
  });

  it("follows one publish at a time: the latest", () => {
    const tab = store();
    watchPublish({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT }, NOW, tab);
    watchPublish({ to: "/edit", name: "Home", commit: "b".repeat(40) }, NOW + 1000, tab);
    expect(read(tab, NOW + 1000)?.name).toBe("Home");
  });

  it("is not followed after an hour, or when it doesn't read", () => {
    const tab = store();
    watchPublish({ to: "/edit", name: "Home", commit: COMMIT }, NOW, tab);
    expect(read(tab, NOW + WATCH_LIFE)).not.toBeNull();
    expect(read(tab, NOW + WATCH_LIFE + 1)).toBeNull();
    // A clock that went back is not a fresh record.
    expect(read(tab, NOW - 1)).toBeNull();
    for (const text of ["", "{", "null", "[]", '{"to":"/edit","name":"Home","at":1}', JSON.stringify({ to: "/edit", name: "Home", commit: "", at: NOW }), JSON.stringify({ to: 1, name: "Home", commit: COMMIT, at: NOW })]) {
      expect(readWatch(text, NOW)).toBeNull();
    }
    expect(readWatch(null, NOW)).toBeNull();
  });

  it("marks an edit made after Publish, on the page that published only", () => {
    const tab = store();
    watchPublish({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT }, Date.now(), tab);
    markLater("/edit", tab);
    expect(readWatch(watchText(tab))?.later).toBeUndefined();
    markLater("/edit/work/atelier", tab);
    expect(readWatch(watchText(tab))?.later).toBe(true);
    // Nothing to mark with no record.
    const empty = store();
    markLater("/edit", empty);
    expect(watchText(empty)).toBeNull();
  });

  it("ends with its own publish: an earlier publish's end leaves a later record alone", () => {
    const tab = store();
    watchPublish({ to: "/edit", name: "Home", commit: COMMIT }, Date.now(), tab);
    endWatch("b".repeat(40), tab);
    expect(watchText(tab)).not.toBeNull();
    endWatch(COMMIT, tab);
    expect(watchText(tab)).toBeNull();
    watchPublish({ to: "/edit", name: "Home", commit: COMMIT }, Date.now(), tab);
    // Stop, and a note that was read: whatever is followed goes.
    endWatch(undefined, tab);
    expect(watchText(tab)).toBeNull();
  });

  it("forgets the later edit when its draft is discarded, on the page that published only", () => {
    const tab = store();
    watchPublish({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT }, Date.now(), tab);
    markLater("/edit/work/atelier", tab);
    clearLater("/edit", tab);
    expect(readWatch(watchText(tab))?.later).toBe(true);
    clearLater("/edit/work/atelier", tab);
    const watch = readWatch(watchText(tab));
    expect(watch).toMatchObject({ to: "/edit/work/atelier", commit: COMMIT });
    expect(watch?.later).toBeUndefined();
  });

  it("ends for a page that was taken down or deleted, and for no other", () => {
    const tab = store();
    watchPublish({ to: "/edit/work/atelier", name: '"Atelier"', commit: COMMIT }, Date.now(), tab);
    endWatchAt("/edit/work/trust-ramp", tab);
    expect(watchText(tab)).not.toBeNull();
    endWatchAt("/edit/work/atelier", tab);
    expect(watchText(tab)).toBeNull();
  });

  it("survives a browser that keeps nothing", () => {
    const refuses = {
      getItem: () => {
        throw new Error("no");
      },
      setItem: () => {
        throw new Error("no");
      },
      removeItem: () => {
        throw new Error("no");
      },
    };
    expect(() => watchPublish({ to: "/edit", name: "Home", commit: COMMIT }, NOW, refuses)).not.toThrow();
    expect(watchText(refuses)).toBeNull();
    expect(() => markLater("/edit", refuses)).not.toThrow();
    expect(() => endWatch(undefined, refuses)).not.toThrow();
  });
});

describe("what the note and the dot say", () => {
  it("names the page, and the later edit only for a build that went live with one", () => {
    expect(watchWords('"Atelier"', "live")).toBe('"Atelier" is live.');
    expect(watchWords('"Atelier"', "live", true)).toBe('"Atelier" is live. The edit you made after pressing Publish is still a draft.');
    expect(watchWords("Home", "failed", true)).toBe("Home didn't go live: the build failed or was canceled, so the site still shows the previous version. The commit is in GitHub; Vercel says why.");
    expect(watchWords("Photography", "slow")).toBe("Photography is still building. Check back later.");
    expect(watchWords("Home", "unchecked")).toBe("The build of Home can't be checked from here. Vercel shows how it went.");
    expect(watchStatus('"Atelier"')).toBe('Publishing "Atelier"');
  });

  it("quotes a study's title, and has a word for one with none", () => {
    expect(studyName(" Atelier ")).toBe('"Atelier"');
    expect(studyName("")).toBe('"Untitled"');
  });

  it("knows one page under two spellings", () => {
    expect(pageOf("/edit/")).toBe("/edit");
    expect(pageOf("/edit/work/atelier?unpublished")).toBe("/edit/work/atelier");
    expect(pageOf("/")).toBe("/");
  });
});
