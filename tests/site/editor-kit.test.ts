// @vitest-environment happy-dom
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FloatingBar } from "../../components/editor/FloatingBar";
import { PageMenu } from "../../components/editor/PageMenu";
import { SignInDialog } from "../../components/editor/SignInDialog";
import { onEscape } from "../../components/editor/keys";

// Tells React that act() wraps the renders in the DOM tests below.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const kitFiles = readdirSync(path.join(root, "components/editor")).map((f) => `components/editor/${f}`);
// Everything the editor kit adds to the stylesheet sits after its first marker.
const css = read("app/globals.css");
const kitCss = css.slice(css.indexOf("/* ==== Editor kit"));
const noop = () => {};
const html = (props: Partial<Parameters<typeof SignInDialog>[0]> = {}) =>
  renderToStaticMarkup(createElement(SignInDialog, { onSubmit: noop, onClose: noop, ...props }));
const bar = (props: Partial<Parameters<typeof FloatingBar>[0]> = {}) =>
  renderToStaticMarkup(createElement(FloatingBar, { mode: "page", onAction: noop, onDone: noop, onExit: noop, ...props }));
const menu = (props: Partial<Parameters<typeof PageMenu>[0]> = {}) =>
  renderToStaticMarkup(createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: noop, ...props }));
// Each button as { name, attrs }: the name is aria-label, else the text.
const buttons = (out: string) =>
  [...out.matchAll(/<button ([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, inner]) => ({
    attrs,
    name: attrs.match(/aria-label="([^"]*)"/)?.[1] ?? inner.replace(/<[^>]*>/g, ""),
  }));
const byName = (out: string, name: string) => buttons(out).find((b) => b.name === name);
const MARKS = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"] as const;

