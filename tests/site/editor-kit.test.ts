// @vitest-environment happy-dom
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { act, createElement, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddBlockLine } from "../../components/editor/AddBlockLine";
import { BlockFrame, blockLabel } from "../../components/editor/BlockFrame";
import { aspectOf, DIVIDER_HEIGHT, EMBED_HEIGHT, MEDIA_HEIGHT, shapeOf, snapHeight, SPACER_HEIGHT, spaceOf, TEXT_HEIGHT, type Height } from "../../components/editor/heights";
import { BlockPicker } from "../../components/editor/BlockPicker";
import { PointerMenu, StatusChip } from "../../components/editor/PointerMenu";
import { SettingsPopover } from "../../components/editor/SettingsPopover";
import { askWords, PageMenu } from "../../components/editor/PageMenu";
import { SignInDialog } from "../../components/editor/SignInDialog";
import { onEscape, useKeyboardLook } from "../../components/editor/keys";
// Tells React that act() wraps the renders in the DOM tests below.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const kitFiles = readdirSync(path.join(root, "components/editor")).map((f) => `components/editor/${f}`);
// Everything the editor kit adds to the stylesheet sits after its first marker.
const css = read("app/globals.css");
// Every focus look waits for keyboard use behind this gate. It weighs nothing, so the rules below are read without it, and
// "focus looks" at the end of this file checks that it is there.
const GATE = ":where(:root:not([data-keys-idle])) ";
const gated = css.slice(css.indexOf("/* ==== Editor kit"));
const kitCss = gated.replaceAll(GATE, "");
const noop = () => {};
const html = (props: Partial<Parameters<typeof SignInDialog>[0]> = {}) =>
  renderToStaticMarkup(createElement(SignInDialog, { onSubmit: noop, onClose: noop, ...props }));
// The shared pieces as the editor draws them: the page tools open above the status chip, and the element tools in the pointer
// menu under a selected element.
const BOX = { top: 100, left: 40, width: 200, height: 30 };
const pageTools = (props: Partial<Parameters<typeof StatusChip>[0]> = {}) =>
  renderToStaticMarkup(createElement(StatusChip, { status: "saved", toolsOpen: true, onAction: noop, ...props }));
const elementTools = (props: Partial<Parameters<typeof PointerMenu>[0]> = {}) =>
  renderToStaticMarkup(createElement(PointerMenu, { mode: "text", anchor: BOX, onOutside: noop, onAction: noop, ...props }));
const menu = (props: Partial<Parameters<typeof PageMenu>[0]> = {}) =>
  renderToStaticMarkup(createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: noop, ...props }));
// Each button as { name, attrs }: the name is aria-label, else the text.
const squashed = (value: string) => value.replace(/\s+/g, " ");
const buttons = (out: string) =>
  [...out.matchAll(/<button ([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, inner]) => ({
    attrs,
    name: attrs.match(/aria-label="([^"]*)"/)?.[1] ?? inner.replace(/<[^>]*>/g, ""),
  }));
const byName = (out: string, name: string) => buttons(out).find((b) => b.name === name);
const MARKS = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"] as const;

