import { afterEach, describe, expect, it } from "vitest";
import { HEADER, MAKING, sendingWords, setUpload, uploadOf } from "../uploads";

const owners = ["block-1", "block-2", HEADER];
afterEach(() => {
  for (const owner of owners) for (const field of ["a", "b"]) setUpload(owner, field);
});

describe("uploads under way", () => {
  it("holds nothing for an owner until its upload speaks, and nothing once it is over", () => {
    expect(uploadOf("block-1")).toBeUndefined();
    setUpload("block-1", "a", { value: 0.25, words: "Uploading 25%" });
    expect(uploadOf("block-1")).toEqual({ value: 0.25, words: "Uploading 25%" });
    expect(uploadOf("block-2")).toBeUndefined();
    setUpload("block-1", "a");
    expect(uploadOf("block-1")).toBeUndefined();
  });

  it("gives back the same object until the upload moves, so a reader draws once per change", () => {
    setUpload("block-1", "a", { value: 0.5, words: "Uploading 50%" });
    const first = uploadOf("block-1");
    setUpload("block-1", "a", { value: 0.5, words: "Uploading 50%" });
    expect(uploadOf("block-1")).toBe(first);
    setUpload("block-1", "a", { value: null, words: MAKING });
    expect(uploadOf("block-1")).toEqual({ value: null, words: "Making web sizes" });
  });

  it("keeps a block's second upload showing when its first one ends", () => {
    setUpload("block-1", "a", { value: 0.9, words: "Uploading 90%" });
    setUpload("block-1", "b", { value: 0.1, words: "Uploading 10%" });
    expect(uploadOf("block-1")!.words).toBe("Uploading 90%");
    setUpload("block-1", "a");
    expect(uploadOf("block-1")!.words).toBe("Uploading 10%");
    setUpload("block-1", "b");
    expect(uploadOf("block-1")).toBeUndefined();
  });

  it("keeps the cover's upload apart from every block's, and takes none with no owner", () => {
    setUpload(HEADER, "a", { value: 0, words: "Uploading 0%" });
    expect(uploadOf("block-1")).toBeUndefined();
    expect(uploadOf(HEADER)).toEqual({ value: 0, words: "Uploading 0%" });
    setUpload("", "a", { value: 0, words: "Uploading 0%" });
    expect(uploadOf("")).toBeUndefined();
  });

  it("says how far in whole percents, never under 0 or over 100", () => {
    expect([0, 0.004, 0.429, 0.999, 1, 1.5, -1].map(sendingWords)).toEqual(["Uploading 0%", "Uploading 0%", "Uploading 42%", "Uploading 99%", "Uploading 100%", "Uploading 100%", "Uploading 0%"]);
  });
});