describe("kit rules", () => {
  it("imports nothing from @puckeditor, lib or app in any file of components/editor", () => {
    expect(kitFiles.length).toBeGreaterThan(0);
    const bad = kitFiles.filter((f) => /from\s+["'](@puckeditor\/|(@\/|(\.\.\/)+)?(lib|app)\/)/.test(read(f)));
    expect(bad).toEqual([]);
  });

  it("uses only --fg and --ground for color, and no shadow, blur, glow or gradient", () => {
    const colors = [...kitCss.matchAll(/(?:^|\s)(?:color|background|border(?:-\w+)?|outline(?:-color)?):\s*([^;]+);/g)].map((m) => m[1]);
    expect(colors.length).toBeGreaterThan(0);
    // The one veil behind the dialog is the foreground token mixed with nothing.
    for (const value of colors) expect(value.replace(/color-mix\(in srgb, /, "(").replace(/var\(--(fg|ground|rule-\w+)\)/g, "")).not.toMatch(/#|rgb|hsl|[a-z]{4,}\(/);
    expect(kitCss.replace(/^[\s\S]*?\*\//, "").replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/shadow|blur|glow|gradient/i);
  });

  it("sets chrome in mono, 12 to 16px, weight 400 or 700", () => {
    expect(kitCss).toMatch(/\.editor-dialog\s*{[^}]*font-family: var\(--font-mono\);/);
    const sizes = [...kitCss.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]);
    for (const size of sizes) expect(size).toMatch(/^(1[2-6]px|var\(--type-mono-(min|max)\))$/);
    const weights = [...kitCss.matchAll(/font-weight:\s*([^;]+);/g)].map((m) => m[1]);
    for (const weight of weights) expect(["400", "700"]).toContain(weight);
  });

  it("gives every control a 44 by 44px hit area and leaves the global focus ring alone off the bar", () => {
    expect(kitCss).toMatch(/\.editor-btn\s*{[^}]*min-width: 44px;[^}]*min-height: 44px;/);
    expect(kitCss).toMatch(/\.editor-dialog input\s*{[^}]*min-height: 44px;/);
    expect(kitCss).toMatch(/\.editor-save\s*{[^}]*min-height: 44px;/);
    // The only outline rules are on the bar, where the global ring would be Ink on Ink.
    const outlines = kitCss.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]*{[^}]*outline[^}]*}/g)!;
    for (const rule of outlines) expect(rule).toMatch(/^\s*\.editor-surface /);
    expect(kitCss).toMatch(/\.editor-surface :focus-visible\s*{[^}]*outline-color: var\(--ground\);[^}]*outline-offset: calc\(var\(--rule-outline\) \* -1\);/);
    expect(kitCss).not.toMatch(/font-style/);
  });

  it("sets the bar in mono, 12px and 14px from 1024, and moves its width over the pour, with none under reduced motion", () => {
    expect(kitCss).toMatch(/\.editor-bar-wrap\s*{[^}]*font-family: var\(--font-mono\);/);
    expect(kitCss).toMatch(/\.editor-bar\s*{[^}]*transition: width var\(--duration-pour\) var\(--ease-pour\);/);
    expect(css).toMatch(/--duration-pour: 320ms;/);
    expect(kitCss).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.editor-bar\s*{\s*transition: none;/);
  });

  it("fixes the bar top center, scrolls its controls under 768px and pins Done and Publish", () => {
    expect(kitCss).toMatch(/\.editor-bar-wrap\s*{[^}]*position: fixed;[^}]*top: 16px;[^}]*margin-inline: auto;/);
    // The strip scrolls and the pinned end is its sibling, so nothing is drawn under it (no sticky overlay).
    expect(kitCss).toMatch(/\.editor-scroll\s*{[^}]*overflow-x: auto;/);
    expect(kitCss).toMatch(/\.editor-pinned\s*{[^}]*flex: none;/);
    expect(kitCss).not.toMatch(/sticky/);
  });

  it("drops a disabled Publish's fill for a 1px outline and a 40 percent label, and fades no other fill", () => {
    const rule = kitCss.match(/\.editor-fill\[aria-disabled="true"\]\s*{([^}]*)}/)![1];
    expect(rule).toMatch(/background: transparent;/);
    expect(rule).toMatch(/color: color-mix\(in srgb, var\(--ground\) 40%, transparent\);/);
    expect(rule).toMatch(/border-color: var\(--ground\);/);
    expect(rule).toMatch(/opacity: 1;/);
    // Any disabled bar control fades its label and glyph and not its box, so a focus ring on it stays full strength.
    const disabled = kitCss.match(/\.editor-surface \.editor-btn\[aria-disabled="true"\]\s*{([^}]*)}/)![1];
    expect(disabled).toMatch(/opacity: 1;/);
    expect(disabled).toMatch(/color: color-mix\(in srgb, var\(--ground\) 40%, transparent\);/);
    expect(kitCss.match(/\.editor-surface \.editor-btn\s*{[^}]*background: transparent;/)).not.toBeNull();
    expect(kitCss).toMatch(/max-width: 767px\)\s*{\s*\.editor-bar-wrap\s*{\s*width: auto;/);
    expect(kitCss).toMatch(/\.editor-bar-wrap\s*{[^}]*right: var\(--editor-margin\);\s*left: var\(--editor-margin\);/);
  });

  it("renders nothing through a portal, and signs in with a native dialog", () => {
    expect(kitFiles.filter((f) => /createPortal|react-dom"/.test(read(f)))).toEqual([]);
    expect(html()).toMatch(/^<dialog /);
  });
});

