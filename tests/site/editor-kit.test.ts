import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SignInDialog } from "../../components/editor/SignInDialog";
import { arrowFocus, onEscape } from "../../components/editor/keys";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const kitFiles = readdirSync(path.join(root, "components/editor")).map((f) => `components/editor/${f}`);
// Everything the editor kit adds to the stylesheet sits after its first marker.
const kitCss = read("app/globals.css").split("/* ==== Editor kit")[1];
const noop = () => {};
const html = (props: Partial<Parameters<typeof SignInDialog>[0]> = {}) =>
  renderToStaticMarkup(createElement(SignInDialog, { onSubmit: noop, onClose: noop, ...props }));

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

  it("gives every control a 44 by 44px hit area and leaves the global focus ring alone", () => {
    expect(kitCss).toMatch(/\.editor-btn\s*{[^}]*min-width: 44px;[^}]*min-height: 44px;/);
    expect(kitCss).toMatch(/\.editor-dialog input\s*{[^}]*min-height: 44px;/);
    expect(kitCss).not.toMatch(/outline/);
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

  it("moves focus with Up, Down, Home and End, wrapping at the ends", () => {
    const items = [0, 1, 2].map(() => ({ focus: vi.fn() }));
    const active = { current: items[2] as unknown };
    vi.stubGlobal("document", { get activeElement() { return active.current; } });
    const press = (key: string) => {
      const preventDefault = vi.fn();
      arrowFocus({ key, preventDefault, currentTarget: { querySelectorAll: () => items } } as never, "button");
      return preventDefault;
    };
    expect(press("ArrowDown")).toHaveBeenCalled();
    expect(items[0].focus).toHaveBeenCalledTimes(1);
    active.current = items[0];
    press("ArrowUp");
    expect(items[2].focus).toHaveBeenCalledTimes(1);
    press("End");
    expect(items[2].focus).toHaveBeenCalledTimes(2);
    press("Home");
    expect(items[0].focus).toHaveBeenCalledTimes(2);
    expect(press("a")).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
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

  it("reads Checking…, disables the button and makes the field read-only while waiting", () => {
    const out = html({ waiting: true });
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Checking…<\/button>/);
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
    expect(src).toMatch(/event\.target === event\.currentTarget\) onClose\(\)/);
    expect(src).not.toMatch(/localStorage|sessionStorage|useState/);
  });
});
