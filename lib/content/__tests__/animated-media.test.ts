import { describe, expect, it } from "vitest";
import { editStart } from "../../puck/image-edit";
import { mediaIn } from "../publish-checks";
import { getPublicCaseStudy } from "../repo";
import { withPicture } from "./picture";

const HASH = "c".repeat(24);

describe("an animation in a case study", () => {
  it("publishes with its smaller copies and its first frame, and no AVIF", () => {
    const doc = withPicture(structuredClone(getPublicCaseStudy("sample-field-notes")!), { src: `/media/sample-field-notes/${HASH}-anim.webp`, width: 1200, height: 800 });
    const names = mediaIn("sample-field-notes", doc).filter((name) => name.startsWith(HASH));
    expect(names).toEqual([`${HASH}-anim.webp`, `${HASH}-anim-still.webp`, `${HASH}-anim-640.webp`, `${HASH}-anim-1024.webp`]);
  });

  it("offers no Edit: an edit bakes one still image, which would stop it", () => {
    const still = { src: `/media/notes/${HASH}.webp`, alt: "", width: 1200, height: 800 };
    expect(editStart("notes", still)).not.toBeNull();
    expect(editStart("notes", { ...still, src: `/media/notes/${HASH}-anim.webp` })).toBeNull();
  });
});
