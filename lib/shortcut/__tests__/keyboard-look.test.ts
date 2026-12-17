import { afterEach, describe, expect, it } from "vitest";
import { KEYS_IDLE, navigates, watchKeyboardLook } from "../keyboard-look";

type Heard = (event: { key: string; metaKey: boolean; ctrlKey: boolean }) => void;

/** As much of a document as the watcher touches: the mark on its root and its capture listeners. */
function page() {
  const marks = new Set<string>();
  const heard = new Map<string, Set<Heard>>();
  const doc = {
    documentElement: {
      toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name), on),
      hasAttribute: (name: string) => marks.has(name),
    },
    addEventListener: (type: string, fn: Heard) => void (heard.get(type) ?? heard.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type: string, fn: Heard) => void heard.get(type)?.delete(fn),
  };
  const send = (type: string, init: { key?: string; metaKey?: boolean; ctrlKey?: boolean } = {}) =>
    heard.get(type)?.forEach((fn) => fn({ key: "", metaKey: false, ctrlKey: false, ...init }));
  return { doc: doc as unknown as Document, send, listeners: () => [...heard.values()].reduce((sum, set) => sum + set.size, 0) };
}

let host = page();
const document = () => host.doc;
const idle = (doc: Document = document()) => doc.documentElement.hasAttribute(KEYS_IDLE);
const key = (name: string, init: { metaKey?: boolean; ctrlKey?: boolean } = {}) => host.send("keydown", { key: name, ...init });
const press = () => host.send("pointerdown");

describe("the keyboard look", () => {
  let stops: (() => void)[] = [];
  const watch = (doc: Document = document()) => void stops.push(watchKeyboardLook(doc));
  afterEach(() => {
    stops.forEach((stop) => stop());
    stops = [];
    host = page();
  });

  it("marks the page idle from the start: what script focuses on load draws nothing", () => {
    expect(idle()).toBe(false);
    watch();
    expect(idle()).toBe(true);
  });

  it.each(["Tab", "ArrowDown", "Home", "Enter", " ", "Escape"])("%s is keyboard use: the mark goes", (name) => {
    watch();
    key(name);
    expect(idle()).toBe(false);
  });

  it("a bare Shift, a letter or a shortcut says nothing about where focus is", () => {
    watch();
    key("Shift");
    key("a");
    key("Enter", { metaKey: true });
    key("ArrowLeft", { ctrlKey: true });
    expect(idle()).toBe(true);
    expect(navigates({ key: "Tab", metaKey: false, ctrlKey: true })).toBe(true);
  });

  it("typing is not getting around: Space, Enter and the arrows in a field leave the mark, Tab and Esc take it off", () => {
    const field = { matches: (selector: string) => selector.includes("contenteditable") };
    const button = { matches: () => false };
    for (const name of [" ", "Enter", "ArrowLeft", "Home"]) {
      expect(navigates({ key: name, metaKey: false, ctrlKey: false, target: field })).toBe(false);
      expect(navigates({ key: name, metaKey: false, ctrlKey: false, target: button })).toBe(true);
    }
    expect(navigates({ key: "Tab", metaKey: false, ctrlKey: false, target: field })).toBe(true);
    expect(navigates({ key: "Escape", metaKey: false, ctrlKey: false, target: field })).toBe(true);
  });

  it("any press puts the look away again", () => {
    watch();
    key("Tab");
    press();
    expect(idle()).toBe(true);
  });

  it("asked twice for one page it listens once, and the mark goes only with the last", () => {
    const first = watchKeyboardLook(document());
    const second = watchKeyboardLook(document());
    expect(host.listeners()).toBe(2);
    key("Tab");
    expect(idle()).toBe(false);
    press();
    first();
    first();
    expect(idle()).toBe(true);
    second();
    expect(idle()).toBe(false);
    expect(host.listeners()).toBe(0);
  });

  it("a second window (the editor's canvas) starts idle on its own, whatever the host's state", () => {
    watch();
    key("Tab");
    const canvas = page();
    watch(canvas.doc);
    expect(idle(canvas.doc)).toBe(true);
    expect(idle()).toBe(false);
  });
});
