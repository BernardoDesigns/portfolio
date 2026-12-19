import { describe, expect, it } from "vitest";
import { getCaseStudy } from "../../content/repo";
import { stillNeeded } from "../../content/publish-steps";
import type { CaseStudy } from "../../content/schema";
import { allDone, isDone, nextOpen, recheck, startWalk } from "../walk";

const copy = (slug: string): CaseStudy => structuredClone(getCaseStudy(slug)!);
type Block = CaseStudy["content"][number];
const of = <T extends Block["type"]>(doc: CaseStudy, type: T) => doc.content.find((b) => b.type === type) as Extract<Block, { type: T }>;

/** A sample with its title, its first picture and its first video emptied: three things to do, in page order. */
function emptied() {
  const doc = copy("sample-field-notes");
  doc.root.props.title = "";
  doc.content.push({ type: "Image", props: { id: "walk-image", image: { src: "", alt: "", width: 1, height: 1 }, size: "inline" } } as Block);
  const image = of(doc, "Image");
  const video = of(doc, "Video");
  Object.assign(video.props, { vimeoUrl: "", videoId: "", hash: "" });
  return { doc, image, video };
}

describe("publish walk steps", () => {
  it("names each empty slot once, header first, then the page from the top, with the block to go to", () => {
    const { doc, image, video } = emptied();
    const steps = stillNeeded(doc);
    const byPlace = [image.props.id, video.props.id].sort((a, b) => doc.content.findIndex((x) => x.props.id === a) - doc.content.findIndex((x) => x.props.id === b));
    expect(steps.map((s) => s.block)).toEqual(["title", ...byPlace]);
    expect(steps.find((s) => s.block === video.props.id)).toMatchObject({ key: `${video.props.id}|video`, fix: "no Vimeo link yet. Paste one in Settings.", local: true });
    expect(steps[0]).toMatchObject({ where: "Title", fix: "the study needs a title." });
  });

  it("a published sample needs nothing", () => {
    expect(stillNeeded(copy("sample-field-notes"))).toEqual([]);
  });
});

describe("the walk", () => {
  it("ticks a step off once the editor no longer sees it, and moves round to the next open one", () => {
    const { doc, image } = emptied();
    let walk = startWalk(stillNeeded(doc));
    expect(walk).toMatchObject({ at: 0, mode: "one", done: [] });
    doc.root.props.title = "Back again";
    walk = recheck(walk, stillNeeded(doc));
    expect(isDone(walk, 0)).toBe(true);
    expect(nextOpen(walk, 0)).toBe(1);
    // Filled in, then emptied again: open again.
    doc.root.props.title = "";
    expect(isDone(recheck(walk, stillNeeded(doc)), 0)).toBe(false);
    doc.root.props.title = "Back again";
    image.props.image = { ...image.props.image, src: `/media/${doc.slug}/${"a".repeat(24)}.webp`, width: 800, height: 600 };
    walk = recheck(walk, stillNeeded(doc));
    expect(nextOpen(walk, 0)).toBe(walk.steps.findIndex((s) => s.fix.startsWith("no Vimeo")));
    expect(allDone(walk)).toBe(false);
  });

  it("keeps the same walk when an edit changes nothing it tracks, so nothing re-renders for it", () => {
    const { doc } = emptied();
    const walk = startWalk(stillNeeded(doc));
    expect(recheck(walk, stillNeeded(doc))).toBe(walk);
  });

  it("leaves a step only Publish can check open, however the page changes", () => {
    const walk = startWalk([{ key: "v|video", block: "v", where: "Video (block 2)", fix: "No public Vimeo video has that link.", local: false }]);
    expect(isDone(recheck(walk, []), 0)).toBe(false);
    expect(nextOpen(walk, 0)).toBe(0);
  });
});
