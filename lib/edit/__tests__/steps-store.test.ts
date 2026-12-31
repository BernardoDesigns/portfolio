import { describe, expect, it } from "vitest";
import { clearSteps, newest, pack, readSteps, STEP_CAP, unpack, writeSteps, type Kept } from "../steps-store";

const step = (n: number) => ({ id: `s${n}`, at: 1000 + n, name: n ? `Step ${n}` : null, data: { root: { props: { title: "A study" } }, zones: {}, content: [{ type: "RichText", props: { id: "t1", doc: `<p>${n}</p>` } }, { type: "Divider", props: { id: "d1" } }] } });
const kept = (count: number, index = count - 1): Kept => ({ opened: 1000, trimmed: false, index, steps: Array.from({ length: count }, (_, n) => step(n)) });

/** A Storage that holds `room` characters and throws past them, as a full one does. */
function storage(room = Infinity): Storage {
  const held = new Map<string, string>();
  const used = () => [...held.values()].reduce((sum, value) => sum + value.length, 0);
  return {
    get length() {
      return held.size;
    },
    key: (at: number) => [...held.keys()][at] ?? null,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (used() - (held.get(key)?.length ?? 0) + value.length > room) throw new DOMException("full", "QuotaExceededError");
      held.set(key, value);
    },
    removeItem: (key: string) => void held.delete(key),
    clear: () => held.clear(),
  };
}

// docs/specs/session-history.md, criteria 1, 7 and 9.
describe("the steps kept through a refresh", () => {
  it("come back as they were written", () => {
    const store = storage();
    expect(writeSteps(store, "a-study", kept(5, 2))).toBe(true);
    expect(readSteps(store, "a-study")).toEqual(kept(5, 2));
  });

  it("write each distinct block once", () => {
    const text = pack(kept(50));
    // Fifty steps share one divider and one root.
    expect(text.split('\\"Divider\\"').length - 1).toBe(1);
    expect(text.split("A study").length - 1).toBe(1);
  });

  it("are the newest hundred, with the step the page is at", () => {
    const cut = newest(kept(130));
    expect(cut.steps).toHaveLength(STEP_CAP);
    expect(cut.steps[0].id).toBe("s30");
    expect(cut.trimmed).toBe(true);
    expect(cut.index).toBe(STEP_CAP - 1);
    // Undone far back: the window starts at the page's own step.
    const back = newest(kept(130, 10));
    expect(back.steps[0].id).toBe("s10");
    expect(back.index).toBe(0);
    expect(back.steps).toHaveLength(STEP_CAP);
    // Undone all the way: the first hundred from the page on, and none of the older ones went, so nothing says trimmed.
    const first = newest(kept(130, 0));
    expect(first.steps).toHaveLength(STEP_CAP);
    expect(first.steps[0].id).toBe("s0");
    expect(first.index).toBe(0);
    expect(first.trimmed).toBe(false);
  });

  it("read as nothing when the text is not this code's", () => {
    expect(unpack(null)).toBeNull();
    expect(unpack("not json")).toBeNull();
    expect(unpack(JSON.stringify({ v: 2, steps: [] }))).toBeNull();
    expect(unpack(JSON.stringify({ v: 1, parts: [], steps: [{ id: "a", at: 1, root: 4, zones: 0, content: [] }] }))).toBeNull();
  });

  it("are one study's own", () => {
    const store = storage();
    writeSteps(store, "a-study", kept(3));
    expect(readSteps(store, "another")).toBeNull();
    clearSteps(store, "a-study");
    expect(readSteps(store, "a-study")).toBeNull();
  });

  it("make room by dropping other studies' steps first", () => {
    const one = pack(kept(20));
    const store = storage(one.length + 200);
    expect(writeSteps(store, "another", kept(2))).toBe(true);
    expect(writeSteps(store, "a-study", kept(20))).toBe(true);
    expect(readSteps(store, "another")).toBeNull();
    expect(readSteps(store, "a-study")?.steps).toHaveLength(20);
  });

  it("then leave the older half out, once", () => {
    const store = storage(pack(kept(20)).length - 50);
    expect(writeSteps(store, "a-study", kept(20))).toBe(true);
    const back = readSteps(store, "a-study");
    expect(back?.steps).toHaveLength(10);
    expect(back?.steps[0].id).toBe("s10");
    expect(back?.trimmed).toBe(true);
  });

  it("keep nothing when even that does not fit, or there is no storage", () => {
    const store = storage(40);
    expect(writeSteps(store, "a-study", kept(20))).toBe(false);
    expect(readSteps(store, "a-study")).toBeNull();
    expect(writeSteps(undefined, "a-study", kept(2))).toBe(false);
  });
});
