import { describe, expect, it } from "vitest";
import { nameStep, stepTime, type StepData } from "../step-names";

const block = (type: string, id: string, props: Record<string, unknown> = {}) => ({ type, props: { id, ...props } });
const page = (content: unknown[], root: Record<string, unknown> = { title: "A study", hidden: false, order: 1 }): StepData => ({ root: { props: root }, content, zones: {} });

const text = block("RichText", "t1", { doc: "<p>One</p>" });
const image = block("Image", "i1", { caption: "" });
const divider = block("Divider", "d1");
const show = block("SlideShow", "s1", { slides: [{ image: "a", caption: "" }, { image: "b", caption: "" }] });

// docs/specs/session-history.md, criterion 13.
describe("a step's words", () => {
  it("says nothing when the page is the same", () => {
    expect(nameStep(page([text, image]), page([text, image]))).toBeNull();
  });

  it("names typing in a text block", () => {
    expect(nameStep(page([text]), page([block("RichText", "t1", { doc: "<p>One two</p>" })]))).toBe("Typed in a text block");
  });

  it("names a caption, a block's own and a slide's", () => {
    expect(nameStep(page([image]), page([block("Image", "i1", { caption: "A view" })]))).toBe("Changed a caption");
    const captioned = block("SlideShow", "s1", { slides: [{ image: "a", caption: "First" }, { image: "b", caption: "" }] });
    expect(nameStep(page([show]), page([captioned]))).toBe("Changed a caption");
  });

  it("names a block added and a block removed by its kind", () => {
    expect(nameStep(page([text]), page([text, show]))).toBe("Added a slide show");
    expect(nameStep(page([text, divider]), page([text]))).toBe("Removed a divider");
    expect(nameStep(page([image]), page([image, text]))).toBe("Added a text block");
    expect(nameStep(page([text]), page([text, image]))).toBe("Added an image");
    expect(nameStep(page([text]), page([text, block("BeforeAfter", "b1")]))).toBe("Added a before / after");
  });

  it("names the block he moved: the selected one", () => {
    expect(nameStep(page([image, divider]), page([divider, image]), "i1")).toBe("Moved an image down");
    expect(nameStep(page([image, divider]), page([divider, image]), "d1")).toBe("Moved a divider up");
  });

  it("with none selected, names the block that travelled furthest, and for a swap the one that went up", () => {
    expect(nameStep(page([image, text, divider]), page([text, divider, image]))).toBe("Moved an image down");
    expect(nameStep(page([image, divider]), page([divider, image]))).toBe("Moved a divider up");
  });

  it("calls a block's other changes settings", () => {
    expect(nameStep(page([image]), page([block("Image", "i1", { caption: "", link: "https://example.com" })]))).toBe("Changed settings");
    expect(nameStep(page([text]), page([block("RichText", "t1", { doc: "<p>One</p>", placement: { span: 6 } })]))).toBe("Changed settings");
  });

  it("calls the study's own settings settings", () => {
    expect(nameStep(page([text]), page([text], { title: "A study", hidden: true, order: 1 }))).toBe("Changed settings");
    expect(nameStep(page([text]), page([text], { title: "A study", hidden: false, order: 4 }))).toBe("Changed settings");
  });

  it("calls words typed anywhere else, and more than one change at once, an edit of the page", () => {
    expect(nameStep(page([text]), page([text], { title: "Another study", hidden: false, order: 1 }))).toBe("Edited the page");
    const heading = block("SectionHeading", "h1", { title: "Before" });
    expect(nameStep(page([heading]), page([block("SectionHeading", "h1", { title: "After" })]))).toBe("Edited the page");
    expect(nameStep(page([text, image]), page([block("RichText", "t1", { doc: "<p>Two</p>" }), block("Image", "i1", { caption: "A view" })]))).toBe("Edited the page");
    expect(nameStep(page([text]), page([image, show]))).toBe("Edited the page");
  });
});

describe("a step's time", () => {
  const at = new Date(2026, 11, 30, 15, 13).getTime();
  it("is the hour and minute on the same day", () => {
    expect(stepTime(at, new Date(2026, 11, 30, 18, 0).getTime())).toBe("3:13 PM");
  });
  it("adds the date on another day", () => {
    expect(stepTime(at, new Date(2026, 11, 31, 9, 0).getTime())).toBe("Dec 30, 3:13 PM");
  });
});
