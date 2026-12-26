import { afterEach, describe, expect, it, vi } from "vitest";

// The one-file upload is the editor's own (it posts to the media route); here it answers from a script.
const upload = vi.fn();
vi.mock("../media-fields", () => ({ upload: (...args: unknown[]) => upload(...args) }));

import { byName, sendBatch } from "../batch";
import { uploadOf } from "../uploads";

const file = (name: string, type = "image/png") => new File(["x"], name, { type });
const stored = (name: string) => ({ src: `/media/${name}`, width: 1200, height: 800 });
afterEach(() => upload.mockReset());

describe("a batch of files for one block", () => {
  it("sends the images one after another and lands each as it arrives, with its file's name and no alt text", async () => {
    const order: string[] = [];
    upload.mockImplementation(async (_slug: string, sent: File) => (order.push(`sent ${sent.name}`), stored(sent.name)));
    const landed: unknown[] = [];
    const problems = await sendBatch("b1", "study", [file("one.png"), file("two.jpg", "image/jpeg")], 12, (image) => (order.push("landed"), landed.push(image)));
    expect(problems).toEqual([]);
    expect(order).toEqual(["sent one.png", "landed", "sent two.jpg", "landed"]);
    expect(landed).toEqual([{ alt: "", ...stored("one.png"), name: "one.png" }, { alt: "", ...stored("two.jpg"), name: "two.jpg" }]);
  });

  it("says which image is on its way while it goes, and nothing once the batch is over", async () => {
    const said: (string | undefined)[] = [];
    upload.mockImplementation(async (_slug: string, sent: File, onSent: (sent: number | null) => void) => {
      said.push(uploadOf("b1")?.words);
      onSent(0.4);
      said.push(uploadOf("b1")?.words);
      onSent(null);
      said.push(uploadOf("b1")?.words);
      return stored(sent.name);
    });
    await sendBatch("b1", "study", [file("one.png"), file("two.png")], 12, () => {});
    expect(said).toEqual(["Image 1 of 2: Uploading 0%", "Image 1 of 2: Uploading 40%", "Image 1 of 2: Making web sizes", "Image 2 of 2: Uploading 0%", "Image 2 of 2: Uploading 40%", "Image 2 of 2: Making web sizes"]);
    expect(uploadOf("b1")).toBeUndefined();
    // One file alone is not counted.
    said.length = 0;
    await sendBatch("b1", "study", [file("one.png")], 12, () => {});
    expect(said[0]).toBe("Uploading 0%");
  });

  it("names a file that is not an image this site takes, and sends the rest", async () => {
    upload.mockImplementation(async (_slug: string, sent: File) => stored(sent.name));
    const landed: unknown[] = [];
    const problems = await sendBatch("b1", "study", [file("notes.txt", "text/plain"), file("one.png"), file("clip.gif", "image/gif"), file("clip.mov", "video/quicktime")], 12, (image) => landed.push(image));
    expect(problems).toEqual(["notes.txt isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF.", "clip.mov isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF."]);
    // A GIF is an image this site takes (Dec 26, 2026).
    expect(upload).toHaveBeenCalledTimes(2);
    expect(landed).toHaveLength(2);
  });

  it("takes only as many as the block has room for, the first ones, and says so", async () => {
    upload.mockImplementation(async (_slug: string, sent: File) => stored(sent.name));
    const landed: { name?: string }[] = [];
    const problems = await sendBatch("b1", "study", [file("a.png"), file("b.png"), file("c.png")], 2, (image) => landed.push(image));
    expect(problems).toEqual(["Only 2 of 3 fit: this block is full after that."]);
    expect(landed.map(({ name }) => name)).toEqual(["a.png", "b.png"]);
    expect(await sendBatch("b1", "study", [file("a.png")], 0, () => {})).toEqual(["Only 0 of 1 fit: this block is full after that."]);
  });

  it("carries on past a file the server refused, and gives its reason by name", async () => {
    upload.mockImplementation(async (_slug: string, sent: File) => (sent.name === "big.png" ? "The file is over 20 MB." : stored(sent.name)));
    const landed: { name?: string }[] = [];
    const problems = await sendBatch("b1", "study", [file("big.png"), file("ok.png")], 12, (image) => landed.push(image));
    expect(problems).toEqual(["big.png: The file is over 20 MB."]);
    expect(landed.map(({ name }) => name)).toEqual(["ok.png"]);
    expect(uploadOf("b1")).toBeUndefined();
  });
});

describe("files in the order a person reads their names", () => {
  it("counts the numbers in a name, and ignores case", () => {
    const names = ["home-10.png", "Home-3.png", "home-2.png", "about.png"].map((name) => ({ name }));
    expect(names.sort(byName).map(({ name }) => name)).toEqual(["about.png", "home-2.png", "Home-3.png", "home-10.png"]);
  });
});
