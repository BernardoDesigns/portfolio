// @vitest-environment happy-dom
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { act, createElement, type ComponentProps, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileField } from "../../components/editor/FileField";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const kitFiles = readdirSync(path.join(root, "components/editor")).map((f) => `components/editor/${f}`);

let mounted: { unmount: () => void; box: HTMLElement } | null = null;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted?.box.remove();
  mounted = null;
});

function mount(element: ReactNode) {
  const box = document.createElement("div");
  document.body.append(box);
  const tree = createRoot(box);
  act(() => tree.render(element));
  mounted = { unmount: () => tree.unmount(), box };
  return box;
}

const field = (props: Partial<ComponentProps<typeof FileField>> = {}) =>
  mount(createElement(FileField, { label: "Image", hasFile: false, accept: "image/png", onPick: () => {}, ...props }));
const input = (box: HTMLElement) => box.querySelector<HTMLInputElement>('input[type="file"]')!;
// The words an element is named or described by: each id it lists must resolve to an element on the page.
const words = (box: HTMLElement, attribute: string) =>
  input(box).getAttribute(attribute)!.split(" ").map((id) => {
    const target = box.ownerDocument.getElementById(id);
    expect(target).not.toBeNull();
    return target!.textContent;
  }).join(" ");

describe("FileField", () => {
  it("says Choose file with no file and Replace file with one, named by the label and then the action", () => {
    const empty = field();
    expect(empty.querySelector(".editor-file-action")!.textContent).toBe("Choose file");
    expect(words(empty, "aria-labelledby")).toBe("Image Choose file");
    const has = field({ hasFile: true, fileName: "hero.png" });
    expect(has.querySelector(".editor-file-action")!.textContent).toBe("Replace file");
    expect(words(has, "aria-labelledby")).toBe("Image Replace file");
  });

  it("shows the file name, or No image yet, and describes the input by it", () => {
    const empty = field();
    expect(empty.querySelector(".editor-file-name")!.textContent).toBe("No image yet");
    expect(words(empty, "aria-describedby")).toBe("No image yet");
    const has = field({ hasFile: true, fileName: "hero.png" });
    expect(has.querySelector(".editor-file-name")!.textContent).toBe("hero.png");
    expect(words(has, "aria-describedby")).toBe("hero.png");
  });

  it("keeps a real file input that carries the data attributes it was given and the accept list", () => {
    const box = field({ "data-field": "replace", "data-index": "1" });
    expect(input(box)).not.toBeNull();
    expect(input(box).getAttribute("data-field")).toBe("replace");
    expect(input(box).getAttribute("data-index")).toBe("1");
    expect(input(box).getAttribute("accept")).toBe("image/png");
    expect(input(box).tabIndex).toBe(0);
  });

  it("calls onPick once with the chosen file, and clears the input so the same file calls it again", () => {
    const onPick = vi.fn();
    const box = field({ onPick });
    const file = new File(["x"], "hero.png", { type: "image/png" });
    const choose = () => {
      Object.defineProperty(input(box), "files", { configurable: true, value: [file] });
      act(() => {
        input(box).dispatchEvent(new Event("change", { bubbles: true }));
      });
    };
    choose();
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(file);
    expect(input(box).value).toBe("");
    choose();
    expect(onPick).toHaveBeenCalledTimes(2);
  });

  it("holds a status line that is always there, and shows the words it is given", () => {
    const empty = field();
    expect(empty.querySelector('p[role="status"]')!.textContent).toBe("");
    const said = field({ status: "Uploaded, 2560 × 1600." });
    expect(said.querySelector('p[role="status"]')!.textContent).toBe("Uploaded, 2560 × 1600.");
    expect(said.querySelector('p[role="status"] svg')).toBeNull();
  });

  it("shows the editor's error icon beside an error status, and none for an empty one", () => {
    const failed = field({ status: "Couldn't upload: too big.", statusIsError: true });
    const line = failed.querySelector('p[role="status"]')!;
    expect(line.querySelector("svg")).not.toBeNull();
    expect(line.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    expect(line.textContent).toBe("Couldn't upload: too big.");
    expect(line.hasAttribute("data-error")).toBe(true);
    // With no words there is nothing to mark: the line stays empty, so it takes no room.
    expect(field({ statusIsError: true }).querySelector('p[role="status"]')!.innerHTML).toBe("");
  });

  it("takes no room under the row when the status is empty", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.editor-file \[role="status"\]:empty\s*{\s*position: absolute;/);
  });

  it("cuts a long name at its end on one line, and takes no colour but the two tokens", () => {
    const css = read("app/globals.css");
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.[\]]/g, "\\$&")}\\s*{([^}]*)}`))?.[1] ?? "";
    expect(rule(".editor-file-name")).toMatch(/overflow: hidden;[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/);
    expect(rule(".editor-file-row")).toMatch(/min-height: 44px;[^}]*border: var\(--rule-divider\) solid var\(--ground\);[^}]*border-radius: var\(--editor-radius\);/);
    expect(rule(".editor-file-row:hover .editor-file-action")).toMatch(/background: var\(--ground\);[^}]*color: var\(--fg\);/);
    const block = css.slice(css.indexOf(".editor-file {"), css.indexOf("/* ==== Editor kit: index rows"));
    expect(block).not.toMatch(/transition|#[0-9a-f]{3,}|rgb|red|green/i);
  });
});

describe("the editor kit's types and sizes", () => {
  const names = ["BarMode", "SaveStatus", "Device", "Mark", "BarAction", "ElementToolsProps"];

  it("exports every type the cms imports from components/editor/types.ts, and FloatingBar still exports them", () => {
    const types = read("components/editor/types.ts");
    const bar = read("components/editor/FloatingBar.tsx");
    for (const name of names) {
      expect(types).toMatch(new RegExp(`export type ${name}\\b`));
      expect(bar.match(/export type \{([^}]*)\}/)![1]).toMatch(new RegExp(`\\b${name}\\b`));
    }
    expect(read("components/editor/PointerMenu.tsx")).toMatch(/from "\.\/types"/);
  });

  it("exports no ImageSize from the kit and takes no size prop", () => {
    for (const file of kitFiles) {
      const source = read(file);
      expect(source, file).not.toMatch(/ImageSize/);
      expect(source, file).not.toMatch(/\bsize\??:/);
    }
    expect(read("components/editor/types.ts")).not.toMatch(/"inline"|"wide"|"full"/);
  });

  it("marks alt text required nowhere in the kit or its stories", () => {
    const files = [...kitFiles, ...readdirSync(path.join(root, "stories")).map((f) => `stories/${f}`)].filter((f) => /\.tsx?$/.test(f));
    // Alt text only: a line that names alt and says required or needed to publish, or an aria-required on an alt field.
    for (const file of files) {
      const lines = read(file).split("\n").filter((line) => /needed to publish/i.test(line) || (/\balt\b/i.test(line) && /required/i.test(line)));
      expect(lines, file).toEqual([]);
    }
  });
});
