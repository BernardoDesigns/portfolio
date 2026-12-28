import { describe, expect, it } from "vitest";
import { ownFile } from "../own-file";

describe("a file from the canvas's window (Bernardo, Dec 28, 2026: slide show uploads refused on the live site)", () => {
  it("is handed on as it is when it is this window's own", () => {
    const file = new File(["abc"], "a.png", { type: "image/png" });
    expect(ownFile(file)).toBe(file);
  });

  it("is wrapped as this window's File when it is another window's, with its bytes, name, type and date", async () => {
    // Another realm's File class, as an iframe has: the same file fails `instanceof` against it.
    class Mine extends File {}
    const theirs = new File([new Uint8Array([137, 80, 78, 71])], "Screenshot 8.18.07\u202fPM.png", { type: "image/png", lastModified: 1234 });
    expect(theirs instanceof Mine).toBe(false);
    const own = ownFile(theirs, Mine);
    expect(own).toBeInstanceOf(Mine);
    expect(own).not.toBe(theirs);
    expect([own.name, own.type, own.lastModified, own.size]).toEqual([theirs.name, "image/png", 1234, 4]);
    expect([...new Uint8Array(await own.arrayBuffer())]).toEqual([137, 80, 78, 71]);
  });

  it("is what upload sends: the upload brings the file into its own window first", async () => {
    const source = await import("node:fs/promises").then((fs) => fs.readFile(new URL("../media-fields.tsx", import.meta.url), "utf8"));
    const body = source.slice(source.indexOf("export async function upload("));
    expect(body.indexOf("file = ownFile(file);")).toBeGreaterThan(0);
    expect(body.indexOf("file = ownFile(file);")).toBeLessThan(body.indexOf("uploadPresigned("));
  });
});