describe("kit rules", () => {
  it("imports nothing from @puckeditor, lib or app in any file of components/editor, but the image recipe's shape and the keyboard look", () => {
    expect(kitFiles.length).toBeGreaterThan(0);
    // lib/media/recipe is the one shape the image editor and the server share, so the preview draws what gets baked.
    // lib/shortcut/keyboard-look is the one rule for when focus shows, on public pages and in the editor; it imports nothing.
    const bad = kitFiles.filter((f) => /from\s+["'](@puckeditor\/|(@\/|(\.\.\/)+)?(lib|app)\/(?!(?:media\/recipe|shortcut\/keyboard-look)["']))/.test(read(f)));
    expect(bad).toEqual([]);
  });

  it("uses only --fg and --ground for color, one shadow token on the floating surfaces, and no blur, glow or gradient", () => {
    const colors = [...kitCss.matchAll(/(?:^|\s)(?:color|background|border(?:-\w+)?|outline(?:-color)?):\s*([^;]+);/g)].map((m) => m[1]);
    expect(colors.length).toBeGreaterThan(0);
    // The one veil behind the dialog is the foreground token mixed with nothing.
    for (const value of colors) expect(value.replace(/color-mix\(in srgb, /, "(").replace(/var\(--(fg|ground|rule-\w+)\)/g, "")).not.toMatch(/#|rgb|hsl|[a-z]{4,}\(/);
    const rules = kitCss.replace(/^[\s\S]*?\*\//, "").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(rules).not.toMatch(/blur|glow|gradient/i);
    // The one shadow is the token, set on .editor-surface (the bar and the layers that hang from it), on a carried block on a carried index row and on the edit dot (the plain dot only takes it off).
    const shadows = [...rules.matchAll(/([^{}]*){[^}]*shadow[^}]*}/gi)];
    expect(shadows.map((m) => m[1].trim())).toEqual([".editor-surface", ".editor-block[data-carried] > .editor-pick + *", ".index-edit-row[data-carried]", ".pointer-dot", ".pointer-dot[data-plain]"]);
    expect(rules).toMatch(/\.editor-surface\s*{[^}]*box-shadow: var\(--editor-shadow\);/);
  });

  it("parks the edit dot at the head of the open element's menu, and nowhere on the element", () => {
    // Bernardo, Dec 28, 2026: pinned on the block it covered too much of a small one (a label in the header). It is in
    // the menu instead, beside the strip, with the dot's two colors traded so it reads on the pill.
    expect(read("components/editor/BlockFrame.tsx")).not.toMatch(/editor-pin|PencilGlyph/);
    expect(kitCss).not.toMatch(/\.editor-pin\b/);
    expect(read("components/editor/PointerMenu.tsx")).toMatch(/lead=\{<span className="editor-parked" aria-hidden="true"><PencilGlyph \/><\/span>\}/);
    const parked = kitCss.match(/\n\.editor-parked \{([^}]*)\}/)![1];
    for (const line of ["width: 32px;", "height: 32px;", "border-radius: 50%;", "background: var(--ground);", "color: var(--fg);"]) expect(parked).toContain(line);
    // No dot on the mouse without a hovering, fine pointer, so none parked either.
    expect(kitCss).toMatch(/@media not all and \(hover: hover\) and \(pointer: fine\) \{\s*\.editor-lead \{\s*display: none;/);
  });

  it("builds the shadow token from Ink alone, so it never glows in dark", () => {
    const css = read("app/globals.css");
    const token = css.match(/--editor-shadow:([^;]+);/)?.[1] ?? "";
    expect(token).toMatch(/var\(--color-ink\)/);
    expect(token.replace(/color-mix\(in srgb, var\(--color-ink\) \d+%, transparent\)/g, "")).not.toMatch(/#|rgb|hsl|var\(/);
    expect(css.match(/--editor-shadow:/g)).toHaveLength(1);
  });

  it("sets chrome in mono, 12 to 16px, weight 400 or 700", () => {
    expect(kitCss).toMatch(/\.editor-dialog\s*{[^}]*font-family: var\(--font-mono\);/);
    const sizes = [...kitCss.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]);
    for (const size of sizes) expect(size).toMatch(/^(1[2-6]px|var\(--type-mono-(min|max)\))$/);
    const weights = [...kitCss.matchAll(/font-weight:\s*([^;]+);/g)].map((m) => m[1]);
    for (const weight of weights) expect(["400", "700"]).toContain(weight);
  });

  it("gives every control a 44 by 44px hit area, makes every field a line and draws no focus ring", () => {
    expect(kitCss).toMatch(/\.editor-btn\s*{[^}]*min-width: 44px;[^}]*min-height: 44px;/);
    // A field is a line (Bernardo, Dec 15, 2026): 1px under it, 2px with focus, with the words held still by the padding.
    const field = kitCss.match(/\.editor-dialog input,\s*\.editor-picker input,\s*\.editor-popover input:not\(\[type="checkbox"\]\),\s*\.editor-popover select,\s*\.editor-input\s*{([^}]*)}/)![1];
    expect(field).toMatch(/min-height: 44px;/);
    expect(field).toMatch(/border: 0 solid currentColor;\s*border-bottom-width: var\(--rule-divider\);\s*border-radius: 0;\s*background: transparent;/);
    expect(kitCss).toMatch(/\.editor-input:focus\s*{\s*padding-top: calc\(var\(--rule-outline\) - var\(--rule-divider\)\);\s*border-bottom-width: var\(--rule-outline\);\s*outline: none;/);
    expect(kitCss).toMatch(/\.editor-input::placeholder\s*{\s*color: color-mix\(in srgb, currentColor 50%, transparent\);\s*opacity: 1;/);
    // No control draws a ring: the global one is off on every editor surface. A pill's own outline goes to 2px, over its 1px.
    expect(kitCss).toMatch(/:is\(\.editor-surface, \.editor-dialog, \.editor-frame, \.index-edit-list\) :focus-visible\s*{\s*outline: none;/);
    for (const [selector, token] of [[".index-edit-list .index-new-cancel:focus-visible", "fg"], ['.editor-layer .editor-btn:not([role="menuitem"]):focus-visible', "ground"]])
      expect(kitCss).toContain(`${selector} {\n  outline: var(--rule-outline) solid var(--${token});\n  outline-offset: calc(var(--rule-outline) * -1);`);
    // Keyboard focus has the hover look: a menu row, the add button and the index controls trade, a bar control underscores.
    for (const selector of ['.editor-menu [role="menuitem"]:focus-visible:not([aria-disabled="true"])', ".editor-add-btn:is(:hover, :active, :focus-visible)", ".index-edit-btn:is(:hover, :focus-visible)"])
      expect(kitCss).toContain(`${selector} {`);
    expect(kitCss).toMatch(/\.editor-btn:focus-visible:not\(\.editor-fill, \.editor-line\) \.editor-label::after\s*{\s*transform: scaleX\(1\);/);
    // The other outlines are the 1px --ground lines the frame, its handle, its points and the add button draw outside
    // themselves, the focused checkbox's second pixel, and the dashed lines on the canvas.
    const outlines = [...kitCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*){([^{}]*(?<![-\w])outline:[^{}]*)}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
    // The image editor's crop box lies on a photo, which does not trade, so its line is Poured grey in both themes: 1px, 2px
    // with focus.
    const crop = outlines.filter(({ selector }) => /\.editor-image-box/.test(selector));
    expect(crop.map(({ body }) => body.match(/outline: ([^;]+);/)![1])).toEqual(["var(--rule-divider) solid var(--color-poured)", "var(--rule-outline) solid var(--color-poured)"]);
    for (const { selector, body } of outlines.filter((rule) => !crop.includes(rule))) {
      if (/outline: none;/.test(body)) continue;
      if (/dashed/.test(body)) expect(selector).toMatch(/\[data-edit-(hover|selected)\]|\[data-files-over\]|^\.editor-pick:focus-visible$/);
      else if (/outline: var\(--rule-outline\) solid/.test(body)) expect(selector).toMatch(/^(\.editor-fill:focus-visible|\.editor-surface \.editor-btn:is\(\.editor-fill, \.editor-line\):focus-visible),/);
      else expect(body).toMatch(/outline: var\(--rule-divider\) solid var\(--ground\);/);
    }
    expect(kitCss).not.toMatch(/font-style/);
  });

  it("sets the picker and the popover in 12px, 14px from 1024, weight 400, with the popover's title at 400", () => {
    expect(kitCss).toMatch(/\.editor-picker,\s*\.editor-popover\s*{[^}]*font-size: 12px;[^}]*font-weight: 400;/);
    expect(kitCss).toMatch(/@media \(min-width: 1024px\)\s*{\s*\.editor-picker,\s*\.editor-popover\s*{\s*font-size: 14px;/);
    expect(kitCss).toMatch(/\.editor-popover h2\s*{\s*font-weight: 400;/);
  });

  it("sets the pill in mono, 12px and 14px from 1024, and moves its width over the pour, with none under reduced motion", () => {
    expect(kitCss).toMatch(/\.editor-pointer,\s*\.editor-chip-wrap\s*{[^}]*font-family: var\(--font-mono\);/);
    expect(kitCss).toMatch(/\.editor-bar\s*{[^}]*transition: width var\(--duration-pour\) var\(--ease-pour\);/);
    expect(css).toMatch(/--duration-pour: 320ms;/);
    expect(kitCss).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.editor-bar,\s*\.editor-pointer,\s*\.editor-pointer > \.editor-bar,\s*:is\(\.editor-bar, \.editor-chip, \.editor-dialog\) \.editor-label::after\s*{\s*transition: none;/);
  });

  it("scrolls the pill's controls under 768px and pins Publish", () => {
    // The strip scrolls and the pinned end is its sibling, so nothing is drawn under it (no sticky overlay).
    expect(kitCss).toMatch(/\.editor-scroll\s*{[^}]*overflow-x: auto;/);
    expect(kitCss).toMatch(/\.editor-pinned\s*{[^}]*flex: none;/);
    // The image editor's bar is the one sticky thing: it stays in the window while a tall image runs past it.
    expect([...kitCss.matchAll(/([^{}]*){[^}]*sticky[^}]*}/g)].map((m) => m[1].trim())).toEqual([".editor-image-bar"]);
  });

  it("drops a disabled Publish's fill for a 1px outline and a 40 percent label, and fades no other fill", () => {
    const rule = kitCss.match(/\.editor-surface \.editor-fill\[aria-disabled="true"\]\s*{([^}]*)}/)![1];
    expect(rule).toMatch(/background: transparent;/);
    expect(rule).toMatch(/color: color-mix\(in srgb, var\(--ground\) 40%, transparent\);/);
    expect(rule).toMatch(/border-color: var\(--ground\);/);
    expect(rule).toMatch(/opacity: 1;/);
    // The sign-in button, on the page's ground, does the same.
    const dialog = kitCss.match(/}\s*(?:\/\*[^*]*\*\/\s*)?\.editor-fill\[aria-disabled="true"\]\s*{([^}]*)}/)![1];
    expect(dialog).toMatch(/background: transparent;\s*color: color-mix\(in srgb, var\(--fg\) 40%, transparent\);\s*opacity: 1;/);
    // Any disabled bar control fades its label and glyph and not its box, so an outline on it stays full strength.
    const disabled = kitCss.match(/\.editor-surface \.editor-btn\[aria-disabled="true"\]\s*{([^}]*)}/)![1];
    expect(disabled).toMatch(/opacity: 1;/);
    expect(disabled).toMatch(/color: color-mix\(in srgb, var\(--ground\) 40%, transparent\);/);
    expect(kitCss.match(/\.editor-surface \.editor-btn\s*{[^}]*background: transparent;/)).not.toBeNull();
  });

  it("renders nothing through a portal, and signs in with a native dialog", () => {
    expect(kitFiles.filter((f) => /createPortal|react-dom"/.test(read(f)))).toEqual([]);
    expect(html()).toMatch(/^<dialog /);
  });

  it("names the old movable bar nowhere in components, stories or tests/site, and keeps what the pointer menu shares in tools.tsx", () => {
    // Built from two halves, so this file does not name it either.
    const old = ["Floating", "Bar"].join("");
    const walk = (dir: string): string[] =>
      readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]));
    const files = ["components", "stories", "tests/site"].flatMap(walk).filter((f) => /\.(tsx?|css|mdx)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => read(f).includes(old))).toEqual([]);
    expect(kitFiles).not.toContain(`components/editor/${old}.tsx`);
    const shared = ["ANNOUNCE", "ElementTools", "PageTools", "Pill", "PublishTool", "STATUS"];
    const tools = read("components/editor/tools.tsx");
    for (const name of shared) expect(tools).toMatch(new RegExp(`export (const|function) ${name}\\b`));
    const used = read("components/editor/PointerMenu.tsx").match(/import \{([^}]*)\} from "\.\/tools";/)![1].split(",").map((name) => name.trim());
    expect(used.sort()).toEqual(shared);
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
  it("shows the title, the shortcut, a password field with no label on screen, both buttons and nothing under Cancel", () => {
    const out = html();
    expect(out).toContain(">Enter Content Manager</h2>");
    expect(out).toContain("⌘ ⇧ E");
    expect(out).toMatch(/<input[^>]*type="password"[^>]*aria-label="Password" placeholder="Password"/);
    expect(out).not.toMatch(/<label|>\s*Password/);
    expect(buttons(out).map((b) => b.name)).toEqual(["Start editing", "Cancel"]);
    // Cancel is the last thing to read: only the empty status follows it (Bernardo, Dec 24, 2026).
    expect(out).toMatch(/Cancel<\/span><\/button><p role="status" class="editor-status"><\/p><\/form>/);
    expect(out).toMatch(/aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1"/);
  });

  it("has Cancel on every device, and drops the shortcut on a touch screen by stylesheet alone", () => {
    expect(byName(html(), "Cancel")!.attrs).toBe('type="button" class="editor-btn editor-line"');
    expect(kitCss).toMatch(/@media \(hover: none\), \(pointer: coarse\) {\s*\.editor-dialog \.editor-keys {\s*display: none;\s*}\s*}/);
    expect(read("components/editor/SignInDialog.tsx")).not.toMatch(/matchMedia/);
  });

  it("keeps the button live and the field editable until it is waiting", () => {
    const out = html();
    expect(out).not.toMatch(/disabled/);
    expect(out.match(/<input type="password"[^>]*>/)![0]).not.toMatch(/readOnly/);
  });

  it("gives a password manager a name to file the password under: a field nobody sees or tabs to, before the password", () => {
    const out = html();
    // Bernardo, Dec 27, 2026: his Mac's password manager would not fill a form that was a lone password.
    expect(out).toMatch(/<input type="text" autoComplete="username" readOnly="" hidden="" tabindex="-1" aria-hidden="true" name="username" value="editor"\/><input type="password"/);
    expect(out.match(/<input type="password"[^>]*>/)![0]).toContain('autoComplete="current-password"');
    expect(out.match(/<input type="password"[^>]*>/)![0]).toContain('name="password"');
  });

  it("draws the two key marks as glyphs and keeps the shortcut as text for a screen reader", () => {
    const out = html();
    expect(out).toMatch(/class="editor-keys"><span aria-hidden="true"><svg[\s\S]*<\/svg><svg[\s\S]*<\/svg>E<\/span><span>⌘ ⇧ E<\/span>/);
  });

  it("reads Checking…, disables the button and makes the field read-only while waiting", () => {
    const out = html({ waiting: true });
    expect(out).toMatch(/<button[^>]*aria-disabled="true"[^>]*><span class="editor-label">Checking…<\/span><\/button>/);
    expect(out).not.toMatch(/<button[^>]* disabled/);
    expect(out).not.toMatch(/aria-live/);
    expect(out).toContain('<p role="status" class="editor-status">Checking…</p>');
    expect(html()).toContain('<p role="status" class="editor-status"></p>');
    expect(out).toMatch(/<input type="password"[^>]*readOnly=""/);
  });

  it("ties the error line to the field and draws the icon beside it", () => {
    const out = html({ error: "That password is wrong." });
    const field = out.match(/<input type="password"[^>]*>/)![0];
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

describe("shared tools", () => {
  // Bernardo, Dec 31, 2026, on the sketch: "The publish follows you".
  it("wears the publishing ring for a publish made on another page, and leaves the page's own Publish alone", () => {
    const folded = (props: Partial<Parameters<typeof StatusChip>[0]> = {}) => renderToStaticMarkup(createElement(StatusChip, { status: "saved", onAction: noop, ...props }));
    const dot = (out: string) => /<span class="editor-dot" data-shape="([a-z]+)" aria-hidden="true"><\/span><span class="editor-chip-words">([^<]*)<\/span>/.exec(out)!.slice(1);
    // The page has changes of its own: pink, and its own words.
    expect(dot(folded())).toEqual(["ready", "Saved · draft"]);
    // Followed: the ring, whatever the page's own status, and both said.
    expect(dot(folded({ following: "Publishing &quot;Atelier&quot;" }))[0]).toBe("dashed");
    expect(dot(folded({ following: "Publishing Home" }))).toEqual(["dashed", "Saved · draft. Publishing Home"]);
    expect(dot(folded({ status: "live", following: "Publishing Home" }))).toEqual(["dashed", "Live. Publishing Home"]);
    // The bar is this page's: Publish is still Publish, and nothing offers Stop.
    const open = pageTools({ following: "Publishing Home" });
    expect(byName(open, "Publish")).toBeDefined();
    expect(byName(open, "Stop publishing")).toBeUndefined();
    expect(open).not.toMatch(/>Publishing</);
  });

  it("shows the page tools in order above the chip, with the current preview pressed", () => {
    const out = pageTools({ device: "tablet" });
    expect(buttons(out).map((b) => b.name)).toEqual(["Saved · draft", "Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    expect(byName(out, "Tablet preview")!.attrs).toContain('aria-pressed="true"');
    expect(byName(out, "Phone preview")!.attrs).toContain('aria-pressed="false"');
    expect(out).toContain('aria-label="Page tools"');
    expect(out.match(/class="editor-surface editor-bar"/g)).toHaveLength(1);
  });

  it("says a failed save on the one button in Publish's place, and on no other status", () => {
    expect(pageTools({ status: "error" })).toMatch(/Not saved · Retry<\/span><\/button>/);
    expect(byName(pageTools({ status: "error" }), "Publish")).toBeUndefined();
    for (const status of ["saved", "saving", "unpublished", "live"] as const) expect(pageTools({ status })).not.toContain("Retry");
  });

  it("gives Publish the only full fill, and disables it while waiting and on Live", () => {
    const out = pageTools();
    expect(out.match(/editor-fill/g)).toHaveLength(1);
    expect(byName(out, "Publish")!.attrs).toContain("editor-fill");
    expect(byName(out, "Publish")!.attrs).not.toContain("aria-disabled");
    expect(byName(pageTools({ publishing: true }), "Publishing")!.attrs).toContain('aria-disabled="true"');
    expect(byName(pageTools({ status: "live" }), "Publish")!.attrs).toContain('aria-disabled="true"');
  });

  it("offers Stop first while a publish can be stopped, in the same box as Publishing, and says Stopping once pressed", () => {
    const out = pageTools({ publishing: true, onStop: noop });
    const stop = byName(out, "Stop publishing")!;
    expect(stop.attrs).not.toContain("aria-disabled");
    expect(stop.attrs).toContain("editor-line editor-state");
    // Both words are laid in one cell, and only Stop shows.
    expect(out).toMatch(/<span class="editor-flip"><span data-shown="true"><svg[^>]*>.*?<\/svg>Stop<\/span><span><span class="editor-dot" data-shape="dashed" aria-hidden="true"><\/span>Publishing<\/span><\/span>/);
    expect(out.match(/editor-fill/g)).toBeNull();
    const stopping = pageTools({ publishing: true, onStop: noop, stopping: true });
    expect(byName(stopping, "Stopping")!.attrs).toContain('aria-disabled="true"');
    expect(stopping).not.toContain("editor-flip");
    // Without a way to stop, Publishing is as it was.
    expect(pageTools({ publishing: true })).not.toContain("editor-flip");
  });

  it("disables undo, redo and the moves by prop, with aria-disabled and never the attribute", () => {
    const out = pageTools();
    expect(byName(out, "Undo")!.attrs).toContain('aria-disabled="true"');
    expect(byName(out, "Redo")!.attrs).toContain('aria-disabled="true"');
    expect(byName(pageTools({ canUndo: true, canRedo: true }), "Undo")!.attrs).not.toContain("aria-disabled");
    const block = elementTools({ mode: "block", canMoveUp: false, canMoveDown: false });
    expect(byName(block, "Move up")!.attrs).toContain('aria-disabled="true"');
    expect(byName(block, "Move down")!.attrs).toContain('aria-disabled="true"');
    expect(byName(elementTools({ mode: "block" }), "Move up")!.attrs).not.toContain("aria-disabled");
    for (const mode of ["text", "image", "block"] as const) expect(elementTools({ mode, canMoveUp: false })).not.toMatch(/<button[^>]* disabled/);
    expect(out).not.toMatch(/<button[^>]* disabled/);
  });

  it("disables Publish with canPublish false and fires nothing from it, and the image and block controls named in disabled", () => {
    expect(byName(pageTools({ canPublish: false, status: "unpublished" }), "Publish")!.attrs).toContain('aria-disabled="true"');
    expect(byName(pageTools({ status: "unpublished" }), "Publish")!.attrs).not.toContain("aria-disabled");
    const image = elementTools({ mode: "image", disabled: ["replace", "edit", "alt"] });
    for (const name of ["Replace image", "Edit", "Alt text"]) expect(byName(image, name)!.attrs).toContain('aria-disabled="true"');
    // Duplicate is not named, so it stays live.
    expect(byName(image, "Duplicate")!.attrs).not.toContain("aria-disabled");
    expect(byName(elementTools({ mode: "block", disabled: ["settings"] }), "Settings")!.attrs).toContain('aria-disabled="true"');
    expect(elementTools({ mode: "image", disabled: ["replace"] })).not.toMatch(/<button[^>]* disabled/);
    expect(elementTools({ mode: "image" })).not.toContain("aria-disabled");
  });

  it("leaves Settings out whole where a block has nothing to set, with its group, and changes no other tool", () => {
    const names = (out: string) => buttons(out).map((b) => b.name);
    const [all, without] = [elementTools({ mode: "block" }), elementTools({ mode: "block", without: ["settings"] })];
    expect(names(all)[0]).toBe("Settings");
    expect(names(without)).toEqual(names(all).slice(1));
    expect(all.match(/class="editor-group"/g)).toHaveLength(2);
    expect(without.match(/class="editor-group"/g)).toHaveLength(1);
  });

  it("fires nothing when a disabled control is pressed, Publish with canPublish false included", () => {
    class Watch {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Watch);
    const onAction = vi.fn();
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    const press = (name: string) => act(() => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!.click());
    act(() => root.render(createElement(StatusChip, { status: "unpublished", toolsOpen: true, canPublish: false, onAction })));
    press("Publish");
    expect(onAction).not.toHaveBeenCalled();
    act(() => root.render(createElement(PointerMenu, { mode: "image", anchor: BOX, disabled: ["replace", "alt"], onAction, onOutside: noop })));
    press("Replace image");
    press("Alt text");
    expect(onAction).not.toHaveBeenCalled();
    press("Edit");
    expect(onAction).toHaveBeenCalledWith("edit");
    act(() => root.unmount());
    box.remove();
    vi.unstubAllGlobals();
  });

  it("shows only the marks passed in, in order, with a mark that is on pressed, then the block's own tools", () => {
    const names = (marks: readonly (typeof MARKS)[number][]) => buttons(elementTools({ mode: "text", marks: [...marks] })).map((b) => b.name);
    // A click in a text block always lands in its text, so the block's own tools have to be in this bar too: the move
    // arrows as well (Bernardo, Dec 28, 2026: every block's menu has them).
    const block = ["Move up", "Move down", "Duplicate", "Delete"];
    // Emoji rides with Link, right after it (docs/specs/emoji-picker.md), and is gone where Link is.
    expect(names(MARKS)).toEqual(["H2", "H3", "Bold", "Italic", "Link", "Emoji", "List", "Quote", "Clear", ...block]);
    expect(names(["bold", "clear"])).not.toContain("Emoji");
    const face = (emojiOpen: boolean) => byName(elementTools({ mode: "text", marks: [...MARKS], emojiOpen }), "Emoji")!.attrs;
    expect(face(false)).toContain('aria-haspopup="dialog" aria-expanded="false"');
    expect(face(true)).toContain('aria-pressed="true"');
    expect(face(true)).toContain('aria-expanded="true"');
    expect(names(["h2", "h3", "bold", "italic", "link", "quote", "clear"])).not.toContain("List");
    expect(names([])).toEqual(block);
    const out = elementTools({ mode: "text", marks: [...MARKS], activeMarks: ["bold"] });
    expect(byName(out, "Bold")!.attrs).toContain('aria-pressed="true"');
    expect(byName(out, "Link")!.attrs).toContain('aria-pressed="false"');
  });

  it("groups the marks by kind, and draws no group, rule or gap for a kind with nothing passed", () => {
    const groups = (marks: (typeof MARKS)[number][]) =>
      (elementTools({ mode: "text", marks }).match(/<div class="editor-group">.*?<\/div>/g) ?? []).map((group) => group.match(/<button/g)!.length);
    // The last group of four is the block's own: the two arrows, Duplicate and Delete, behind its own rule.
    // The inline group is bold, italic, Link and the emoji tool that rides with Link.
    expect(groups([...MARKS])).toEqual([2, 4, 2, 1, 4]);
    expect(groups(["h2", "h3", "bold", "italic", "link", "quote", "clear"])).toEqual([2, 4, 1, 1, 4]);
    expect(groups(["bold", "clear"])).toEqual([1, 1, 4]);
    expect(groups([])).toEqual([4]);
  });

  // The header's summary is text but no block: the arrows, Duplicate and Delete would have nothing to act on there.
  it("leaves Duplicate and Delete off the text bar when told they have no block, with no empty group or rule left behind", () => {
    const tools = (without: ("duplicate" | "delete")[]) => elementTools({ mode: "text", marks: ["bold", "clear"], without });
    const names = (out: string) => buttons(out).map((b) => b.name);
    const groups = (out: string) => (out.match(/<div class="editor-group">.*?<\/div>/g) ?? []).length;
    expect(names(tools(["duplicate", "delete"]))).toEqual(["Bold", "Clear"]);
    expect(groups(tools(["duplicate", "delete"]))).toBe(2);
    expect(names(tools(["delete"]))).toEqual(["Bold", "Clear", "Move up", "Move down", "Duplicate"]);
    expect(names(tools(["duplicate"]))).toEqual(["Bold", "Clear", "Move up", "Move down", "Delete"]);
    expect(groups(tools(["delete"]))).toBe(3);
  });

  it("sizes the pill to the fraction, and lets script move the strip only on the chevron's press", () => {
    const src = read("components/editor/tools.tsx");
    expect(src).not.toMatch(/Math\.ceil/);
    // Nothing in the pill sets a scroll position but the chevron's press, which moves the strip by its own width and
    // leaves the resting place to the snap: no scrollLeft write, scrollTo or scrollIntoView, and one scrollBy.
    expect(src).not.toMatch(/scrollLeft\s*(=[^=]|\+=)|scrollTo\(|scrollTo\b\s*=/);
    expect(src.match(/scrollBy\(/g)).toHaveLength(1);
    expect(src).toMatch(/const turn = \(\) => {[^}]*prefers-reduced-motion: reduce[^}]*scrollBy\({ left: more === "right" \? box\.clientWidth : -back\.current/);
    expect(src).not.toMatch(/scrollIntoView/);
    expect(src).toMatch(/box\.style\.width/);
  });

  it("snaps the strip in CSS, with the chevron a named button in its cell against the pinned end", () => {
    expect(kitCss).toMatch(/\.editor-scroll\s*{[^}]*scroll-snap-type: x mandatory;/);
    expect(kitCss).toMatch(/\.editor-track \.editor-btn\s*{\s*scroll-snap-align: start;/);
    expect(kitCss).toMatch(/\.editor-more\s*{[^}]*flex: 1 1 0;/);
    const out = pageTools();
    // At rest, before anything is measured, it is blank fill and no control. With more to show it is a button with a name.
    expect(out).toMatch(/<span class="editor-more" aria-hidden="true"><svg[^>]*>[\s\S]*?<\/svg><\/span><div class="editor-pinned"/);
    const src = read("components/editor/tools.tsx");
    expect(src).toContain('<button type="button" className="editor-more" aria-label={more === "left" ? "Earlier tools" : "More tools"} onClick={turn}>');
    // It keeps the bar's look: no fill, no outline of its own, the bar's 44px height, and the bar's underscore under the pointer.
    expect(kitCss).toMatch(/\.editor-more\s*{[^}]*min-height: 44px;[^}]*border: 0;\s*background: transparent;\s*color: inherit;/);
    expect(kitCss).toMatch(/\.editor-more:hover \.editor-label::after\s*{\s*transform: scaleX\(1\);/);
    expect(kitCss).toMatch(/\.editor-more:focus-visible \.editor-label::after\s*{\s*transform: scaleX\(1\);/);
    expect(buttons(out).map((b) => b.name)).not.toContain("");
  });

  it("leaves the previews out on a phone and a tablet, their group whole, so the bar starts at undo and Page is in view", () => {
    expect(squashed(kitCss)).toContain("@media (max-width: 767px), (hover: none), (pointer: coarse) { .editor-group:has(> .editor-device) { display: none; } .editor-track > .editor-group:has(> .editor-device) + .editor-group::before { content: none; }");
    // They are still in the markup, three in one group, ahead of undo: the stylesheet alone decides, so nothing flashes.
    expect(pageTools()).toMatch(/<div class="editor-group">(<button[^>]*class="editor-btn editor-device"[^>]*>[\s\S]*?<\/button>){3}<\/div><div class="editor-group"><button[^>]*aria-label="Undo"/);
    // Pill measures only controls that have a box.
    expect(read("components/editor/tools.tsx")).toContain("return width ? [[left - origin, right - origin]] : [];");
  });

  it("draws italic as a glyph, so the mark is not an italic letter", () => {
    const out = elementTools({ mode: "text", marks: ["italic"] });
    expect(out).toMatch(/aria-label="Italic"[^>]*><span class="editor-label"><svg[^>]*aria-hidden="true"[\s\S]*<\/svg><\/span><\/button>/);
    expect(out).not.toMatch(/>I<|<em|<i>/);
  });

  it("shows image tools with no size control and no pressed control", () => {
    const out = elementTools({ mode: "image" });
    expect(buttons(out).map((b) => b.name)).toEqual(["Replace image", "Edit", "Alt text", "Move up", "Move down", "Duplicate", "Delete"]);
    expect(out).not.toContain("aria-pressed");
  });

  it("pins the one button beside the strip and not in it, and the pointer menu pins nothing", () => {
    const [strip, pinned] = pageTools({ status: "error" }).split('<div class="editor-pinned">');
    expect(strip).toContain(">Page<");
    expect(strip).not.toMatch(/Publish|Retry/);
    expect(pinned).toMatch(/Not saved · Retry<\/span><\/button>/);
    expect(buttons(pinned)).toHaveLength(1);
    expect(pinned).not.toContain(">Page<");
    expect(elementTools({ mode: "text", marks: ["bold"] })).not.toContain("editor-pinned");
  });

  it("shows Page alone beside the same Publish end on a page with no previews and no undo", () => {
    for (const status of ["saved", "saving", "unpublished", "live", "error"] as const) {
      for (const props of [{ status }, { status, publishing: true }, { status, failed: "publish" as const }, { status, canPublish: false }]) {
        const [all, alone] = [pageTools(props), pageTools({ ...props, pageOnly: true })];
        expect(buttons(alone.split('<div class="editor-pinned">')[0]).map((b) => b.name).slice(1)).toEqual(["Page"]);
        expect(alone.split('<div class="editor-pinned">')[1]).toBe(all.split('<div class="editor-pinned">')[1]);
        expect(alone.split('class="editor-surface editor-bar"')[0]).toBe(all.split('class="editor-surface editor-bar"')[0]);
      }
    }
    expect(pageTools({ pageOnly: true, pageOpen: true })).toMatch(/aria-haspopup="menu"[^>]*aria-expanded="true"/);
  });

  it("marks the Page tool open when the page menu is, and not otherwise", () => {
    expect(pageTools({ pageOpen: true })).toMatch(/aria-haspopup="menu"[^>]*aria-expanded="true"/);
    expect(pageTools()).toMatch(/aria-haspopup="menu"[^>]*aria-expanded="false"/);
  });
});

describe("page menu", () => {
  it("lists the menu in order with two dividers, in the bar's slot", () => {
    const out = menu();
    expect(out).toMatch(/^<div role="menu" aria-label="Page menu" class="editor-surface editor-layer editor-menu">/);
    expect(buttons(out).map((b) => b.name)).toEqual([
      "Preview", "Duplicate case study", "History", "Settings (slug, hidden, order)",
      "All case studies", "Exit edit mode · Esc", "Discard draft…", "Delete case study…",
    ]);
    // Every line opens with its mark (Bernardo, Dec 31, 2026), hidden from a screen reader, then its words.
    expect(out).toMatch(/Settings \(slug, hidden, order\)<\/button><hr\/><button[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>All case studies/);
    expect(out).toMatch(/Exit edit mode · Esc<\/button><hr\/><button[^>]*><svg[^>]*>.*?<\/svg>Discard draft…/);
    expect(out.match(/<button[^>]*role="menuitem"[^>]*><svg/g)).toHaveLength(8);
    expect(out.match(/<hr/g)).toHaveLength(2);
    // The whole site's lock wears the padlock (his pick, Dec 31, 2026), and its open one on the line that unlocks.
    const closed = menu({ title: "Home", only: ["password", "site"], onSiteLock: noop });
    const opened = menu({ title: "Home", only: ["password", "site"], onSiteLock: noop, siteLocked: true });
    expect(closed).toMatch(/M8\.5 10\.5V7\.5a3\.5 3\.5 0 0 1 7 0v3"><\/path><\/svg>Lock whole site…/);
    expect(opened).toMatch(/M8\.5 10\.5V6\.5a3\.5 3\.5 0 0 1 6\.8-1\.2"><\/path><\/svg>Unlock site/);
    // A hidden study's menu shows it in the index, under the index row's open eye; a study that is shown has no such line.
    expect(out).not.toContain("Show in the index");
    expect(menu({ onShow: noop })).toMatch(/Settings \(slug, hidden, order\)<\/button><hr\/><button[^>]*><svg[^>]*><path d="M2\.5 12S6 5\.5 12 5\.5[^"]*"><\/path><circle cx="12" cy="12" r="3"><\/circle><\/svg>Show in the index<\/button>/);
    // The key after Exit is the parent's to name, or to leave out.
    expect(menu({ exitHint: "⌘⇧E" })).toContain(">Exit edit mode · ⌘⇧E</button>");
    expect(menu({ exitHint: "" })).toContain(">Exit edit mode</button>");
  });

  it("lists Unpublish between Discard draft… and Delete only when onUnpublish is passed, and `only` still filters it", () => {
    expect(menu()).not.toContain("Unpublish");
    const out = menu({ onUnpublish: noop });
    // It asks a question now, so it ends in the three dots the other two questions wear.
    expect(buttons(out).map((b) => b.name).slice(-3)).toEqual(["Discard draft…", "Unpublish…", "Delete case study…"]);
    expect(out.match(/<hr/g)).toHaveLength(2);
    expect(byName(out, "Unpublish…")!.attrs).not.toContain("aria-disabled");
    expect(menu({ onUnpublish: noop, only: ["exit", "discard"] })).not.toContain("Unpublish");
    expect(buttons(menu({ onUnpublish: noop, only: ["exit", "unpublish"] })).map((b) => b.name)).toEqual(["Exit edit mode · Esc", "Unpublish…"]);
    expect(menu({ only: ["exit", "unpublish"] })).not.toContain("Unpublish");
  });

  it("asks about the draft in words that never say it cannot be undone", () => {
    const out = menu({ title: "Atlas", startConfirming: "discard" });
    expect(out).toContain("Discard the draft of &quot;Atlas&quot;? Your unpublished changes will be lost.");
    expect(out).not.toContain("cannot be undone");
    expect(buttons(out).map((b) => b.name)).toEqual(["Keep it", "Discard draft"]);
  });

  it("disables Discard draft… with canDiscard false and any item in disabledItems, with aria-disabled and never the attribute", () => {
    const out = menu({ canDiscard: false, disabledItems: ["preview", "history"] });
    for (const name of ["Discard draft…", "Preview", "History"]) expect(byName(out, name)!.attrs).toContain('aria-disabled="true"');
    expect(byName(out, "Duplicate case study")!.attrs).not.toContain("aria-disabled");
    expect(menu({ onDiscard: noop })).not.toContain("aria-disabled");
    expect(out).not.toMatch(/<button[^>]* disabled/);
  });

  it("reads Discard draft… disabled until onDiscard is passed, and canDiscard false still disables it with onDiscard passed", () => {
    expect(byName(menu(), "Discard draft…")!.attrs).toContain('aria-disabled="true"');
    expect(byName(menu({ onDiscard: noop }), "Discard draft…")!.attrs).not.toContain("aria-disabled");
    expect(byName(menu({ onDiscard: noop, canDiscard: false }), "Discard draft…")!.attrs).toContain('aria-disabled="true"');
    expect(byName(menu({ canDiscard: true }), "Discard draft…")!.attrs).not.toContain("aria-disabled");
  });

  it("asks in words, with Keep it first and the delete on the second button only", () => {
    const out = menu({ title: "Atlas", startConfirming: true });
    expect(out).toContain("Delete &quot;Atlas&quot;? It leaves the site and the editor for good. Published versions stay in GitHub&#x27;s public history.");
    expect(buttons(out).map((b) => b.name)).toEqual(["Keep it", "Delete case study"]);
    expect(out).toMatch(/role="alertdialog"/);
  });

  // Bernardo, Dec 24, 2026: the repo is public and git keeps what was published, so the questions say what stays.
  it("tells the truth about GitHub in the delete question: history stays, unless the study is known never to have been there", () => {
    const cautious = `Delete "Atlas"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.`;
    const never = `Delete "Atlas"? It was never on GitHub, so no copy is left. This cannot be undone.`;
    expect(askWords("delete", "Atlas")).toEqual([cautious, "Delete case study"]);
    expect(askWords("delete", "Atlas", { never: false })).toEqual([cautious, "Delete case study"]);
    // Locked alone says nothing about where it has been.
    expect(askWords("delete", "Atlas", { locked: true })).toEqual([cautious, "Delete case study"]);
    expect(askWords("delete", "Atlas", { never: true })).toEqual([never, "Delete case study"]);
    expect(menu({ title: "Atlas", startConfirming: true, never: true })).toContain("It was never on GitHub, so no copy is left. This cannot be undone.");
    expect(menu({ title: "Atlas", startConfirming: true, never: true })).not.toContain("public history");
  });

  it("asks before unpublishing, and says its text and images stay in the public repo unless the study is locked", () => {
    const open = `Unpublish "Atlas"? Its page goes offline and you keep it here. Its text and images stay in the public GitHub repo.`;
    const locked = `Unpublish "Atlas"? Its page goes offline and you keep it here.`;
    expect(askWords("unpublish", "Atlas")).toEqual([open, "Unpublish"]);
    expect(askWords("unpublish", "Atlas", { never: true })).toEqual([open, "Unpublish"]);
    expect(askWords("unpublish", "Atlas", { locked: true })).toEqual([locked, "Unpublish"]);
    const out = menu({ title: "Atlas", onUnpublish: noop, startConfirming: "unpublish" });
    expect(out).toMatch(/role="alertdialog"/);
    expect(out).toContain("Unpublish &quot;Atlas&quot;? Its page goes offline and you keep it here. Its text and images stay in the public GitHub repo.");
    expect(buttons(out).map((b) => b.name)).toEqual(["Keep it", "Unpublish"]);
    expect(menu({ title: "Atlas", onUnpublish: noop, startConfirming: "unpublish", locked: true })).not.toContain("GitHub");
  });

  it("uses no em dash and no curly quote in any question", () => {
    for (const ask of ["delete", "unpublish", "discard"] as const) {
      for (const facts of [{}, { locked: true }, { never: true }]) expect(askWords(ask, "Atlas", facts)[0]).not.toMatch(/[—“”‘’]/);
    }
  });

  it("names the question by an id that resolves to the question itself", () => {
    const out = menu({ startConfirming: true });
    const id = out.match(/aria-labelledby="([^"]+)"/)![1];
    expect(out.match(new RegExp(`id="${id}"`, "g"))).toHaveLength(1);
    expect(out).toContain(`<p id="${id}">Delete`);
  });

  it("makes the items no Tab stops", () => {
    expect(menu().match(/tabindex="-1"/g)).toHaveLength(8);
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

  function mount(extra: Partial<Parameters<typeof PageMenu>[0]> = {}) {
    const [onAction, onDelete, onDiscard, onClose] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      const opener = createElement("button", { type: "button", onClick: () => setOpen(true) }, "Page");
      const menu = createElement(PageMenu, { title: "Atlas", onAction, onDelete, onDiscard, onClose: close, ...extra });
      // The bar's controls either side of Page, so a Tab out of the menu has somewhere to go.
      const before = createElement("button", { type: "button" }, "Redo");
      const after = createElement("button", { type: "button" }, "Publish");
      return createElement("div", null, before, opener, after, open && menu);
    }
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    roots.push({ unmount: () => root.unmount(), box });
    act(() => root.render(createElement(Host)));
    const find = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === name)!;
    const page = find("Page");
    page.focus();
    act(() => page.click());
    const press = (key: string, shiftKey = false, type = "keydown") => {
      let free = true;
      act(() => {
        free = document.activeElement!.dispatchEvent(new KeyboardEvent(type, { key, shiftKey, bubbles: true, cancelable: true }));
      });
      return free;
    };
    return { box, page, press, find, onAction, onDelete, onDiscard, onClose };
  }

  it("opens with focus on the first item, and the arrows, Home and End move it, wrapping", () => {
    const { box, press } = mount();
    const items = [...box.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(box.querySelector('[role="menu"]')!.getAttribute("aria-label")).toBe("Page menu");
    expect(items[0].textContent).toBe("Preview");
    expect(document.activeElement).toBe(items[0]);
    press("ArrowUp");
    expect(document.activeElement).toBe(items[7]);
    press("ArrowDown");
    expect(document.activeElement).toBe(items[0]);
    press("End");
    expect(document.activeElement).toBe(items[7]);
    press("Home");
    expect(document.activeElement).toBe(items[0]);
  });

  it("fires an item once on Enter as it goes down and on Space as it comes up, spends Enter and Space's keyup, and leaves the rest alone", () => {
    const { box, press, find, onAction } = mount();
    const first = document.activeElement;
    expect(press("a")).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(press("Enter")).toBe(false);
    expect(onAction.mock.calls).toEqual([["preview"]]);
    // Held, Enter repeats; the repeats fire nothing.
    act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true })));
    expect(onAction).toHaveBeenCalledTimes(1);
    press("ArrowDown");
    // Space goes down natively, so the item draws its held look (criterion 2), and fires nothing yet.
    expect(press(" ")).toBe(true);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(press(" ", false, "keyup")).toBe(false);
    expect(onAction.mock.calls[1]).toEqual(["duplicate"]);
    // In the question too: only Tab is held there.
    act(() => find("Delete case study…").click());
    const keep = find("Keep it");
    for (const key of ["a", "Enter", " "]) {
      expect(press(key)).toBe(true);
      expect(document.activeElement).toBe(keep);
    }
    expect(box.querySelector('[role="alertdialog"]')).not.toBeNull();
  });

  it("has the whole site's lock only where it is asked for, under the password: it asks before locking, and unlocks at a press", () => {
    const onSiteLock = vi.fn();
    const home = { title: "Home", only: ["password", "site", "exit", "discard"] as Parameters<typeof PageMenu>[0]["only"], onPassword: noop };
    expect(mount(home).box.querySelectorAll('[role="menuitem"]')).toHaveLength(3);
    const { box, find } = mount({ ...home, onSiteLock });
    expect([...box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Set password for hidden pages…", "Lock whole site…", "Exit edit mode · Esc", "Discard draft…"]);
    act(() => find("Lock whole site…").click());
    expect(onSiteLock).not.toHaveBeenCalled();
    const asked = box.querySelector('[role="alertdialog"]')!;
    expect(asked.querySelector("p")!.textContent).toBe('Lock the whole site? Right away, every page shows "Under construction" to visitors. Pages you locked with the password still open with it. You still see everything while you\'re signed in.');
    expect([...asked.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Keep it open", "Lock site"]);
    // The safe answer has focus, and brings the menu back with focus on the line that asked.
    expect(document.activeElement).toBe(find("Keep it open"));
    act(() => find("Keep it open").click());
    expect(onSiteLock).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(find("Lock whole site…"));
    act(() => find("Lock whole site…").click());
    act(() => find("Lock site").click());
    expect(onSiteLock.mock.calls).toEqual([[true]]);

    const locked = mount({ ...home, onSiteLock, siteLocked: true });
    expect(locked.find("Lock whole site…")).toBeUndefined();
    act(() => locked.find("Unlock site").click());
    expect(locked.box.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onSiteLock.mock.calls).toEqual([[true], [false]]);
  });

  it("hides this page only on photography, in his word for it: it asks first, says what else the password opens, and shows the page again at a press", () => {
    const onPhotosLock = vi.fn();
    const photography = { title: "Photography", only: ["photos", "exit", "discard"] as Parameters<typeof PageMenu>[0]["only"] };
    expect(mount(photography).box.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    const { box, find } = mount({ ...photography, onPhotosLock });
    expect([...box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Hide this page…", "Exit edit mode · Esc", "Discard draft…"]);
    act(() => find("Hide this page…").click());
    expect(onPhotosLock).not.toHaveBeenCalled();
    const asked = box.querySelector('[role="alertdialog"]')!;
    expect(asked.querySelector("p")!.textContent).toBe("Hide the photography page? Right away, visitors need the password to see it or any photo on it. The same password opens your locked case studies.");
    expect([...asked.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Keep it showing", "Hide page"]);
    act(() => find("Keep it showing").click());
    expect(document.activeElement).toBe(find("Hide this page…"));
    act(() => find("Hide this page…").click());
    act(() => find("Hide page").click());
    expect(onPhotosLock.mock.calls).toEqual([[true]]);
    const locked = mount({ ...photography, onPhotosLock, photosLocked: true });
    act(() => locked.find("Show this page").click());
    expect(locked.box.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onPhotosLock.mock.calls).toEqual([[true], [false]]);
  });

  it("has Copy link only on a page that says it is hidden, in the group the locks are in, and fires it as an action", () => {
    const onAction = vi.fn();
    expect(mount({ onAction }).find("Copy link")).toBeUndefined();
    const study = mount({ onAction, copyLink: true });
    expect([...study.box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent).slice(3, 6)).toEqual(["Settings (slug, hidden, order)", "Copy link", "All case studies"]);
    act(() => study.find("Copy link").click());
    expect(onAction.mock.calls).toEqual([["copy"]]);
    const photography = mount({ title: "Photography", only: ["photos", "copy", "exit", "discard"], onPhotosLock: noop, photosLocked: true, copyLink: true });
    expect([...photography.box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Show this page", "Copy link", "Exit edit mode · Esc", "Discard draft…"]);
  });

  it("points home from a page that cannot unlock: one line while the site is locked, with a lock and an arrow, going where All case studies goes", () => {
    const words = "Site locked. Unlock from home";
    const onAction = vi.fn();
    // Open site: no line. Home, which has the switch itself: no line either.
    expect(mount({ onAction }).find(words)).toBeUndefined();
    expect(mount({ onAction, onSiteLock: noop, onPassword: noop, siteLocked: true }).find(words)).toBeUndefined();
    const { box, find } = mount({ onAction, siteLocked: true });
    const line = find(words);
    expect([...box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Preview", "Duplicate case study", "History", "Settings (slug, hidden, order)", words, "All case studies", "Exit edit mode · Esc", "Discard draft…", "Delete case study…"]);
    expect(line.classList.contains("editor-site-home")).toBe(true);
    expect(line.querySelectorAll("svg")).toHaveLength(2);
    expect(line.firstElementChild?.tagName.toLowerCase()).toBe("svg");
    expect(line.lastElementChild?.tagName.toLowerCase()).toBe("svg");
    act(() => line.click());
    expect(onAction.mock.calls).toEqual([["all"]]);
    const flat = read("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(flat).toMatch(/\.editor-menu \.editor-site-home svg:last-child\s*{\s*margin-left:\s*auto;/);
  });

  it("keeps Page's lock upright while its menu is open: only the caret turns over", () => {
    const flat = read("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const turn = flat.indexOf('.editor-surface .editor-btn[aria-expanded="true"] svg {');
    const keep = flat.match(/\.editor-surface \.editor-btn\[aria-expanded="true"\] \.editor-site-lock svg\s*{([^}]*)}/);
    expect(turn).toBeGreaterThan(-1);
    expect(keep?.[1]).toMatch(/transform:\s*none/);
    // Later in the sheet and more specific, so it wins over the caret's turn.
    expect(flat.indexOf(keep![0])).toBeGreaterThan(turn);
  });

  it("shows only the items a page has, with no divider for an empty group, and focus on the first of them", () => {
    const { box, find } = mount({ title: "Home", only: ["exit", "discard"] });
    expect([...box.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Exit edit mode · Esc", "Discard draft…"]);
    expect(box.querySelectorAll("hr")).toHaveLength(1);
    expect(document.activeElement).toBe(find("Exit edit mode · Esc"));
    act(() => find("Discard draft…").click());
    expect(box.querySelector('[role="alertdialog"]')!.textContent).toContain('Discard the draft of "Home"? Your unpublished changes will be lost.');
  });

  it("asks before unpublishing, in place like Delete: Keep it holds focus and goes back, and only the second button unpublishes", () => {
    const onUnpublish = vi.fn();
    const { box, press, find, onAction, onDelete, onDiscard, onClose } = mount({ onUnpublish });
    act(() => find("Unpublish…").click());
    expect(onUnpublish).not.toHaveBeenCalled();
    const question = box.querySelector('[role="alertdialog"]')!;
    expect(question.textContent).toContain('Unpublish "Atlas"? Its page goes offline and you keep it here. Its text and images stay in the public GitHub repo.');
    expect(document.activeElement).toBe(find("Keep it"));
    const yes = [...box.querySelectorAll("button")].find((b) => b.textContent === "Unpublish")!;
    for (const [key, shift, at] of [["Tab", false, yes], ["Tab", false, find("Keep it")], ["Tab", true, yes]] as const) {
      expect(press(key, shift)).toBe(false);
      expect(document.activeElement).toBe(at);
    }
    // Keep it, and Esc, go back to the menu with focus on the item that asked, and nothing is unpublished.
    act(() => find("Keep it").click());
    expect(box.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(find("Unpublish…"));
    act(() => find("Unpublish…").click());
    press("Escape");
    expect(document.activeElement).toBe(find("Unpublish…"));
    expect(onUnpublish).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    act(() => find("Unpublish…").click());
    act(() => [...box.querySelectorAll("button")].find((b) => b.textContent === "Unpublish")!.click());
    expect(onUnpublish).toHaveBeenCalledTimes(1);
    for (const other of [onAction, onDelete, onDiscard]) expect(other).not.toHaveBeenCalled();
  });

  it("says a locked study's unpublish and a never-public study's delete in their own words", () => {
    const locked = mount({ onUnpublish: vi.fn(), locked: true });
    act(() => locked.find("Unpublish…").click());
    expect(locked.box.querySelector('[role="alertdialog"]')!.textContent).toContain('Unpublish "Atlas"? Its page goes offline and you keep it here.Keep it');
    const never = mount({ never: true });
    act(() => never.find("Delete case study…").click());
    expect(never.box.querySelector('[role="alertdialog"]')!.textContent).toContain('Delete "Atlas"? It was never on GitHub, so no copy is left. This cannot be undone.');
  });

  it("fires an item's callback when it is pressed", () => {
    const { find, onAction } = mount();
    act(() => find("History").click());
    expect(onAction).toHaveBeenCalledWith("history");
  });

  it("closes on Tab and on Shift+Tab, and focus moves on from Page: to the control after it, or the one before", () => {
    for (const [shift, lands] of [[false, "Publish"], [true, "Redo"]] as const) {
      const { box, press, find, onClose } = mount();
      expect(press("Tab", shift)).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(box.querySelector('[role="menu"]')).toBeNull();
      expect(document.activeElement).toBe(find(lands));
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
    expect(box.querySelector('[role="alertdialog"]')!.textContent).toContain(`Delete "Atlas"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.`);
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

  it("fires Preview as its own item", () => {
    const { find, onAction } = mount();
    act(() => find("Preview").click());
    expect(onAction).toHaveBeenCalledWith("preview");
  });

  it("asks before discarding: Keep it holds focus, Tab cycles the two buttons, and only the second discards", () => {
    const { box, press, find, onDiscard, onDelete, onClose } = mount();
    act(() => find("Discard draft…").click());
    const [keep, discard] = [find("Keep it"), find("Discard draft")];
    expect(box.querySelector('[role="alertdialog"]')!.textContent).toContain('Discard the draft of "Atlas"? Your unpublished changes will be lost.');
    expect(document.activeElement).toBe(keep);
    for (const [shift, at] of [[false, discard], [false, keep], [true, discard], [true, keep]] as const) {
      expect(press("Tab", shift)).toBe(false);
      expect(document.activeElement).toBe(at);
    }
    expect(onDiscard).not.toHaveBeenCalled();
    act(() => discard.click());
    expect([onDiscard.mock.calls.length, onDelete.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 0, 0]);
  });

  it("goes back from the discard question with focus on Discard draft…, from Keep it and from Esc, without closing", () => {
    const { box, press, find, onClose, onDiscard } = mount();
    act(() => find("Discard draft…").click());
    act(() => find("Keep it").click());
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    expect(document.activeElement).toBe(find("Discard draft…"));
    act(() => find("Discard draft…").click());
    press("Escape");
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    expect(document.activeElement).toBe(find("Discard draft…"));
    expect(onClose).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();
  });

  it("opens no question from Discard draft… with canDiscard false, and fires nothing from a disabled item", () => {
    const { box, press, find, onAction, onDiscard } = mount({ canDiscard: false, disabledItems: ["history", "preview"] });
    const items = [...box.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    // A disabled item is still reached by the arrow keys, and a press on it, by key or pointer, does nothing.
    expect(document.activeElement).toBe(items[0]);
    expect(items[0].getAttribute("aria-disabled")).toBe("true");
    press("ArrowDown");
    press("ArrowDown");
    expect(document.activeElement).toBe(items[2]);
    for (const item of [items[0], items[2], find("Discard draft…")]) {
      expect(item.getAttribute("aria-disabled")).toBe("true");
      act(() => item.click());
    }
    expect(box.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onAction).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();
    act(() => find("Duplicate case study").click());
    expect(onAction).toHaveBeenCalledWith("duplicate");
  });
});

// Script may put focus anywhere, on load or on a press. Only keyboard use draws where it is.
describe("focus looks", () => {
  const unmounts: (() => void)[] = [];
  afterEach(() => unmounts.splice(0).forEach((unmount) => unmount()));
  const idle = (doc: Document = document) => doc.documentElement.hasAttribute("data-keys-idle");
  const mount = (element: ReactElement) => {
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    act(() => root.render(element));
    const unmount = () => (act(() => root.unmount()), box.remove());
    unmounts.push(unmount);
    return unmount;
  };
  const Listens = ({ canvas }: { canvas?: Document }) => (useKeyboardLook(canvas), null);
  const press = (doc: Document = document) => doc.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  const key = (name: string, more: KeyboardEventInit = {}, doc: Document = document) => doc.body.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, ...more }));

  it("are off on a fresh page and after a press, through Shift, Cmd and shortcuts, and on from a key that navigates", () => {
    mount(createElement(Listens));
    expect(idle()).toBe(true);
    for (const name of ["Tab", "ArrowRight", "Home", "Enter", " ", "Escape"]) {
      for (const [other, more] of [["Shift"], ["Meta"], ["5", { metaKey: true, shiftKey: true }], ["s", { metaKey: true }], ["a"]] as [string, KeyboardEventInit?][]) key(other, more);
      expect(idle()).toBe(true);
      key(name);
      expect(idle()).toBe(false);
      press();
      expect(idle()).toBe(true);
    }
  });

  it("follow the canvas too: a Tab in it shows focus on both sides, a press in it hides it on both", () => {
    const canvas = document.implementation.createHTMLDocument();
    const unmount = mount(createElement(Listens, { canvas }));
    expect([idle(), idle(canvas)]).toEqual([true, true]);
    key("Tab", {}, canvas);
    expect([idle(), idle(canvas)]).toEqual([false, false]);
    press(canvas);
    expect([idle(), idle(canvas)]).toEqual([true, true]);
    unmount();
    expect([idle(), idle(canvas)]).toEqual([false, false]);
  });

  it("reach a canvas that comes up late as they stand, so focus moved into it by keyboard shows", () => {
    mount(createElement(Listens));
    key("Tab");
    const canvas = document.implementation.createHTMLDocument();
    mount(createElement(Listens, { canvas }));
    expect([idle(), idle(canvas)]).toEqual([false, false]);
    press();
    expect([idle(), idle(canvas)]).toEqual([true, true]);
  });

  it("keep the mark while any part of the page still listens, and a later part doesn't hide a look in use", () => {
    const first = mount(createElement(Listens));
    key("Tab");
    const second = mount(createElement(Listens));
    expect(idle()).toBe(false);
    press();
    second();
    expect(idle()).toBe(true);
    first();
    expect(idle()).toBe(false);
  });

  it("wait on every page that edits: the bar, the index list and the sign-in page all listen", () => {
    for (const file of ["PointerMenu", "IndexEditList", "SignInDialog"]) expect(read(`components/editor/${file}.tsx`)).toMatch(/^ {2}useKeyboardLook\((canvas)?\);$/m);
  });

  it("all sit behind the gate in the stylesheet, and the page's one ring is off while the keyboard is idle", () => {
    const rules = [...gated.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*){([^{}]*)}/g)].map((m) => ({ selectors: m[1].split(/,\n/).map((s) => s.trim()), body: m[2].trim() }));
    const looks = rules.filter(({ body }) => body !== "outline: none;").flatMap(({ selectors }) => selectors).filter((s) => s.includes(":focus-visible") );
    expect(looks.length).toBeGreaterThanOrEqual(18);
    for (const selector of looks) expect(selector).toContain(GATE.trim());
    // What focus inside reveals waits too, but for a typed field's own text (.metric-edit).
    const inside = rules.flatMap(({ selectors }) => selectors).filter((s) => s.includes(":focus-within") && !s.startsWith(".metric-edit"));
    expect(inside.length).toBeGreaterThanOrEqual(2);
    for (const selector of inside) expect(selector).toContain(`${GATE.trim()} :focus-within`);
    expect(css).toMatch(/:where\(:root\[data-keys-idle\] :is\(a, button, input, select, textarea, summary, \[tabindex\]\):focus-visible\)\s*{\s*outline: none;/);
  });
});

// A layer gives focus back to its opener only when focus was inside it or nowhere as it closed.
describe("return of focus", () => {
  function mountLayer() {
    function Host() {
      const [open, setOpen] = useState(false);
      // The wrapper stands in for the bar: Esc on any control in it closes the layer, through the kit's own onEscape.
      const wrapper = createElement(
        "div",
        { onKeyDown: (event: React.KeyboardEvent) => open && onEscape(() => setOpen(false))(event) },
        createElement("button", { id: "opener", type: "button", onClick: () => setOpen(true) }, "Opener"),
        createElement("button", { id: "other", type: "button" }, "Other"),
        // The parent shuts the layer: a click does not move focus, so focus is wherever the test left it.
        createElement("button", { id: "shut", type: "button", onClick: () => setOpen(false) }, "Shut"),
        open && createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: () => setOpen(false) }),
      );
      // A text field on the page, outside the kit.
      return createElement("div", null, wrapper, createElement("input", { id: "field", type: "text" }));
    }
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    act(() => root.render(createElement(Host)));
    const get = (id: string) => box.querySelector<HTMLElement>(`#${id}`)!;
    get("opener").focus();
    act(() => get("opener").click());
    const shut = () => act(() => get("shut").click());
    const press = (key: string) => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
    const find = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === name)!;
    return { get, shut, press, find, box, done: () => (act(() => root.unmount()), box.remove()) };
  }

  it("returns focus to the opener when focus was inside the layer as it closed", () => {
    const { get, shut, box, done } = mountLayer();
    expect(box.querySelector('[role="menu"]')!.contains(document.activeElement)).toBe(true);
    shut();
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(get("opener"));
    done();
  });

  it("returns focus to the opener when focus was nowhere as it closed", () => {
    const { get, shut, done } = mountLayer();
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    shut();
    expect(document.activeElement).toBe(get("opener"));
    done();
  });

  it("leaves focus where it is when it already sits on another control as the layer closes", () => {
    const { get, shut, done } = mountLayer();
    get("other").focus();
    shut();
    expect(document.activeElement).toBe(get("other"));
    done();
  });

  it("returns focus to the opener on an Esc close, with focus on another control", () => {
    const { get, press, box, done } = mountLayer();
    get("other").focus();
    press("Escape");
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(get("opener"));
    done();
  });

  it("does not let Esc typed in a page text field make a later pointer close pull focus to the opener", async () => {
    const { get, shut, press, done } = mountLayer();
    get("field").focus();
    press("Escape");
    await new Promise((resolve) => setTimeout(resolve, 10));
    get("other").focus();
    shut();
    expect(document.activeElement).toBe(get("other"));
    done();
  });

  it("does not let an Esc that closed no layer make a later pointer close pull focus to the opener", async () => {
    const { get, shut, press, find, done } = mountLayer();
    // Esc in the question goes back to the menu and closes nothing.
    act(() => find("Delete case study…").click());
    press("Escape");
    expect(document.activeElement).toBe(find("Delete case study…"));
    // A later task: the mark is gone by then.
    await new Promise((resolve) => setTimeout(resolve, 10));
    get("other").focus();
    shut();
    expect(document.activeElement).toBe(get("other"));
    done();
  });
});

// No act() and no harness flush: a real root, a real key event, and the tasks left to settle, as in a browser. React flushes
// a discrete event's update and the layer's cleanup in a microtask after the handler, so the Esc mark has to outlive that.
describe("return of focus on Esc, with no act()", () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const flag = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };

  async function run(tree: (close: () => void, open: boolean) => ReturnType<typeof createElement>, from: string) {
    flag.IS_REACT_ACT_ENVIRONMENT = false;
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    function Host() {
      const [open, setOpen] = useState(false);
      return createElement("div", null, createElement("button", { id: "opener", type: "button", onClick: () => setOpen(true) }, "Opener"), tree(() => setOpen(false), open));
    }
    const box = document.body.appendChild(document.createElement("div"));
    const root = createRoot(box);
    // The finally puts the harness back even when the menu never opens, so one failure here cannot spread to later tests.
    try {
      root.render(createElement(Host));
      await settle();
      const opener = box.querySelector<HTMLElement>("#opener")!;
      opener.focus();
      opener.click();
      await settle();
      expect(box.querySelector('[role="menu"]')).not.toBeNull();
      box.querySelector<HTMLElement>(from)!.focus();
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      await settle();
      return { menu: box.querySelector('[role="menu"]'), focus: document.activeElement, opener };
    } finally {
      root.unmount();
      box.remove();
      vi.unstubAllGlobals();
      flag.IS_REACT_ACT_ENVIRONMENT = true;
    }
  }

  it("returns focus to Page on Esc pressed on a page tool with the menu open", async () => {
    const { menu, focus, opener } = await run(
      (close, open) =>
        createElement(StatusChip, { status: "saved", toolsOpen: true, pageOpen: open, onAction: (a: string) => a === "page" && close() },
          open && createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: close })),
      '.editor-bar [aria-label="Undo"]',
    );
    expect(menu).toBeNull();
    // Above the chip the menu names Page as its opener, whatever held focus as it opened (Safari leaves a pressed button
    // unfocused), so focus goes to Page and not to the stand-in that opened it here.
    expect(focus).not.toBe(opener);
    expect((focus as Element).getAttribute("aria-haspopup")).toBe("menu");
  });

  it("returns focus to the opener on Esc through a parent's root handler, from a canvas control", async () => {
    const { menu, focus, opener } = await run(
      (close, open) =>
        createElement("div", { onKeyDown: (event: React.KeyboardEvent) => open && onEscape(close)(event) },
          createElement("button", { id: "canvas", type: "button" }, "Canvas"),
          open && createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: close })),
      "#canvas",
    );
    expect(menu).toBeNull();
    expect(focus).toBe(opener);
  });
});

// The real chip with the real menu as its child, as a parent would hold them: Esc goes to the open menu first.
describe("page menu in the status chip, in a DOM", () => {
  it("sends Esc to the menu and not the chip, then to the chip's tools when nothing is open", () => {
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
      const onAction = (action: string) => {
        if (action === "page") setOpen((was) => !was);
        if (action === "tools") onExit();
      };
      const menuChild = open && createElement(PageMenu, { title: "Atlas", onAction: noop, onDelete: noop, onClose: close });
      return createElement(StatusChip, { status: "saved", toolsOpen: true, pageOpen: open, onAction }, menuChild);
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

    // With focus back on a page tool, Esc still closes the open menu through the chip and never closes the tools.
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

describe("block picker and the pointer menu, in a DOM", () => {
  it("sends Esc to the picker first from a menu control, with focus back on the plus, and folds the menu only when nothing is open", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const [onFold, onClose] = [vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      // The parent owns the picker, so the menu's Esc and outside press reach it as one call: the open layer closes first.
      const picker = open && createElement(BlockPicker, { types: TYPES, onPick: noop, onClose: close });
      return createElement("div", null,
        createElement(PointerMenu, { mode: "block", anchor: BOX, onAction: noop, onOutside: () => (open ? close() : onFold()) }),
        createElement(AddBlockLine, { onAdd: () => setOpen((was) => !was), open }, picker));
    }
    const { box, press, button, unmount } = mountTree(() => createElement(Host));
    button("Add block").focus();
    act(() => button("Add block").click());
    expect(box.querySelector('[role="dialog"]')).not.toBeNull();
    button("Duplicate").focus();
    press("Escape");
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(onFold).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Add block"));
    button("Duplicate").focus();
    press("Escape");
    expect(onFold).toHaveBeenCalledTimes(1);
    unmount();
    vi.unstubAllGlobals();
  });
});

describe("settings popover in the pointer menu, in a DOM", () => {
  it("sends Esc to the popover first wherever focus sits, with focus back on Settings, and folds the menu only when nothing is open", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const [onFold, onClose] = [vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      const onAction = (action: string) => action === "settings" && setOpen((was) => !was);
      const popover = open && withKids(SettingsPopover, { title: "Video block · Settings", onClose: close }, createElement("input", { type: "text", "aria-label": "Link" }));
      return createElement(PointerMenu, { mode: "block", anchor: BOX, settingsOpen: open, onAction, onOutside: onFold }, popover);
    }
    const { box, press, button, unmount } = mountTree(() => createElement(Host));
    const open = () => {
      button("Settings").focus();
      act(() => button("Settings").click());
    };

    open();
    expect(box.querySelector('[role="dialog"]')).not.toBeNull();
    press("Escape");
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onFold).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Settings"));

    // Focus on a menu control: Esc still closes the popover through the menu, never folds it, and focus lands on Settings.
    open();
    button("Duplicate").focus();
    press("Escape");
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(onFold).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Settings"));

    press("Escape");
    expect(onFold).toHaveBeenCalledTimes(1);
    unmount();
    vi.unstubAllGlobals();
  });

  it("draws no expanded control while no layer is open", () => {
    expect(elementTools({ mode: "block" })).not.toMatch(/aria-expanded/);
  });
});

// A component that needs children, made the way JSX does: the children as arguments after the props.
const withKids = (component: unknown, props: object, ...kids: unknown[]) => createElement(component as never, props, ...(kids as never[]));
const TYPES = ["Section heading", "Text", "Image", "Video", "Before / after", "Embed", "Divider", "Spacer"];
const frameCss = css.slice(css.indexOf("/* ==== Editor kit: block frame"));

// Mounts a tree in the document and gives back the box, the way to find things, and a key and a pointer to send at the focused
// element. A key is dispatched on the focused element, so what React and the component do with it is what a browser would send.
function mountTree(tree: () => ReturnType<typeof createElement>) {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  act(() => root.render(tree()));
  const press = (key: string, shiftKey = false) => {
    let free = true;
    act(() => {
      free = document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
    });
    return free;
  };
  const button = (name: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
  const unmount = () => {
    act(() => root.unmount());
    box.remove();
  };
  return { box, press, button, unmount };
}

// A controlled text field's value is set through the native setter, so React sees the change as it does from the keyboard.
function typeInto(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("add line", () => {
  const line = (props: Partial<Parameters<typeof AddBlockLine>[0]> = {}) => renderToStaticMarkup(createElement(AddBlockLine, { onAdd: noop, ...props }));

  it("draws a line with an Add block button, and says whether its picker is open", () => {
    expect(line()).toMatch(/^<div class="editor-add"><button type="button" class="editor-add-btn" aria-label="Add block" aria-haspopup="dialog" aria-expanded="false"><svg/);
    expect(line({ open: true })).toMatch(/data-open="true"[\s\S]*aria-expanded="true"/);
  });

  it("draws the line alone, with no button, as a drop target", () => {
    const out = line({ dropTarget: true });
    expect(out).toBe('<div class="editor-add" data-drop="true"></div>');
  });

  it("lies over the gap without taking room, and shows with no fade and no travel", () => {
    expect(frameCss).toMatch(/\.editor-add\s*{[^}]*position: absolute;[^}]*top: 100%;/);
    expect(frameCss).toMatch(/\.editor-add:is\(:hover, :where\(:root:not\(\[data-keys-idle\]\)\) :focus-within, \[data-open\], \[data-drop\]\)::before/);
    // The one transform is the checkbox tick, turned once and never moved.
    // The index rows' block comes after the kit's in the file and slides its rows, checked in index-edit-rows.test.ts.
    // The pointer dot's block comes after that and has its own fade, checked in pointer-dot.test.ts.
    const kit = frameCss.slice(0, frameCss.indexOf("/* ==== Editor kit: index rows in edit mode"));
    const still = kit.replace(/\/\*[\s\S]*?\*\//g, "").replace(/transform: rotate\(45deg\);/, "");
    expect(still).not.toMatch(/transition|animation|translate|(^|[^-])transform:/);
  });
});

describe("block picker in a DOM", () => {
  function mount() {
    const [onPick, onClose] = [vi.fn(), vi.fn()];
    function Host() {
      const [open, setOpen] = useState(false);
      const close = () => {
        onClose();
        setOpen(false);
      };
      // The picker hangs under its add line, as on the canvas, between two other stops.
      const picker = open && createElement(BlockPicker, { types: TYPES, onPick, onClose: close });
      const line = createElement(AddBlockLine, { onAdd: () => (open ? close() : setOpen(true)), open }, picker);
      const before = createElement("button", { type: "button" }, "Block above");
      const after = createElement("button", { type: "button" }, "Block below");
      return createElement("div", null, before, line, after);
    }
    const tree = mountTree(() => createElement(Host));
    const plus = tree.box.querySelector<HTMLButtonElement>(".editor-add-btn")!;
    plus.focus();
    act(() => plus.click());
    const field = () => tree.box.querySelector("input")!;
    const rows = () => [...tree.box.querySelectorAll('[role="option"]')].map((row) => row.textContent);
    const lit = () => [...tree.box.querySelectorAll('[aria-selected="true"]')].map((row) => row.textContent);
    return { ...tree, plus, field, rows, lit, onPick, onClose };
  }

  it("keeps focus in the dialog when its padding is pressed, and Esc from there closes it with focus back on the plus", () => {
    const { box, plus, field, press, onClose, unmount } = mount();
    const dialog = box.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(field());
    // A press on the padding focuses the nearest focusable ancestor, which is the dialog.
    dialog.focus();
    expect(document.activeElement).toBe(dialog);
    press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(plus);
    unmount();
  });

  it("opens as the dialog Add block with focus in the filter field and every type listed", () => {
    const { box, field, rows, lit, unmount } = mount();
    expect(box.querySelector('[role="dialog"]')!.getAttribute("aria-label")).toBe("Add block");
    expect(document.activeElement).toBe(field());
    expect(rows()).toEqual(TYPES);
    expect(lit()).toEqual(["Section heading"]);
    unmount();
  });

  it("keeps the names that contain the typed text, whatever its case", () => {
    const { field, rows, lit, unmount } = mount();
    typeInto(field(), "TE");
    expect(rows()).toEqual(["Text", "Before / after"]);
    expect(lit()).toEqual(["Text"]);
    typeInto(field(), "spa");
    expect(rows()).toEqual(["Spacer"]);
    expect(document.activeElement).toBe(field());
    unmount();
  });

  it("moves the highlight with Up and Down, wrapping, and keeps focus in the field", () => {
    const { field, press, lit, unmount } = mount();
    expect(press("ArrowDown")).toBe(false);
    press("ArrowDown");
    expect(lit()).toEqual(["Image"]);
    for (let step = 0; step < 3; step++) press("ArrowUp");
    expect(lit()).toEqual(["Spacer"]);
    press("ArrowDown");
    expect(lit()).toEqual(["Section heading"]);
    expect(document.activeElement).toBe(field());
    unmount();
  });

  it("picks the highlighted row on Enter, and the first row after typing narrows the list", () => {
    const { field, press, onPick, unmount } = mount();
    press("ArrowDown");
    // The key is spent: the keypress after it would press "+", where focus goes once the picker closes.
    expect(press("Enter")).toBe(false);
    expect(onPick).toHaveBeenLastCalledWith("Text");
    typeInto(field(), "e");
    press("ArrowDown");
    typeInto(field(), "ima");
    press("Enter");
    expect(onPick).toHaveBeenLastCalledWith("Image");
    unmount();
  });

  it("reads No block called with the typed text when nothing matches, and Enter does nothing", () => {
    const { box, field, rows, press, onPick, onClose, unmount } = mount();
    typeInto(field(), "zzz");
    expect(rows()).toEqual([]);
    expect(box.querySelector('[role="status"]')!.textContent).toBe('No block called "zzz"');
    expect(box.querySelector('[role="listbox"]')).toBeNull();
    expect(field().getAttribute("aria-activedescendant")).toBeNull();
    expect(field().getAttribute("aria-expanded")).toBe("false");
    expect(press("Enter")).toBe(true);
    expect(onPick).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    unmount();
  });

  it("closes on Esc with nothing above it hearing the key, gives focus back to Add block and forgets the text", () => {
    const { box, plus, field, press, rows, onClose, unmount } = mount();
    typeInto(field(), "spa");
    const heard = vi.fn();
    document.body.addEventListener("keydown", heard);
    press("Escape");
    document.body.removeEventListener("keydown", heard);
    expect(heard).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(plus);
    act(() => plus.click());
    expect(field().value).toBe("");
    expect(rows()).toEqual(TYPES);
    unmount();
  });

  it("closes on Tab so nothing is left open behind focus, and ties its ids to elements on the page", () => {
    const { box, field, press, onClose, unmount } = mount();
    const input = field();
    for (const attribute of ["aria-controls", "aria-activedescendant"]) expect(box.querySelector(`#${CSS.escape(input.getAttribute(attribute)!)}`)).not.toBeNull();
    expect(press("Tab")).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("moves on from its plus on Tab and Shift+Tab: to the stop after it, or the one before", () => {
    for (const [shift, lands] of [[false, "Block below"], [true, "Block above"]] as const) {
      const { box, press, unmount } = mount();
      press("Tab", shift);
      expect(box.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement!.textContent).toBe(lands);
      unmount();
    }
  });

  it("closes on a press outside it and its plus, and leaves focus where the press put it; a press inside keeps it open", () => {
    const { box, field, onClose, unmount } = mount();
    const down = (target: Element) => act(() => void target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    down(field());
    down(box.querySelector(".editor-add-btn")!);
    expect(onClose).not.toHaveBeenCalled();
    const below = [...box.querySelectorAll("button")].find((b) => b.textContent === "Block below")!;
    down(below);
    below.focus();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(below);
    unmount();
  });
});

describe("settings popover in a DOM", () => {
  function mount(fields: ReturnType<typeof createElement>) {
    const onClose = vi.fn();
    function Host() {
      const [open, setOpen] = useState(false);
      const opener = createElement("button", { type: "button", onClick: () => setOpen(true) }, "Settings");
      const close = () => {
        onClose();
        setOpen(false);
      };
      return createElement("div", null, opener, open && withKids(SettingsPopover, { title: "Video block · Settings", onClose: close }, fields));
    }
    const tree = mountTree(() => createElement(Host));
    const opener = tree.box.querySelector("button")!;
    opener.focus();
    act(() => opener.click());
    return { ...tree, opener, onClose };
  }
  const fields = createElement("div", null, createElement("label", null, "Link", createElement("input", { type: "text" })), createElement("input", { type: "checkbox" }));

  it("is named by its title, holds its children, and puts focus on the first field", () => {
    const { box, unmount } = mount(fields);
    const popover = box.querySelector('[role="dialog"]')!;
    expect(box.querySelector(`#${CSS.escape(popover.getAttribute("aria-labelledby")!)}`)!.textContent).toBe("Video block · Settings");
    expect(document.activeElement).toBe(popover.querySelector("input"));
    expect(popover.querySelectorAll("input")).toHaveLength(2);
    unmount();
  });

  it("closes on Esc alone and gives focus back to the control that opened it", () => {
    const { box, opener, press, onClose, unmount } = mount(fields);
    const heard = vi.fn();
    document.body.addEventListener("keydown", heard);
    press("Escape");
    document.body.removeEventListener("keydown", heard);
    expect(heard).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
    unmount();
  });

  it("keeps focus in the dialog when its title or padding is pressed, and Esc from there closes it with focus back on the opener", () => {
    const { box, opener, press, onClose, unmount } = mount(fields);
    const popover = box.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(popover.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(popover.querySelector("input"));
    popover.focus();
    expect(document.activeElement).toBe(popover);
    press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
    unmount();
  });

  it("holds no state of its own", () => {
    expect(read("components/editor/SettingsPopover.tsx")).not.toMatch(/useState|useReducer/);
  });

  it("gives focus to Page when what opened it is gone, as a page menu item is", () => {
    const onClose = vi.fn();
    function Host() {
      const [layer, setLayer] = useState<"menu" | "popover" | null>("menu");
      const page = createElement("button", { type: "button", "aria-haspopup": "menu" }, "Page");
      const bar = createElement("div", { className: "editor-bar" }, page);
      const item = createElement("button", { type: "button", onClick: () => setLayer("popover") }, "Settings (slug, hidden, order)");
      const popover = withKids(SettingsPopover, { title: "Case study · Settings", onClose: () => (onClose(), setLayer(null)) }, fields);
      return createElement("div", { className: "editor-chip-wrap" }, bar, layer === "menu" && item, layer === "popover" && popover);
    }
    const { box, press, unmount } = mountTree(() => createElement(Host));
    const item = [...box.querySelectorAll("button")].find((b) => b.textContent!.startsWith("Settings"))!;
    item.focus();
    act(() => item.click());
    press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement!.textContent).toBe("Page");
    unmount();
  });

  it("keeps a mousedown inside it from reaching the bar, which holds presses for the canvas", () => {
    const held = vi.fn((event: MouseEvent) => event.preventDefault());
    const { box, unmount } = mount(fields);
    document.body.addEventListener("mousedown", held);
    act(() => void box.querySelector("input")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })));
    document.body.removeEventListener("mousedown", held);
    expect(held).not.toHaveBeenCalled();
    unmount();
  });
});

// The real frame in a DOM. happy-dom lays nothing out, so the boxes are set by the test: the article is 1200px wide (100px a
// column) and the block's edges are the seams `from` and `to`. What a browser adds on top (real layout, pointer capture) is not here.
describe("block frame in a DOM", () => {
  const layout = { from: 0, to: 12, width: 1280 };
  const box = (left: number, right: number) => ({ left, right, width: right - left, top: 0, bottom: 100, height: 100, x: left, y: 0, toJSON: noop });

  function stub(initial: { from: number; to: number }, width: number) {
    Object.assign(layout, initial, { width });
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("block-stand-in")) return box(layout.from * 100, layout.to * 100) as DOMRect;
      return (this.tagName === "ARTICLE" || this.hasAttribute("data-puck-dropzone") ? box(0, 1200) : box(0, 0)) as DOMRect;
    });
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  }

  const mounted: (() => void)[] = [];
  function mount(initial: { from: number; to: number } = { from: 0, to: 12 }, width = 1280, selected = true) {
    stub(initial, width);
    const spies = { onSelect: vi.fn(), onDeselect: vi.fn(), onResize: vi.fn(), onMove: vi.fn(), onDragStart: vi.fn(), onDrag: vi.fn(), onDragEnd: vi.fn() };
    function Host() {
      const [columns, setColumns] = useState<{ start: number; span: number } | undefined>();
      const props = { ...spies, selected, label: "Image", ...columns, onResize: (next: { start: number; span: number }) => {
        spies.onResize(next);
        Object.assign(layout, { from: next.start - 1, to: next.start - 1 + next.span });
        setColumns(next);
      } };
      const kids = [createElement("figure", { key: "block", className: "block-stand-in" }), createElement("p", { key: "line", className: "elsewhere" }, "Add")];
      return createElement("article", null, withKids(BlockFrame, props, ...kids));
    }
    const tree = mountTree(() => createElement(Host));
    mounted.push(tree.unmount);
    const named = (name: string) => [...tree.box.querySelectorAll(`[aria-label="${name}"]`)] as HTMLButtonElement[];
    const statuses = () => [...tree.box.querySelectorAll('[role="status"]')].map((s) => s.textContent);
    const say = () => statuses()[1];
    const pointer = (target: Element, type: string, init: PointerEventInit) =>
      act(() => void target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, ...init })));
    return { ...tree, ...spies, named, say, statuses, pointer };
  }

  // Every frame mounted here is unmounted while the document still stands. A selected frame names itself a frame later, and
  // a frame left mounted would do that after the last test, when the document is gone.
  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it("draws the outline, the handle and four points on a selected block, and all four points are Tab stops", () => {
    const { box: root, named, say } = mount();
    expect(root.querySelector(".editor-frame")).not.toBeNull();
    expect(named("Move block")).toHaveLength(1);
    expect(named("Resize left edge").map((b) => b.tabIndex)).toEqual([0, 0]);
    expect(named("Resize right edge").map((b) => b.tabIndex)).toEqual([0, 0]);
    // Tab reads them in turn after the handle: top left, bottom left, top right, bottom right.
    const order = [...root.querySelectorAll<HTMLElement>(".editor-frame button")].map((b) => b.dataset.corner ?? "handle");
    expect(order).toEqual(["handle", "tl", "bl", "tr", "br"]);
    // The columns line is mounted with the frame and says nothing until a point moves an edge.
    expect(say()).toBe("");
  });

  it("counts its columns in the nearest drop zone, and in its parent when there is none", () => {
    stub({ from: 6, to: 12 }, 1280);
    const onResize = vi.fn();
    const props = { onSelect: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop, onResize, selected: true, label: "Text" };
    const kid = createElement("figure", { className: "block-stand-in" });
    // The wrapper's parent is a div that measures nothing: only the drop zone around it has the article's width.
    const tree = mountTree(() =>
      createElement("article", null, createElement("div", { "data-puck-dropzone": "root:default-zone" }, createElement("div", { "data-start": 7, "data-span": 6 }, withKids(BlockFrame, props, kid)))),
    );
    mounted.push(tree.unmount);
    const left = tree.box.querySelector<HTMLElement>('.editor-point[data-corner="tl"]')!;
    act(() => void left.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true })));
    expect(onResize).toHaveBeenCalledWith({ start: 6, span: 7 });
  });

  describe("with a height", () => {
    const range = { min: 8, max: 240, step: 8, say: (px: number) => `${px} tall` };
    const tall = (width = 1280, height: Height = range) => {
      stub({ from: 0, to: 12 }, width);
      const spies = { onResize: vi.fn(), onResizeHeight: vi.fn() };
      const props = { onSelect: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop, ...spies, selected: true, label: "Spacer", height };
      const tree = mountTree(() => createElement("article", null, withKids(BlockFrame, props, createElement("figure", { className: "block-stand-in" }))));
      mounted.push(tree.unmount);
      const corner = (name: string) => tree.box.querySelector<HTMLElement>(`.editor-point[data-corner="${name}"]`)!;
      const send = (name: string, type: string, clientX: number, clientY: number) =>
        act(() => void corner(name).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, buttons: 1, clientX, clientY })));
      const key = (name: string, pressed: string) => act(() => void corner(name).dispatchEvent(new KeyboardEvent("keydown", { key: pressed, bubbles: true, cancelable: true })));
      return { ...tree, ...spies, corner, send, key };
    };

    // The stand-in is 100px tall and 1200px wide: 100 snaps to 104 on steps of 8.
    it("sets it from a drag once the press has travelled 8px: a bottom point downward, a top point upward", () => {
      const { send, onResizeHeight, onResize } = tall();
      send("br", "pointerdown", 1200, 100);
      send("br", "pointermove", 1200, 107);
      expect(onResizeHeight).not.toHaveBeenCalled();
      send("br", "pointermove", 1200, 120);
      expect(onResizeHeight).toHaveBeenLastCalledWith(120, 1200);
      send("br", "pointermove", 1200, 2000);
      expect(onResizeHeight).toHaveBeenLastCalledWith(240, 1200);
      send("tr", "pointerdown", 1200, 0);
      send("tr", "pointermove", 1200, 60);
      expect(onResizeHeight).toHaveBeenLastCalledWith(40, 1200);
      expect(onResize).not.toHaveBeenCalled();
    });

    it("hands the height the width the same move just set", () => {
      const { send, onResizeHeight, onResize } = tall();
      send("br", "pointerdown", 1200, 100);
      send("br", "pointermove", 900, 132);
      expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 9 });
      expect(onResizeHeight).toHaveBeenLastCalledWith(136, 900);
    });

    it("steps with Up and Down, names what the points do, and under 768 sizes the height alone", () => {
      const wide = tall();
      wide.key("bl", "ArrowDown");
      expect(wide.onResizeHeight).toHaveBeenLastCalledWith(112, 1200);
      wide.key("tl", "ArrowDown");
      expect(wide.onResizeHeight).toHaveBeenLastCalledWith(96, 1200);
      expect(wide.corner("tl").getAttribute("aria-label")).toBe("Resize left edge and height");
      wide.key("tl", "ArrowRight");
      expect(wide.onResize).toHaveBeenCalledTimes(1);
      const phone = tall(390);
      expect(phone.box.querySelector(".editor-handle")).toBeNull();
      expect(phone.corner("br").getAttribute("aria-label")).toBe("Resize height");
      phone.key("br", "ArrowLeft");
      phone.send("br", "pointerdown", 390, 100);
      phone.send("br", "pointermove", 100, 132);
      expect(phone.onResize).not.toHaveBeenCalled();
      expect(phone.onResizeHeight).toHaveBeenCalledTimes(1);
    });

    it("turns the frame's height into what each block stores, on its own steps", () => {
      expect([70, 102, 486].map(spaceOf)).toEqual([32, 48, 240]);
      for (const range of [DIVIDER_HEIGHT, SPACER_HEIGHT, EMBED_HEIGHT, MEDIA_HEIGHT, TEXT_HEIGHT]) {
        expect(snapHeight(range, 0)).toBe(range.min);
        expect(snapHeight(range, 9999)).toBe(range.max);
      }
      expect(spaceOf(snapHeight(DIVIDER_HEIGHT, 111)) % 8).toBe(0);
      expect(aspectOf(600, 1000)).toBe(1.6667);
      expect(shapeOf(600, 1000, 2)).toBe(1.6667);
      // At the step nearest its own height a picture is whole again, and the next step either way is not.
      for (const own of [497, 500, 503.9]) {
        const near = snapHeight(MEDIA_HEIGHT, own);
        expect([near - 8, near, near + 8].map((height) => shapeOf(height, 1000, 1000 / own) === undefined)).toEqual([false, true, false]);
      }
      expect(shapeOf(24, 1280, 1)).toBe(10);
    });

    it("reports 0 for a least height the words already reach", () => {
      // The stand-in is 100px tall whatever its least height.
      const { send, key, onResizeHeight } = tall(1280, { ...range, least: true });
      send("br", "pointerdown", 1200, 100);
      send("br", "pointermove", 1200, 60);
      expect(onResizeHeight).toHaveBeenLastCalledWith(0, 1200);
      send("br", "pointermove", 1200, 140);
      expect(onResizeHeight).toHaveBeenLastCalledWith(144, 1200);
      key("br", "ArrowUp");
      expect(onResizeHeight).toHaveBeenLastCalledWith(0, 1200);
    });
  });

  it("draws the outline and the handle and no points on a block that is not resizable, says no columns, and needs no onResize", () => {
    stub({ from: 0, to: 12 }, 1280);
    const props = { onSelect: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop, selected: true, resizable: false, label: "Image" };
    const tree = mountTree(() => createElement("article", null, withKids(BlockFrame, props, createElement("figure", { className: "block-stand-in" }))));
    mounted.push(tree.unmount);
    expect(tree.box.querySelector(".editor-frame")).not.toBeNull();
    expect([...tree.box.querySelectorAll(".editor-frame button")].map((b) => b.getAttribute("aria-label"))).toEqual(["Move block"]);
    expect(tree.box.querySelectorAll('[role="status"]')).toHaveLength(1);
  });

  it("draws nothing for a block that is not selected, and selects it when the block is pressed but not when the add line is", () => {
    const { box: root, onSelect } = mount({ from: 0, to: 12 }, 1280, false);
    expect(root.querySelector(".editor-frame")).toBeNull();
    act(() => root.querySelector<HTMLElement>(".elsewhere")!.click());
    expect(onSelect).not.toHaveBeenCalled();
    act(() => root.querySelector<HTMLElement>(".block-stand-in")!.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("makes the frame a Tab stop before the points, named for the block, that selects it when pressed", () => {
    const { box: root, named, onSelect, statuses } = mount({ from: 0, to: 12 }, 1280, false);
    const stop = named("Image")[0];
    expect(stop.tagName).toBe("BUTTON");
    expect(stop.tabIndex).toBe(0);
    // No pressed state: a second press does nothing, and the status line says "selected".
    expect(stop.hasAttribute("aria-pressed")).toBe(false);
    // A native button turns Enter and Space into a click, so the click is what the frame hears.
    act(() => stop.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    // An unselected block has no live lines at all.
    expect(statuses()).toEqual([]);
    expect(root.querySelector(".editor-pick")).toBe(stop);
  });

  it("puts the frame ahead of the points in Tab order, says the block is selected, and keeps focus on the frame", async () => {
    const { box: root, named, statuses, onSelect } = mount();
    const order = [...root.querySelectorAll<HTMLElement>("button")].filter((b) => b.tabIndex === 0).map((b) => b.getAttribute("aria-label"));
    expect(order.slice(0, 2)).toEqual(["Image", "Move block"]);
    const stop = named("Image")[0];
    expect(stop.hasAttribute("aria-pressed")).toBe(false);
    // The line mounts empty with the frame and is filled a frame later, so a screen reader hears it arrive.
    expect(statuses()[0]).toBe("");
    await act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    expect(statuses()[0]).toBe("Image selected");
    stop.focus();
    act(() => stop.click());
    expect(document.activeElement).toBe(stop);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("keeps Tab in page order across two blocks with an add line between: frame, the block's controls, handle and points, then the plus", () => {
    stub({ from: 0, to: 12 }, 1280);
    const props = { onSelect: noop, onResize: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop };
    const line = createElement(AddBlockLine, { onAdd: noop });
    const blockOf = (name: string) => createElement("figure", { className: "block-stand-in" }, createElement("button", { type: "button" }, `${name} control`));
    const tree = mountTree(() =>
      createElement("article", null,
        withKids(BlockFrame, { ...props, key: "a", label: "First", selected: true, after: line }, blockOf("First")),
        withKids(BlockFrame, { ...props, key: "b", label: "Second", after: line }, blockOf("Second"))));
    const order = [...tree.box.querySelectorAll<HTMLElement>("button")].filter((b) => b.tabIndex >= 0).map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(order).toEqual(["First", "First control", "Move block", "Resize left edge", "Resize left edge", "Resize right edge", "Resize right edge", "Add block", "Second", "Second control", "Add block"]);
    expect([...tree.box.querySelectorAll("button")].every((b) => b.tabIndex <= 0)).toBe(true);
    tree.unmount();
  });

  it("with the settings popover open, Esc on the frame, a point or the handle closes it alone, leaves the block selected and lands focus on Settings", () => {
    stub({ from: 0, to: 12 }, 1280);
    function Host() {
      const [open, setOpen] = useState(false);
      const [on, setOn] = useState(true);
      const props = { onSelect: noop, onResize: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop };
      const deselect = () => {
        if (!open) return setOn(false);
        setOpen(false);
        return false as const;
      };
      const popover = open && withKids(SettingsPopover, { title: "Image block · Settings", onClose: () => setOpen(false) }, createElement("input", { type: "text", "aria-label": "Link" }));
      return createElement("div", null,
        createElement(PointerMenu, { mode: "block", anchor: BOX, settingsOpen: open, onAction: (a: string) => a === "settings" && setOpen((was) => !was), onOutside: noop }, popover),
        createElement("article", null, withKids(BlockFrame, { ...props, selected: on, label: "Image", onDeselect: deselect }, createElement("figure", { className: "block-stand-in" }))));
    }
    const { box: root, press, button, unmount } = mountTree(() => createElement(Host));
    const settings = () => button("Settings");
    for (const from of ["Image", "Resize left edge", "Move block"]) {
      settings().focus();
      act(() => settings().click());
      expect(root.querySelector('[role="dialog"]')).not.toBeNull();
      button(from).focus();
      press("Escape");
      expect(root.querySelector('[role="dialog"]')).toBeNull();
      expect(root.querySelector(".editor-frame")).not.toBeNull();
      expect(document.activeElement).toBe(settings());
    }
    // With nothing open, the same key deselects and focus goes to the frame.
    button("Move block").focus();
    press("Escape");
    expect(root.querySelector(".editor-frame")).toBeNull();
    expect(document.activeElement).toBe(button("Image"));
    unmount();
  });

  it("deselects on Esc from the frame, a point or the handle, and puts focus back on the frame", () => {
    const { named, press, onDeselect } = mount();
    const stop = named("Image")[0];
    stop.focus();
    expect(press("Escape")).toBe(true);
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(stop);
    named("Resize right edge")[0].focus();
    press("Escape");
    expect(onDeselect).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(stop);
    named("Move block")[0].focus();
    press("Escape");
    expect(onDeselect).toHaveBeenCalledTimes(3);
    expect(document.activeElement).toBe(stop);
  });

  it("leaves Esc alone in the block's own content and when nothing is selected", () => {
    const { box: root, press, onDeselect } = mount();
    const inside = root.querySelector<HTMLElement>(".elsewhere")!;
    inside.tabIndex = 0;
    inside.focus();
    press("Escape");
    expect(onDeselect).not.toHaveBeenCalled();
  });

  it("does nothing on Esc when the block is not selected", () => {
    const { named, press, onDeselect } = mount({ from: 0, to: 12 }, 1280, false);
    named("Image")[0].focus();
    press("Escape");
    expect(onDeselect).not.toHaveBeenCalled();
  });

  it("tucks the top points in below a block at the top of the page, and only the top ones", () => {
    const { named } = mount();
    expect(named("Resize left edge").map((b) => b.dataset.flush)).toEqual(["true", undefined]);
    expect(named("Resize right edge").map((b) => b.dataset.flush)).toEqual(["true", undefined]);
    expect(frameCss).toMatch(/\.editor-point\[data-flush\]\s*{\s*top: 4px;\s*bottom: auto;/);
  });

  it("moves the focused right edge one column with Left and Right, says where it is, and keeps focus on the point", () => {
    const { named, press, say, onResize } = mount({ from: 0, to: 10 });
    const point = named("Resize right edge")[0];
    point.focus();
    expect(press("ArrowLeft")).toBe(false);
    expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 9 });
    expect(say()).toBe("Columns 1 to 9 of 12");
    expect(document.activeElement).toBe(point);
    press("ArrowRight");
    press("ArrowRight");
    expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 11 });
    expect(say()).toBe("Columns 1 to 11 of 12");
  });

  it("moves the left edge, with Left and Right and each way the other edge stays", () => {
    const { named, press, say, onResize } = mount({ from: 2, to: 10 });
    named("Resize left edge")[0].focus();
    press("ArrowLeft");
    expect(onResize).toHaveBeenLastCalledWith({ start: 2, span: 9 });
    press("ArrowRight");
    press("ArrowRight");
    expect(onResize).toHaveBeenLastCalledWith({ start: 4, span: 7 });
    expect(say()).toBe("Columns 4 to 10 of 12");
  });

  it("never goes under 2 columns and never past the grid, and fires nothing when the edge cannot move", () => {
    const { named, press, say, onResize } = mount({ from: 0, to: 3 });
    named("Resize left edge")[0].focus();
    press("ArrowLeft");
    expect(onResize).not.toHaveBeenCalled();
    press("ArrowRight");
    expect(onResize).toHaveBeenCalledTimes(1);
    press("ArrowRight");
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(say()).toBe("Columns 2 to 3 of 12");
    named("Resize right edge")[0].focus();
    press("ArrowLeft");
    expect(onResize).toHaveBeenCalledTimes(1);
    for (let step = 0; step < 12; step++) press("ArrowRight");
    expect(say()).toBe("Columns 2 to 12 of 12");
    expect(onResize).toHaveBeenCalledTimes(10);
  });

  it("leaves every other key alone", () => {
    const { named, press, onResize, onMove } = mount({ from: 0, to: 10 });
    named("Resize right edge")[0].focus();
    for (const key of ["a", "Enter", " ", "ArrowUp"]) expect(press(key)).toBe(true);
    named("Move block")[0].focus();
    for (const key of ["a", "Enter", "ArrowLeft"]) expect(press(key)).toBe(true);
    expect(onResize).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("sends Up and Down on the handle to onMove", () => {
    const { named, press, onMove } = mount();
    named("Move block")[0].focus();
    expect(press("ArrowUp")).toBe(false);
    press("ArrowDown");
    expect(onMove.mock.calls).toEqual([["up"], ["down"]]);
  });

  it("steps the edge to the seam nearest the pointer while a point is dragged, and never past the limits", () => {
    const { named, pointer, onResize } = mount();
    const point = named("Resize right edge")[1];
    pointer(point, "pointerdown", { clientX: 1200, buttons: 1 });
    pointer(point, "pointermove", { clientX: 640, buttons: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 6 });
    pointer(point, "pointermove", { clientX: 10, buttons: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 2 });
    pointer(point, "pointermove", { clientX: 5000, buttons: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ start: 1, span: 12 });
    const calls = onResize.mock.calls.length;
    pointer(point, "pointermove", { clientX: 5000, buttons: 1 });
    pointer(point, "pointermove", { clientX: 900, buttons: 0 });
    expect(onResize).toHaveBeenCalledTimes(calls);
    // A drag that began somewhere else and crosses a point is no press on it (Bernardo, Dec 31, 2026: words selected to
    // the end of a text block made it far taller).
    const left = named("Resize left edge")[1];
    pointer(left, "pointermove", { clientX: 340, buttons: 1 });
    expect(onResize).toHaveBeenCalledTimes(calls);
    // Nor is one on a point already let go.
    pointer(point, "pointerup", { clientX: 5000 });
    pointer(point, "pointermove", { clientX: 640, buttons: 1 });
    expect(onResize).toHaveBeenCalledTimes(calls);
    pointer(left, "pointerdown", { clientX: 0, buttons: 1 });
    pointer(left, "pointermove", { clientX: 340, buttons: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ start: 4, span: 9 });
  });

  it("reports a drag on the handle: start, the vertical distance on each move, and end", () => {
    const { named, pointer, onDragStart, onDrag, onDragEnd } = mount();
    const handle = named("Move block")[0];
    pointer(handle, "pointerdown", { clientY: 100, clientX: 50, buttons: 1 });
    expect(onDragStart).toHaveBeenCalledTimes(1);
    pointer(handle, "pointermove", { clientY: 140, clientX: 90, buttons: 1 });
    pointer(handle, "pointermove", { clientY: 70, clientX: 20, buttons: 1 });
    // Both axes, in pixels from the press: down and right are positive.
    expect(onDrag.mock.calls).toEqual([[40, 40], [-30, -30]]);
    pointer(handle, "pointerup", { clientY: 70 });
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("moves the same edge from a bottom point as from the top point on its side, and keeps focus on it", () => {
    const { named, press, say, onResize } = mount({ from: 2, to: 10 });
    const [, bottomLeft] = named("Resize left edge");
    bottomLeft.focus();
    press("ArrowLeft");
    expect(onResize).toHaveBeenLastCalledWith({ start: 2, span: 9 });
    expect(say()).toBe("Columns 2 to 10 of 12");
    expect(document.activeElement).toBe(bottomLeft);
    const [, bottomRight] = named("Resize right edge");
    bottomRight.focus();
    press("ArrowRight");
    expect(onResize).toHaveBeenLastCalledWith({ start: 2, span: 10 });
    expect(document.activeElement).toBe(bottomRight);
  });

  it("calls onDrag(0) then onDragEnd once each when the handle's pointer is cancelled, and onDragEnd alone on a release", () => {
    const { named, pointer, onDrag, onDragEnd } = mount();
    const handle = named("Move block")[0];
    const order: string[] = [];
    onDrag.mockImplementation((y: number, x: number) => order.push(`drag ${y} ${x}`));
    onDragEnd.mockImplementation(() => order.push("end"));
    pointer(handle, "pointerdown", { clientY: 100, buttons: 1 });
    pointer(handle, "pointermove", { clientY: 160, buttons: 1 });
    order.length = 0;
    onDrag.mockClear();
    onDragEnd.mockClear();
    pointer(handle, "pointercancel", {});
    expect(onDrag.mock.calls).toEqual([[0, 0]]);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(order).toEqual(["drag 0 0", "end"]);
    pointer(handle, "pointerdown", { clientY: 100, buttons: 1 });
    onDrag.mockClear();
    onDragEnd.mockClear();
    pointer(handle, "pointerup", { clientY: 130 });
    expect(onDrag).not.toHaveBeenCalled();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("treats a lost capture while held as a cancel, and the lost capture after a release as nothing", () => {
    const { named, pointer, onDrag, onDragEnd } = mount();
    const handle = named("Move block")[0];
    pointer(handle, "pointerdown", { clientY: 100, buttons: 1 });
    pointer(handle, "lostpointercapture", {});
    expect(onDrag.mock.calls).toEqual([[0, 0]]);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    // The browser drops the capture after the release, and after a cancel: neither runs the end again.
    pointer(handle, "lostpointercapture", {});
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    onDrag.mockClear();
    onDragEnd.mockClear();
    pointer(handle, "pointerdown", { clientY: 100, buttons: 1 });
    pointer(handle, "pointerup", { clientY: 100 });
    pointer(handle, "lostpointercapture", {});
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onDrag).not.toHaveBeenCalled();
  });

  it("marks the wrapper carried from the press on the handle to the release, the cancel or a lost capture", () => {
    const { box: root, named, pointer } = mount();
    const wrapper = root.querySelector<HTMLElement>(".editor-block")!;
    const handle = named("Move block")[0];
    expect(wrapper.hasAttribute("data-carried")).toBe(false);
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
      pointer(handle, "pointerdown", { clientY: 100, buttons: 1 });
      expect(wrapper.hasAttribute("data-carried"), `held before ${end}`).toBe(true);
      pointer(handle, end, {});
      expect(wrapper.hasAttribute("data-carried"), `gone after ${end}`).toBe(false);
    }
    // A press on a point carries nothing.
    pointer(named("Resize right edge")[0], "pointerdown", { clientX: 1200, buttons: 1 });
    expect(wrapper.hasAttribute("data-carried")).toBe(false);
  });

  it("never leaves the wrapper carried when the handle goes while it is held", () => {
    stub({ from: 0, to: 12 }, 1280);
    const spies = { onSelect: noop, onResize: noop, onMove: noop, onDragStart: vi.fn(), onDrag: vi.fn(), onDragEnd: vi.fn() };
    let deselect = noop;
    let reselect = noop;
    function Host() {
      const [on, setOn] = useState(true);
      deselect = () => setOn(false);
      reselect = () => setOn(true);
      return createElement("article", null, withKids(BlockFrame, { ...spies, selected: on, label: "Image" }, createElement("figure", { className: "block-stand-in" })));
    }
    const { box: root, unmount } = mountTree(() => createElement(Host));
    mounted.push(unmount);
    const send = (type: string) => act(() => void root.querySelector(".editor-handle")!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientY: 10, buttons: 1 })));
    send("pointerdown");
    expect(root.querySelector(".editor-block")!.hasAttribute("data-carried")).toBe(true);
    act(() => deselect());
    expect(root.querySelector(".editor-handle")).toBeNull();
    expect(root.querySelector(".editor-block")!.hasAttribute("data-carried")).toBe(false);
    // The drag the parent opened is cancelled as it would be by a pointercancel: back to 0, then the end, once.
    expect(spies.onDrag.mock.calls).toEqual([[0, 0]]);
    expect(spies.onDragEnd).toHaveBeenCalledTimes(1);
    // A release is exactly one end, and the handle going after it adds none.
    act(() => reselect());
    send("pointerdown");
    send("pointerup");
    act(() => deselect());
    expect(spies.onDragEnd).toHaveBeenCalledTimes(2);
    expect(spies.onDrag).toHaveBeenCalledTimes(1);
  });

  it("draws a fixed frame's outline, its Tab stop and its name, and no handle, no points and no columns line", async () => {
    stub({ from: 0, to: 12 }, 1280);
    const tree = mountTree(() =>
      createElement("article", null, withKids(BlockFrame, { fixed: true, selected: true, label: "Case study header", onSelect: noop }, createElement("figure", { className: "block-stand-in" }))));
    mounted.push(tree.unmount);
    expect(tree.box.querySelector(".editor-frame")).not.toBeNull();
    expect(tree.box.querySelectorAll(".editor-frame button")).toHaveLength(0);
    expect(tree.button("Case study header").tabIndex).toBe(0);
    await act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    expect([...tree.box.querySelectorAll('[role="status"]')].map((s) => s.textContent)).toEqual(["Case study header selected"]);
  });

  it("reads the width and the scroll of its own document, not the host page's", () => {
    // The host is 1280 wide and scrolled 500px. The canvas is another document (an iframe's, which happy-dom does not load), at the top.
    stub({ from: 0, to: 12 }, 1280);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 500 });
    const canvas = document.implementation.createHTMLDocument("canvas");
    Object.defineProperty(canvas, "defaultView", { configurable: true, value: Object.create(window, { scrollY: { value: 0 } }) });
    const spies = { onSelect: noop, onResize: noop, onMove: noop, onDragStart: noop, onDrag: noop, onDragEnd: noop };
    const draw = (width: number) => {
      Object.defineProperty(canvas.documentElement, "clientWidth", { configurable: true, value: width });
      const host = canvas.body.appendChild(canvas.createElement("div"));
      const root = createRoot(host);
      act(() => root.render(createElement("article", null, withKids(BlockFrame, { ...spies, selected: true, label: "Image" }, createElement("figure", { className: "block-stand-in" })))));
      const out = { points: host.querySelectorAll(".editor-point").length, handle: host.querySelectorAll(".editor-handle").length, flush: host.querySelector<HTMLElement>('[data-corner="tl"]')?.dataset.flush };
      act(() => root.unmount());
      host.remove();
      return out;
    };
    expect(draw(375)).toEqual({ points: 0, handle: 0, flush: undefined });
    // A 1280 canvas draws both, and its own scroll (0) is what tucks the top points in, not the host's 500.
    expect(draw(1280)).toEqual({ points: 4, handle: 1, flush: "true" });
    Reflect.deleteProperty(window, "scrollY");
  });

  it("draws no points and no handle under 768px, and says nothing", () => {
    const { box: root, say } = mount({ from: 0, to: 12 }, 375);
    expect(root.querySelector(".editor-frame")).not.toBeNull();
    expect(root.querySelectorAll(".editor-frame button")).toHaveLength(0);
    expect(say()).toBe("");
  });

  it("sets the columns on the wrapper as two custom properties only, and nothing when it has none", () => {
    const { box: root, named, press } = mount();
    const wrapper = root.querySelector<HTMLElement>(".editor-block")!;
    expect(wrapper.hasAttribute("data-span")).toBe(false);
    expect(wrapper.getAttribute("style")).toBeNull();
    named("Resize right edge")[0].focus();
    press("ArrowLeft");
    expect(wrapper.getAttribute("data-span")).toBe("true");
    expect(wrapper.getAttribute("style")).toBe("--frame-start: 1; --frame-span: 11;");
  });

  it("sets no height on a block: the stylesheet gives the wrapper a width and a margin and no height", () => {
    const rule = frameCss.match(/\.editor-block\[data-span\]\s*{([^}]*)}/)![1];
    expect(rule).toMatch(/width: calc\(100% \* var\(--frame-span\) \/ 12\);/);
    expect(rule).toMatch(/margin-left: calc\(100% \* \(var\(--frame-start\) - 1\) \/ 12\);/);
    // The one height is the add line's in a divider's room; the block itself gets none.
    const rules = frameCss.match(/\.editor-block[^{]*{[^}]*}/g)!.filter((rule) => !/\.editor-add\s*{/.test(rule));
    expect(rules.join("")).not.toMatch(/height/);
  });

  it("shows grab at rest and grabbing while held on the handle, and keeps its 44 by 44px hit area", () => {
    expect(frameCss).toMatch(/\.editor-handle\s*{[^}]*cursor: grab;/);
    expect(frameCss).toMatch(/\.editor-handle:active\s*{\s*cursor: grabbing;/);
    expect(frameCss).toMatch(/\.editor-handle,\s*\.editor-point\s*{[^}]*width: 44px;\s*height: 44px;/);
    expect(frameCss).toMatch(/\.editor-add-btn\s*{[^}]*width: 44px;\s*height: 44px;/);
    expect(frameCss).toMatch(/\.editor-picker li\s*{[^}]*min-height: 44px;/);
  });
});

// Editor polish 2 (docs/specs/editor-polish-2.md).
describe("editor polish 2", () => {
  const plain = kitCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return plain.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`))?.[1] ?? "";
  };

  describe("blockLabel", () => {
    const long = (length: number) => "a".repeat(length);
    it("names a block with alt text by its alt, whatever its place", () => {
      expect(blockLabel("Image", { alt: "A dashboard", index: 2, total: 3 })).toBe("Image: A dashboard");
      expect(blockLabel("Image", { alt: "A dashboard", index: 1, total: 1 })).toBe("Image: A dashboard");
    });
    it("cuts an alt of 61 characters or more to 60 with an ellipsis, and leaves exactly 60 whole", () => {
      expect(blockLabel("Image", { alt: long(60), index: 1, total: 1 })).toBe(`Image: ${long(60)}`);
      expect(blockLabel("Image", { alt: long(61), index: 1, total: 1 })).toBe(`Image: ${long(60)}…`);
      expect(blockLabel("Image", { alt: long(492), index: 1, total: 1 })).toBe(`Image: ${long(60)}…`);
    });
    it("counts characters, not code units, so a cut never splits an emoji", () => {
      expect(blockLabel("Image", { alt: "🙂".repeat(61), index: 1, total: 1 })).toBe(`Image: ${"🙂".repeat(60)}…`);
    });
    it("names a block with no alt by its place among its type when there is more than one", () => {
      expect(blockLabel("Image", { index: 2, total: 3 })).toBe("Image 2 of 3");
      expect(blockLabel("Video", { alt: "", index: 1, total: 2 })).toBe("Video 1 of 2");
      expect(blockLabel("Video", { alt: "   ", index: 3, total: 3 })).toBe("Video 3 of 3");
    });
    it("names the only block of its type by the bare name", () => {
      expect(blockLabel("Divider", { index: 1, total: 1 })).toBe("Divider");
      expect(blockLabel("Divider", { alt: undefined, index: 1, total: 1 })).toBe("Divider");
    });
  });

  it("fills a carried block with the ground token and lifts it on the one shadow, with the grabbing cursor and no transition", () => {
    // Painted on the block's own box inside the wrapper, which spans the whole row.
    const carried = rule(".editor-block[data-carried] > .editor-pick + *");
    expect(carried).toMatch(/background-color: var\(--ground\);/);
    expect(carried).toMatch(/box-shadow: var\(--editor-shadow\);/);
    expect(rule(".editor-block[data-carried],\n.editor-block[data-carried] .editor-handle")).toMatch(/cursor: grabbing;/);
    expect(carried).not.toMatch(/transition|animation/);
  });

  it("keeps a left point's column over the handle only where its hit area stands outside the block", () => {
    // A top point's patch ends at the block's top edge (its box reaches 16px into the block, less on a low block with a height), a bottom point's begins at the bottom one.
    expect(rule('.editor-point[data-corner^="t"]::before')).toMatch(/bottom: var\(--point-in, 16px\);/);
    expect(rule('.editor-point[data-corner^="b"]::before')).toMatch(/top: var\(--point-in, 16px\);/);
    // A flush top point sits inside the block, so it keeps the whole column.
    expect(rule(".editor-point[data-flush]::before")).toMatch(/bottom: 0;/);
  });
});

describe("direction", () => {
  const direction = read("docs/direction.md");

  it("names the carried block in its shadow lines and its palette lines", () => {
    const palette = direction.match(/^## Palette\n([\s\S]*?)\n## /m)![1];
    expect(palette).toMatch(/a carried block's fill behind it/);
    expect(palette).toMatch(/and under a block carried by its handle and under an index row carried by its grip, at 18 and 28 percent/);
    for (const line of direction.match(/^.*(The one exception is the editor's|the one shadow on the site).*$/gm)!) {
      expect(line).toMatch(/block carried by its handle/);
      expect(line).toMatch(/index row carried by its grip/);
    }
  });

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

// Editor polish 1 (docs/specs/editor-polish-1.md): the stylesheet's share of the polish.
describe("editor polish 1, stylesheet", () => {
  const plain = kitCss.replace(/\/\*[\s\S]*?\*\//g, "");
  // The declarations of the rule whose whole selector is `selector`.
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return plain.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`))?.[1] ?? "";
  };

  it("lays the handle over the points, but a left point keeps its dot's column over the handle", () => {
    expect(rule(".editor-handle")).toMatch(/z-index: 1;/);
    // The point itself makes no stacking context, so its patch stacks against the handle.
    expect(plain).not.toMatch(/\.editor-point(\[[^\]]*\])*\s*{[^}]*z-index/);
    const patch = rule('.editor-point[data-corner$="l"]::before');
    expect(patch).toMatch(/z-index: 2;/);
    // From the dot's left edge (12px out from the block edge) to the hit area's right edge (16px in): 28px, full height.
    expect(patch).toMatch(/top: 0;\s*right: 0;\s*bottom: 0;\s*width: 28px;/);
  });

  it("centres the sign-in dialog in the viewport", () => {
    expect(rule(".editor-dialog")).toMatch(/margin: auto;/);
  });

  it("narrows the pill's controls' padding under 480px", () => {
    const phone = plain.match(/@media \(max-width: 479px\) {([\s\S]*?)\n}/)![1];
    expect(phone).toMatch(/\.editor-bar \.editor-btn\s*{\s*padding-inline: 6px;/);
  });

  it("trades the plus's colors under the pointer and with keyboard focus, with an Ink edge", () => {
    expect(rule(".editor-add-btn:is(:hover, :active, :focus-visible)")).toMatch(/border-color: var\(--fg\);\s*background: var\(--ground\);\s*color: var\(--fg\);/);
  });

  it("gives a divider and a spacer a band at least 44px tall to press, however low they are, and none once selected", () => {
    const band = rule(".editor-block:has(> :is(.divider, .spacer)) > .editor-pick::before");
    expect(band).toMatch(/inset: min\(0px, calc\(\(100% - 44px\) \/ 2\)\) 0;/);
    expect(band).toMatch(/pointer-events: auto;/);
    // A divider's box reaches the blocks around it: the band leaves the add lines' gaps their room.
    expect(rule(".editor-block:has(> .divider) > .editor-pick::before")).toMatch(/inset-block: min\(var\(--block-gap\), calc\(\(100% - 44px\) \/ 2\)\);/);
    expect(rule(".editor-block:has(> .editor-frame) > .editor-pick::before")).toMatch(/pointer-events: none;/);
  });

  it("stacks the divider's band over the add lines' gaps, a shown plus over the band, and the picker over all", () => {
    // The z-index a selector's own rules set (a selector can head more than one rule).
    const z = (selector: string) => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const sets = [...plain.matchAll(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`, "g"))].map((m) => m[1].match(/z-index: (\d+);/)?.[1]);
      return Number(sets.find(Boolean) ?? NaN);
    };
    // The add line sets no z-index, so its gap, its plus and its picker each stack against the blocks around it.
    expect(rule(".editor-add")).not.toMatch(/z-index/);
    expect(z(".editor-block:has(> :is(.divider, .spacer)) > .editor-pick")).toBe(2);
    // A plus, shown or not, always lies over the band, and nothing raises or lowers it by state.
    expect(z(".editor-add-btn")).toBe(3);
    expect(z(".editor-add-btn")).toBeGreaterThan(z(".editor-block:has(> :is(.divider, .spacer)) > .editor-pick"));
    expect(plain).not.toMatch(/\.editor-add[^{,]*\.editor-add-btn\s*{[^}]*z-index/);
    expect(z(".editor-picker")).toBe(4);
  });

  it("draws an Ink tick on a checked box", () => {
    const tick = rule('.editor-popover input[type="checkbox"]:checked::after');
    expect(tick).toMatch(/border: solid var\(--fg\);/);
    expect(tick).toMatch(/border-width: 0 var\(--rule-outline\) var\(--rule-outline\) 0;/);
  });

  it("styles fields built in pieces, and keeps the canvas's block gap in the stylesheet", () => {
    expect(rule(".editor-field,\n.editor-popover fieldset")).toMatch(/display: grid;\s*gap: 0\.5rem;/);
    expect(rule(".editor-file-row")).toMatch(/min-height: 44px;/);
    // The canvas's gap between blocks is each block's top margin, by the rule the article's blocks have, and no other sits beside it.
    expect(plain).not.toMatch(/\[data-puck-dropzone\] > \* \+ \*/);
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).toMatch(/\.case-study :is\(article > [^{]*\[data-puck-dropzone\] > :not\(\.editor-strip\)\)\s*{\s*margin-top: var\(--block-gap\);/);
  });
});

// Editor look (docs/specs/editor-look.md): 2px corners, the pill bar, controls with no boxes, filled selected.
describe("editor look, stylesheet", () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return plain.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`))?.[1] ?? "";
  };

  it("makes every action an inner pill: full round, 4px in from the surface's edge, outlined, with its 44px target kept", () => {
    expect(plain.match(/--editor-radius-inner:\s*999px;/g)).toHaveLength(1);
    expect(plain.match(/--editor-inset:\s*4px;/g)).toHaveLength(1);
    const pill = rule('.editor-surface .editor-btn:is(.editor-fill, .editor-line),\n.editor-layer .editor-btn:not([role="menuitem"])');
    expect(pill).toMatch(/--inset: calc\(var\(--editor-inset\) - var\(--rule-divider\)\);/);
    expect(pill).toMatch(/min-height: calc\(44px - 2 \* var\(--inset\)\);\s*margin: var\(--inset\);/);
    expect(pill).toMatch(/border-color: var\(--ground\);\s*border-radius: var\(--editor-radius-inner\);/);
    const target = rule('.editor-surface .editor-btn:is(.editor-fill, .editor-line)::before,\n.editor-layer .editor-btn:not([role="menuitem"])::before');
    expect(target).toMatch(/position: absolute;\s*inset: calc\(-1 \* \(var\(--inset\) \+ var\(--rule-divider\)\)\);/);
    for (const selector of [".editor-fill", ".index-new-cancel"]) expect(rule(selector)).toMatch(/border-radius: var\(--editor-radius-inner\);/);
    // A retry of the save is the secondary, and the plain tools are neither.
    const out = pageTools({ status: "error" });
    expect(byName(out, "Not saved · Retry")!.attrs).toContain("editor-line");
    for (const name of ["Phone preview", "Undo", "Page"]) expect(byName(out, name)!.attrs).not.toMatch(/editor-(line|fill)/);
  });

  it("defines the two corner tokens once, and only editor rules read them", () => {
    expect(plain.match(/--editor-radius:\s*2px;/g)).toHaveLength(1);
    expect(plain.match(/--editor-radius-bar:\s*999px;/g)).toHaveLength(1);
    const readers = [...plain.matchAll(/([^{}]+){[^{}]*var\(--editor-radius/g)].map((m) => m[1].trim());
    expect(readers.length).toBeGreaterThan(10);
    // The index rows in edit mode are editor rules too: their classes are .index-edit-* and .index-new-*.
    for (const selector of readers) for (const part of selector.split(",")) expect(part).toMatch(/\.(editor|index-edit|index-new)-/);
  });

  it("gives each editor surface the 2px corner, and keeps the block frame and its points square", () => {
    for (const selector of [".editor-surface", ".editor-dialog", ".editor-btn", ".editor-handle::before", ".editor-popover input[type=\"checkbox\"]"]) {
      expect(rule(selector)).toMatch(/border-radius: var\(--editor-radius\);/);
    }
    // The add button's own rule (a grouped rule above it only sets opacity).
    expect(plain).toMatch(/\.editor-add-btn\s*{[^}]*border-radius: var\(--editor-radius\);/);
    for (const selector of [".editor-frame", ".editor-point", ".editor-point::after", ".editor-pick"]) expect(rule(selector)).not.toMatch(/radius/);
  });

  it("shapes the pill on the bar itself and clips the controls to it, not on the wrap", () => {
    expect(rule(".editor-bar")).toMatch(/overflow: hidden;/);
    expect(rule(".editor-bar")).toMatch(/border-radius: var\(--editor-radius-bar\);/);
    for (const wrap of [".editor-pointer", ".editor-chip-wrap"]) expect(rule(wrap)).not.toMatch(/radius|overflow/);
  });

  it("curves the end controls on their outer side only", () => {
    expect(rule(".editor-bar .editor-track > :first-child > :first-child")).toMatch(/border-start-start-radius: min\(var\(--editor-radius-bar\), 22px\);\s*border-end-start-radius: min\(var\(--editor-radius-bar\), 22px\);/);
  });

  it("separates groups with 20px hairlines, none before the pinned end's pills, with no full-height rule", () => {
    const line = rule(".editor-track > * + *::before");
    expect(plain).not.toMatch(/\.editor-pinned::before/);
    expect(line).toMatch(/top: 50%;/);
    expect(line).toMatch(/height: 20px;/);
    expect(line).toMatch(/width: var\(--rule-divider\);/);
    expect(line).toMatch(/background: var\(--ground\);/);
    for (const selector of [".editor-track > * + *", ".editor-pinned", ".editor-pinned > * + *"]) expect(rule(selector)).not.toMatch(/border/);
  });

  it("shows selected by weight on the pills, with no fill and no border, and no bar control has a border at rest", () => {
    expect(plain).not.toMatch(/aria-pressed="true"\][^{]*{[^}]*(border|background)/);
    expect(rule(':is(.editor-bar, .editor-chip) .editor-btn[aria-pressed="true"]')).toMatch(/^\s*font-weight: 700;\s*$/);
    expect(rule(".editor-surface .editor-btn")).toMatch(/border-color: transparent;/);
  });

  it("rests the element menus' other controls at 62 percent, never the page tools, and keeps 4.5:1 in both themes", () => {
    expect(rule('.editor-bar[data-tools="element"] .editor-btn:not([aria-pressed="true"], [aria-disabled="true"], .editor-fill, .editor-line)')).toMatch(/color: color-mix\(in srgb, var\(--ground\) 62%, transparent\);/);
    expect(plain).not.toMatch(/data-tools="page"/);
    // 62 percent of one token over the other, against the other: Poured grey on Ink (light) and Ink on Poured grey (dark).
    const lin = (c: number) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    const lum = (rgb: number[]) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    const [grey, ink] = [[0xd8, 0xd7, 0xd1], [0x11, 0x11, 0x10]];
    const mix = (top: number[], under: number[]) => top.map((c, i) => c * 0.62 + under[i] * 0.38);
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    expect(css).toMatch(/--color-poured: #d8d7d1;\s*--color-ink: #111110;/);
    expect(ratio(mix(grey, ink), ink)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(mix(ink, grey), grey)).toBeGreaterThanOrEqual(4.5);
  });

  it("draws a 2px underscore under the pointer that grows from the label's centre over the pour, none when disabled or reduced", () => {
    const line = rule(":is(.editor-bar, .editor-chip, .editor-dialog) .editor-label::after");
    expect(line).toMatch(/inset-inline: 0;/);
    expect(line).toMatch(/height: var\(--rule-outline\);/);
    expect(line).toMatch(/background: currentColor;/);
    expect(line).toMatch(/transform: scaleX\(0\);/);
    expect(line).toMatch(/transition: transform var\(--duration-pour\) var\(--ease-pour\);/);
    expect(plain).toMatch(/@media \(hover: hover\)\s*{[^@]*:is\(\.editor-bar, \.editor-chip, \.editor-dialog\) \.editor-btn:hover:not\(\[aria-disabled="true"\]\) \.editor-label::after\s*{\s*transform: scaleX\(1\);/);
    // The transition lives on the ::after, so reduce turns off the ::after's own.
    expect(plain).toMatch(/prefers-reduced-motion: reduce\)\s*{[^}]*:is\(\.editor-bar, \.editor-chip, \.editor-dialog\) \.editor-label::after\s*{\s*transition: none;/);
    // A pressed drawn glyph (Italic) is heavier by stroke.
    expect(rule(':is(.editor-bar, .editor-chip) .editor-btn[aria-pressed="true"]:not(.editor-device) svg')).toMatch(/stroke-width: 2\.5;/);
    // No pill control takes a fill under the pointer: only the page menu's rows do.
    expect(plain).not.toMatch(/(?<!:not\()\.editor-surface \.editor-btn:hover/);
  });

  it("shows the filled glyph on the selected preview and the outlined one on the others", () => {
    const filled = (device: "phone" | "tablet" | "desktop") => {
      const out = pageTools({ device });
      return [...out.matchAll(/aria-label="(\w+) preview"[^>]*><span class="editor-label">(<svg[\s\S]*?<\/svg>)/g)].map(([, name, svg]) => [name, /fill="currentColor"/.test(svg)]);
    };
    expect(filled("tablet")).toEqual([["Phone", false], ["Tablet", true], ["Desktop", false]]);
    expect(filled("desktop")).toEqual([["Phone", false], ["Tablet", false], ["Desktop", true]]);
  });
});