describe("key helpers", () => {
  it("closes on Escape only, and stops the key there", () => {
    const close = vi.fn();
    const stop = vi.fn();
    onEscape(close)({ key: "Enter", stopPropagation: stop } as never);
    expect(close).not.toHaveBeenCalled();
    onEscape(close)({ key: "Escape", stopPropagation: stop } as never);
    expect(close).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe("sign-in dialog", () => {
  it("shows the title, the shortcut, a password field, the button and the closing line", () => {
    const out = html();
    expect(out).toContain(">Edit mode</h2>");
    expect(out).toContain("⌘ ⇧ E");
    expect(out).toMatch(/<label>Password<input[^>]*type="password"/);
    expect(out).toContain(">Start editing</button>");
    expect(out).toContain("You stay on this case study. Esc closes this and nothing changes.");
    expect(out).toMatch(/aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1"/);
  });

  it("keeps the button live and the field editable until it is waiting", () => {
    const out = html();
    expect(out).not.toMatch(/disabled|readOnly/);
  });

  it("draws the two key marks as glyphs and keeps the shortcut as text for a screen reader", () => {
    const out = html();
    expect(out).toMatch(/class="editor-keys"><span aria-hidden="true"><svg[\s\S]*<\/svg><svg[\s\S]*<\/svg>E<\/span><span>⌘ ⇧ E<\/span>/);
  });

  it("reads Checking…, disables the button and makes the field read-only while waiting", () => {
    const out = html({ waiting: true });
    expect(out).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Checking…<\/button>/);
    expect(out).not.toMatch(/<button[^>]* disabled/);
    expect(out).not.toMatch(/aria-live/);
    expect(out).toContain('<p role="status" class="editor-status">Checking…</p>');
    expect(html()).toContain('<p role="status" class="editor-status"></p>');
    expect(out).toMatch(/<input[^>]*readOnly=""/);
  });

  it("ties the error line to the field and draws the icon beside it", () => {
    const out = html({ error: "That password is wrong." });
    const field = out.match(/<input[^>]*>/)![0];
    const id = field.match(/aria-describedby="([^"]+)"/)![1];
    expect(field).toContain('aria-invalid="true"');
    expect(out).toMatch(new RegExp(`<p id="${id}" role="alert" class="editor-error"><svg[\\s\\S]*</svg>That password is wrong\\.</p>`));
    expect(html()).not.toMatch(/aria-invalid|aria-describedby|role="alert"/);
  });

  it("closes on Esc and on a press on the backdrop, and discards the password with the field", () => {
    const src = read("components/editor/SignInDialog.tsx");
    expect(src).toMatch(/onCancel=\{\(event\) => {\s*event\.preventDefault\(\);\s*onClose\(\);/);
    expect(src).toMatch(/pressOnBackdrop\.current && event\.target === event\.currentTarget\) onClose\(\)/);
    expect(src).not.toMatch(/localStorage|sessionStorage|useState/);
  });
});

describe("floating bar", () => {
  it("shows page mode in order, with the current preview pressed", () => {
    const out = bar({ device: "tablet" });
    expect(buttons(out).map((b) => b.name)).toEqual(["Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    expect(byName(out, "Tablet preview")!.attrs).toContain('aria-pressed="true"');
    expect(byName(out, "Phone preview")!.attrs).toContain('aria-pressed="false"');
    expect(out).toContain('aria-label="Page tools"');
    expect(out.match(/class="editor-surface editor-bar"/g)).toHaveLength(1);
  });

  it("says the save status in words, and an error with the icon and Try again", () => {
    const words = { saved: "Saved · draft", saving: "Saving", unpublished: "Unpublished changes", live: "Live", error: "Not saved" } as const;
    for (const [status, text] of Object.entries(words)) {
      expect(bar({ status: status as keyof typeof words })).toMatch(new RegExp(`<span role="status" class="editor-save">(<svg[\\s\\S]*?</svg>)?${text}</span>`));
    }
    expect(bar({ status: "error" })).toMatch(/editor-save"><svg[\s\S]*<\/svg>Not saved<\/span>[\s\S]*>Try again<\/button>/);
    expect(bar({ status: "live" })).not.toContain("Try again");
  });

  it("gives Publish the only full fill, and disables it while waiting and on Live", () => {
    const out = bar();
    expect(out.match(/editor-fill/g)).toHaveLength(1);
    expect(byName(out, "Publish")!.attrs).toContain("editor-fill");
    expect(byName(out, "Publish")!.attrs).not.toContain("aria-disabled");
    expect(byName(bar({ publishing: true }), "Publishing")!.attrs).toContain('aria-disabled="true"');
    expect(byName(bar({ status: "live" }), "Publish")!.attrs).toContain('aria-disabled="true"');
  });

  it("disables undo, redo and the moves by prop, with aria-disabled and never the attribute", () => {
    const out = bar();
    expect(byName(out, "Undo")!.attrs).toContain('aria-disabled="true"');
    expect(byName(out, "Redo")!.attrs).toContain('aria-disabled="true"');
    expect(byName(bar({ canUndo: true, canRedo: true }), "Undo")!.attrs).not.toContain("aria-disabled");
    const block = bar({ mode: "block", canMoveUp: false, canMoveDown: false });
    expect(byName(block, "Move up")!.attrs).toContain('aria-disabled="true"');
    expect(byName(block, "Move down")!.attrs).toContain('aria-disabled="true"');
    expect(byName(bar({ mode: "block" }), "Move up")!.attrs).not.toContain("aria-disabled");
    for (const mode of ["page", "text", "image", "block"] as const) expect(bar({ mode, canMoveUp: false })).not.toMatch(/<button[^>]* disabled/);
  });

  it("shows only the marks passed in, in order, with a mark that is on pressed", () => {
    const names = (marks: readonly (typeof MARKS)[number][]) => buttons(bar({ mode: "text", marks: [...marks] })).map((b) => b.name);
    expect(names(MARKS)).toEqual(["H2", "H3", "Bold", "Italic", "Link", "List", "Quote", "Clear", "Done"]);
    expect(names(["h2", "h3", "bold", "italic", "link", "quote", "clear"])).not.toContain("List");
    expect(names([])).toEqual(["Done"]);
    const out = bar({ mode: "text", marks: [...MARKS], activeMarks: ["bold"] });
    expect(byName(out, "Bold")!.attrs).toContain('aria-pressed="true"');
    expect(byName(out, "Link")!.attrs).toContain('aria-pressed="false"');
  });

  it("groups the marks by kind, and draws no group, rule or gap for a kind with nothing passed", () => {
    const groups = (marks: (typeof MARKS)[number][]) =>
      (bar({ mode: "text", marks }).match(/<div class="editor-group">.*?<\/div>/g) ?? []).map((group) => group.match(/<button/g)!.length);
    expect(groups([...MARKS])).toEqual([2, 3, 2, 1]);
    expect(groups(["h2", "h3", "bold", "italic", "link", "quote", "clear"])).toEqual([2, 3, 1, 1]);
    expect(groups(["bold", "clear"])).toEqual([1, 1]);
    expect(groups([])).toEqual([]);
  });

  it("sizes the bar to the fraction, and lets script measure the strip but never move it", () => {
    const src = read("components/editor/FloatingBar.tsx");
    expect(src).not.toMatch(/Math\.ceil/);
    // No script in the bar sets or asks for a scroll position: no scrollLeft write, scrollTo, scrollBy or scrollIntoView.
    expect(src).not.toMatch(/scrollLeft\s*(=[^=]|\+=)|scrollTo\(|scrollBy\(|scrollTo\b\s*=/);
    expect(src).not.toMatch(/scrollIntoView/);
    expect(src).toMatch(/box\.style\.width/);
  });

  it("snaps the strip in CSS, with the chevron as a hidden hint cell against the pinned end", () => {
    expect(kitCss).toMatch(/\.editor-scroll\s*{[^}]*scroll-snap-type: x mandatory;/);
    expect(kitCss).toMatch(/\.editor-track \.editor-btn\s*{\s*scroll-snap-align: start;/);
    expect(kitCss).toMatch(/\.editor-more\s*{[^}]*flex: 1 1 0;/);
    const out = bar({});
    expect(out).toMatch(/<span class="editor-more" aria-hidden="true"><svg[^>]*>[\s\S]*?<\/svg><\/span><div class="editor-pinned"/);
    expect(buttons(out).map((b) => b.name)).not.toContain("");
  });

  it("draws italic as a glyph, so the mark is not an italic letter", () => {
    const out = bar({ mode: "text", marks: ["italic"] });
    expect(out).toMatch(/aria-label="Italic"[^>]*><svg[^>]*aria-hidden="true"[\s\S]*<\/svg><\/button>/);
    expect(out).not.toMatch(/>I<|<em|<i>/);
  });

  it("shows image mode with the matching size pressed, or none for a custom span", () => {
    const out = bar({ mode: "image", size: "wide" });
    expect(buttons(out).map((b) => b.name)).toEqual([
      "Replace image", "Alt text", "Caption", "Inline", "Wide", "Full", "Move up", "Move down", "Duplicate", "Delete", "Done",
    ]);
    expect(byName(out, "Wide")!.attrs).toContain('aria-pressed="true"');
    expect(byName(out, "Full")!.attrs).toContain('aria-pressed="false"');
    expect(bar({ mode: "image" })).not.toContain('aria-pressed="true"');
  });

  it("shows block mode, and announces the mode in a polite live region", () => {
    expect(buttons(bar({ mode: "block" })).map((b) => b.name)).toEqual(["Settings", "Move up", "Move down", "Duplicate", "Delete", "Done"]);
    const words = { page: "Page tools", text: "Text tools", image: "Image tools", block: "Block tools" } as const;
    for (const [mode, text] of Object.entries(words)) {
      expect(bar({ mode: mode as keyof typeof words })).toContain(`<p class="sr-only" aria-live="polite">${text}</p>`);
    }
  });

  it("pins Done, or the save status with Try again and Publish, beside the strip and not in it", () => {
    expect(bar({ mode: "text" })).toMatch(/<div class="editor-pinned"><button[^>]*>Done<\/button><\/div><\/div>/);
    const page = bar({ status: "error" });
    const [strip, pinned] = page.split('<div class="editor-pinned">');
    expect(strip).toContain(">Page<");
    expect(strip).not.toMatch(/role="status"|Publish|Try again/);
    expect(pinned).toMatch(/role="status"[\s\S]*Try again<\/button>[\s\S]*editor-fill[^>]*>Publish<\/button>/);
    expect(pinned).not.toContain(">Page<");
  });

  it("sends Esc to an open layer first, else to Done in the tool modes and Exit in page mode, and holds the layer as a child", () => {
    const src = read("components/editor/FloatingBar.tsx");
    expect(src).toContain("onKeyDown={onEscape(escape)}");
    expect(src).toMatch(/let escape = mode === "page" \? onExit : onDone;\s*if \(pageOpen\) escape = act\("page"\);/);
    expect(src).toMatch(/{children}\s*<p className="sr-only"/);
    expect(bar({ pageOpen: true })).toMatch(/aria-haspopup="menu"[^>]*aria-expanded="true"/);
  });
});

describe("page menu", () => {
  it("lists the menu in order with a divider before Delete, in the bar's slot", () => {
    const out = menu();
    expect(out).toMatch(/^<div role="menu" aria-label="Page menu" class="editor-surface editor-layer editor-menu">/);
    expect(buttons(out).map((b) => b.name)).toEqual([
      "Duplicate case study", "History", "Settings (slug, hidden, order)", "All case studies", "Delete case study…", "Exit edit mode · Esc",
    ]);
    expect(out).toMatch(/All case studies<\/button><hr\/><button[^>]*>Delete case study…/);
    expect(out.match(/<hr/g)).toHaveLength(1);
  });

  it("asks in words, with Keep it first and the delete on the second button only", () => {
    const out = menu({ title: "Atlas", startConfirming: true });
    expect(out).toContain("Delete &quot;Atlas&quot;? This cannot be undone.");
    expect(buttons(out).map((b) => b.name)).toEqual(["Keep it", "Delete case study"]);
    expect(out).toMatch(/role="alertdialog"/);
  });

  it("names the question by an id that resolves to the question itself", () => {
    const out = menu({ startConfirming: true });
    const id = out.match(/aria-labelledby="([^"]+)"/)![1];
    expect(out.match(new RegExp(`id="${id}"`, "g"))).toHaveLength(1);
    expect(out).toContain(`<p id="${id}">Delete`);
  });

  it("makes the items no Tab stops", () => {
    expect(menu().match(/tabindex="-1"/g)).toHaveLength(6);
  });

  it("gives the question the items' side padding and a clear gap above its buttons", () => {
    expect(kitCss).toMatch(/\.editor-menu \.editor-btn\s*{[^}]*padding: 0 0\.75rem;/);
    expect(kitCss).toMatch(/\.editor-menu p\s*{[^}]*padding: 0\.75rem 0\.75rem 1rem;/);
  });
});

// The real menu in a DOM, with a Page button standing in for the bar's: keys are dispatched on the focused element,
// and React mounts, unmounts and moves focus as it would in a browser. What a browser adds on top (where its own Tab
// goes next, scroll, paint) is not here.
describe("page menu in a DOM", () => {
  const roots: { unmount: () => void; box: HTMLElement }[] = [];
  afterEach(() => {
    for (const { unmount, box } of roots.splice(0)) {
      act(unmount);
      box.remove();
    }
  });

  function mount() {
    const [onAction, onDelete, onClose] = [vi.fn(), vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      const opener = createElement("button", { type: "button", onClick: () => setOpen(true) }, "Page");
      return createElement("div", null, opener, open && createElement(PageMenu, { title: "Atlas", onAction, onDelete, onClose: close }));
    }
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    roots.push({ unmount: () => root.unmount(), box });
    act(() => root.render(createElement(Host)));
    const page = box.querySelector("button")!;
    page.focus();
    act(() => page.click());
    const press = (key: string, shiftKey = false) => {
      let free = true;
      act(() => {
        free = document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
      });
      return free;
    };
    const find = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === name)!;
    return { box, page, press, find, onAction, onDelete, onClose };
  }

  it("opens with focus on the first item, and the arrows, Home and End move it, wrapping", () => {
    const { box, press } = mount();
    const items = [...box.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(box.querySelector('[role="menu"]')!.getAttribute("aria-label")).toBe("Page menu");
    expect(document.activeElement).toBe(items[0]);
    press("ArrowUp");
    expect(document.activeElement).toBe(items[5]);
    press("ArrowDown");
    expect(document.activeElement).toBe(items[0]);
    press("End");
    expect(document.activeElement).toBe(items[5]);
    press("Home");
    expect(document.activeElement).toBe(items[0]);
  });

  it("leaves every other key alone, and leaves Enter and Space to the browser to press the item", () => {
    const { box, press, find } = mount();
    const first = document.activeElement;
    for (const key of ["a", "Enter", " "]) {
      expect(press(key)).toBe(true);
      expect(document.activeElement).toBe(first);
    }
    // In the question too: only Tab is held there.
    act(() => find("Delete case study…").click());
    const keep = find("Keep it");
    for (const key of ["a", "Enter", " "]) {
      expect(press(key)).toBe(true);
      expect(document.activeElement).toBe(keep);
    }
    expect(box.querySelector('[role="alertdialog"]')).not.toBeNull();
  });

  it("fires an item's callback when it is pressed", () => {
    const { find, onAction } = mount();
    act(() => find("History").click());
    expect(onAction).toHaveBeenCalledWith("history");
  });

  it("closes on Tab and on Shift+Tab, hands focus back to Page and leaves the key to the browser", () => {
    for (const shift of [false, true]) {
      const { box, page, press, onClose } = mount();
      expect(press("Tab", shift)).toBe(true);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(box.querySelector('[role="menu"]')).toBeNull();
      expect(document.activeElement).toBe(page);
    }
  });

  it("closes on Esc and nothing above it hears the key, with focus back on Page", () => {
    const { box, page, press, onClose } = mount();
    const heard = vi.fn();
    document.body.addEventListener("keydown", heard);
    press("Escape");
    document.body.removeEventListener("keydown", heard);
    expect(heard).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(page);
  });

  it("asks before deleting: Keep it holds focus, Tab cycles the two buttons, and only the second deletes", () => {
    const { box, press, find, onDelete, onClose } = mount();
    act(() => find("Delete case study…").click());
    const keep = find("Keep it");
    const remove = find("Delete case study");
    expect(box.querySelector('[role="alertdialog"]')!.textContent).toContain('Delete "Atlas"? This cannot be undone.');
    expect(document.activeElement).toBe(keep);
    for (const [key, shift, at] of [["Tab", false, remove], ["Tab", false, keep], ["Tab", true, remove], ["Tab", true, keep]] as const) {
      expect(press(key, shift)).toBe(false);
      expect(document.activeElement).toBe(at);
    }
    expect(onDelete).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    act(() => remove.click());
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("goes back to the menu with focus on Delete case study… from Keep it and from Esc, without closing", () => {
    const { box, press, find, onClose, onDelete } = mount();
    const back = () => expect(document.activeElement).toBe(find("Delete case study…"));
    act(() => find("Delete case study…").click());
    act(() => find("Keep it").click());
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    back();
    act(() => find("Delete case study…").click());
    press("Escape");
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    back();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });
});

// The real bar with the real menu as its child, as a parent would hold them: Esc goes to the open menu first.
describe("page menu in the floating bar, in a DOM", () => {
  it("sends Esc to the menu and not the bar, then to the bar's exit when nothing is open", () => {
    class Watch {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Watch);
    const [onExit, onClose] = [vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      const onAction = (action: string) => action === "page" && setOpen((was) => !was);
      const menuChild = open && createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: close });
      return createElement(FloatingBar, { mode: "page", pageOpen: open, onAction, onDone: noop, onExit }, menuChild);
    }
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    act(() => root.render(createElement(Host)));
    const button = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === name)!;
    const esc = () => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    const open = () => {
      button("Page").focus();
      act(() => button("Page").click());
    };

    open();
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    esc();
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Page"));

    // With focus back on a bar control, Esc still closes the open menu through the bar and never exits.
    open();
    button("Publish").focus();
    esc();
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(onExit).not.toHaveBeenCalled();

    esc();
    expect(onExit).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    box.remove();
    vi.unstubAllGlobals();
  });
});

describe("direction", () => {
  const direction = read("docs/direction.md");

  it("has an Editor chrome section, and the palette places the bar, its outline and the frame", () => {
    expect(direction).toMatch(/^## Editor chrome$/m);
    const palette = direction.match(/^## Palette\n([\s\S]*?)\n## /m)![1];
    expect(palette).toMatch(/editor bar/);
    expect(palette).toMatch(/frame/);
    expect(palette).not.toMatch(/panel dividers|save bar|panel and bar grounds/);
  });

  it("marks the four editor references as superseded by S9", () => {
    const refs = direction.split("\n").filter((line) => line.includes("(editor chrome)"));
    expect(refs).toHaveLength(4);
    for (const line of refs) expect(line).toContain("superseded by S9");
  });
});
