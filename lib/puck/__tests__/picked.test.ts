import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { ElementTools } from "../../../components/editor/tools";
import { picks, withCopies } from "../picked";

/** Several blocks picked by shift click and duplicated together (Bernardo, Dec 29, 2026). */
afterEach(() => picks.clear());

describe("picking several blocks", () => {
  it("starts with the selected block and the one shift clicked, and selects the one clicked", () => {
    expect(picks.toggle("b", "a")).toBe("b");
    expect(picks.get()).toEqual(["a", "b"]);
  });

  it("is no list with one block: a shift click with nothing selected, or on the selected block itself, picks nothing", () => {
    expect(picks.toggle("a", undefined)).toBe("a");
    expect(picks.get()).toEqual([]);
    expect(picks.toggle("a", "a")).toBe("a");
    expect(picks.get()).toEqual([]);
  });

  it("adds each further block, and lets a picked one go, handing the selection to the last still picked", () => {
    picks.toggle("b", "a");
    picks.toggle("c", "b");
    expect(picks.get()).toEqual(["a", "b", "c"]);
    expect(picks.toggle("c", "c")).toBe("b");
    expect(picks.get()).toEqual(["a", "b"]);
    // Down to one: the list is gone, and that one is the plain selection.
    expect(picks.toggle("b", "b")).toBe("a");
    expect(picks.get()).toEqual([]);
  });

  it("reads the picked ones in page order, without one that has left the page", () => {
    picks.set(["c", "a", "gone"]);
    expect(picks.inOrder(["a", "b", "c"])).toEqual(["a", "c"]);
  });
});

describe("copies of the picked blocks", () => {
  const block = (id: string, extra: object = {}) => ({ type: id.split("-")[0], props: { id, ...extra } });
  const page = [block("Text-1"), block("Image-1", { image: { src: "/a.webp" } }), block("Video-1"), block("Text-2")];
  let n = 0;
  const newId = (type: string) => `${type}-copy${++n}`;

  it("go in together under the last picked block, in page order, each with an id of its own", () => {
    n = 0;
    const made = withCopies(page, ["Video-1", "Text-1"], newId)!;
    expect(made.content.map((b) => b.props.id)).toEqual(["Text-1", "Image-1", "Video-1", "Text-copy1", "Video-copy2", "Text-2"]);
    expect(made.copies).toEqual(["Text-copy1", "Video-copy2"]);
    expect(made.at).toBe(4);
    expect(page).toHaveLength(4);
  });

  it("share nothing with the blocks they copy", () => {
    const made = withCopies(page, ["Image-1", "Video-1"], newId)!;
    const copy = made.content[3] as (typeof page)[number] & { props: { image: { src: string } } };
    expect(copy.props.image).toEqual({ src: "/a.webp" });
    expect(copy.props.image).not.toBe((page[1].props as { image?: object }).image);
  });

  it("are none when fewer than two picked blocks are still on the page", () => {
    expect(withCopies(page, ["Video-1", "gone"], newId)).toBeNull();
    expect(withCopies(page, [], newId)).toBeNull();
  });
});

describe("the tools of several picked blocks", () => {
  it("are one: Duplicate, saying how many, whatever the mode", () => {
    for (const mode of ["block", "image", "text"] as const) {
      const html = renderToStaticMarkup(createElement(ElementTools, { mode, several: 3, onAction: () => {} }));
      expect(html.match(/<button/g)).toHaveLength(1);
      expect(html).toContain(">Duplicate 3 blocks<");
    }
  });

  it("are the block's own with one block", () => {
    const html = renderToStaticMarkup(createElement(ElementTools, { mode: "block", several: 1, onAction: () => {} }));
    expect(html).toContain(">Duplicate<");
    expect(html).toContain(">Delete<");
  });
});
