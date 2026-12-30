import { describe, expect, it } from "vitest";
import { inPlainWords } from "../publish-steps";
import { getPublicCaseStudy } from "../repo";
import { caseStudyDraftSchema, caseStudySchema } from "../schema";
import { MAX_SLIDES, MIN_SLIDES, slideBoxShape, slidePhoneShape } from "../slides";

const image = { src: "/samples/a.png", alt: "", width: 1200, height: 800 };
const slide = (caption?: string) => ({ image, ...(caption === undefined ? {} : { caption }) });
// A real study with one slide show after what it holds.
const withShow = (slides: unknown[], more: Record<string, unknown> = {}) => {
  const study = structuredClone(getPublicCaseStudy("sample-field-notes")!) as unknown as { content: unknown[] };
  study.content.push({ type: "SlideShow", props: { id: "show-1", slides, ...more } });
  return study;
};
const problems = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  (result.error?.issues ?? []).filter(({ path }) => path.includes("slides")).map(({ message }) => message);

describe("a slide show in the content", () => {
  it("saves as a draft with no images, one image or a caption left blank", () => {
    for (const slides of [[], [slide()], [slide(""), slide("Second")]]) expect(problems(caseStudyDraftSchema.safeParse(withShow(slides)))).toEqual([]);
  });

  it("publishes from two images up, and says how many it needs under that", () => {
    expect(MIN_SLIDES).toBe(2);
    expect(problems(caseStudySchema.safeParse(withShow([slide("One"), slide()])))).toEqual([]);
    expect(problems(caseStudySchema.safeParse(withShow([slide()])))).toEqual(["needs at least 2 images"]);
    expect(problems(caseStudySchema.safeParse(withShow([])))).toEqual(["needs at least 2 images"]);
  });

  it("holds twelve images at most, as a draft too", () => {
    expect(MAX_SLIDES).toBe(12);
    const full = Array.from({ length: MAX_SLIDES }, () => slide());
    expect(problems(caseStudyDraftSchema.safeParse(withShow(full)))).toEqual([]);
    expect(problems(caseStudyDraftSchema.safeParse(withShow([...full, slide()])))).toEqual(["must be 12 images or fewer"]);
  });

  it("takes a place on the grid and a shape, and no field it does not know", () => {
    expect(problems(caseStudySchema.safeParse(withShow([slide(), slide()], { placement: { start: 2, span: 10 }, shape: 1.5 })))).toEqual([]);
    const odd = caseStudyDraftSchema.safeParse(withShow([{ image, caption: "C", credit: "nobody" }]));
    expect(odd.success).toBe(false);
  });

  it("tells the publish walk what to do in the editor's words", () => {
    const doc = withShow([slide()]);
    const at = doc.content.length - 1;
    const lines = inPlainWords([`content[${at}] SlideShow show-1: slides needs at least 2 images`], doc);
    expect(lines).toEqual([`Slide show (block ${at + 1}): needs at least 2 images. Drop them on the block, or click it to choose files.`]);
  });
});

describe("a slide show's box", () => {
  it("takes the first image's shape", () => {
    expect(slideBoxShape([{ image: { width: 1600, height: 900 } }, { image: { width: 900, height: 1600 } }])).toBeCloseTo(16 / 9);
    expect(slideBoxShape([{ image: { width: 3000, height: 1000 } }])).toBe(3);
  });

  it("is never taller than 4 to 3, so a tall first image makes no tower", () => {
    expect(slideBoxShape([{ image: { width: 900, height: 1600 } }])).toBeCloseTo(4 / 3);
    expect(slideBoxShape([{ image: { width: 1000, height: 1000 } }])).toBeCloseTo(4 / 3);
  });

  it("on a phone grows as tall as every image can use: its widest image's shape, when even that is taller than the box", () => {
    const tall = { image: { width: 2173, height: 3840 } };
    const taller = { image: { width: 900, height: 2000 } };
    const wide = { image: { width: 1600, height: 900 } };
    // Every image is a tall phone screen in a wide desktop box: the box takes their shape.
    expect(slidePhoneShape([tall, tall, tall], 1.7204)).toBe(0.5659);
    // Tall ones of two shapes: the less tall one's, so neither gets wide bands.
    expect(slidePhoneShape([tall, taller], 1.7204)).toBe(0.5659);
    // A wide one among them: the box keeps its own shape, since a taller box would only put bands over the wide image.
    expect(slidePhoneShape([wide, tall], 1.7778)).toBe(1.7778);
    expect(slidePhoneShape([wide, wide], 1.5)).toBe(1.5);
    // Dragged taller than every image: the box's own shape stands.
    expect(slidePhoneShape([tall], 0.4)).toBe(0.4);
    // An image with no size: nothing is known about what it can use.
    expect(slidePhoneShape([tall, { image: {} }], 1.3333)).toBe(1.3333);
    expect(slidePhoneShape([], 1.7778)).toBe(1.7778);
  });

  it("is 16 to 9 while it holds nothing, or an image with no size", () => {
    expect(slideBoxShape([])).toBeCloseTo(16 / 9);
    expect(slideBoxShape([{ image: {} }])).toBeCloseTo(16 / 9);
  });
});
