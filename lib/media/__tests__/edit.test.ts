import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { applyRecipe, isEmptyRecipe, lightOf, recipeSchema } from "../edit";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.value ? { value: cookie.value } : undefined),
  }),
}));
const { POST: upload } = await import("@/app/api/edit/media/route");
const { POST: edit } = await import("@/app/api/edit/media/edit/route");
const { issueSession } = await import("../../auth/tokens");

// A 400 × 200 image: left half black, right half white, so crops and light read as plain numbers.
const halves = () =>
  sharp({
    create: { width: 400, height: 200, channels: 3, background: "#ffffff" },
  })
    .composite([
      {
        input: {
          create: {
            width: 200,
            height: 200,
            channels: 3,
            background: "#000000",
          },
        },
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer();
const grey = (value: number) =>
  sharp({
    create: {
      width: 8,
      height: 8,
      channels: 3,
      background: { r: value, g: value, b: value },
    },
  })
    .png()
    .toBuffer();
const pixel = async (bytes: Buffer, x = 0, y = 0) => {
  const { data, info } = await sharp(bytes)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (y * info.width + x) * info.channels;
  return [data[at], data[at + 1], data[at + 2]];
};

describe("recipe", () => {
  it("takes the six sliders at -100 to 100, a quarter turn, a flip and a crop inside the image", () => {
    expect(
      recipeSchema.safeParse({
        crop: { x: 0.1, y: 0, w: 0.5, h: 1 },
        rotate: 90,
        flip: true,
        adjust: { contrast: 40, black: -100 },
      }).success,
    ).toBe(true);
    expect(recipeSchema.safeParse({ adjust: { contrast: 101 } }).success).toBe(
      false,
    );
    expect(recipeSchema.safeParse({ adjust: { sharpness: 10 } }).success).toBe(
      false,
    );
    expect(recipeSchema.safeParse({ rotate: 45 }).success).toBe(false);
    expect(
      recipeSchema.safeParse({ crop: { x: 0.6, y: 0, w: 0.5, h: 1 } }).success,
    ).toBe(false);
  });

  it("knows a recipe that changes nothing", () => {
    expect(isEmptyRecipe({})).toBe(true);
    expect(
      isEmptyRecipe({
        crop: { x: 0, y: 0, w: 1, h: 1 },
        rotate: 0,
        adjust: { brightness: 0 },
      }),
    ).toBe(true);
    expect(isEmptyRecipe({ adjust: { warmth: 1 } })).toBe(false);
  });

  it("leaves mid grey where it is under contrast, and every slider at 0 is no change", () => {
    expect(lightOf({})).toMatchObject({
      slope: 1,
      offset: 0,
      brightness: 1,
      saturation: 1,
    });
    const { slope, offset } = lightOf({ contrast: 60 });
    expect(slope * 128 + offset).toBeCloseTo(128);
    expect(slope).toBeGreaterThan(1);
  });
});

describe("applyRecipe", () => {
  it("crops in fractions of the image", async () => {
    const out = await applyRecipe(await halves(), {
      crop: { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    });
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([200, 100]);
    expect(await pixel(out)).toEqual([255, 255, 255]);
  });

  it("turns before it crops, so the crop is of the turned image", async () => {
    const out = await applyRecipe(await halves(), {
      rotate: 90,
      crop: { x: 0, y: 0, w: 1, h: 0.5 },
    });
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([200, 200]);
    // A quarter turn clockwise puts the black left half on top.
    expect(await pixel(out, 100, 100)).toEqual([0, 0, 0]);
  });

  it("flips left to right", async () => {
    expect(
      await pixel(await applyRecipe(await halves(), { flip: true })),
    ).toEqual([255, 255, 255]);
  });

  it("crushes shadows with black level and lifts them below 0", async () => {
    const [crushed] = await pixel(
      await applyRecipe(await grey(20), { adjust: { black: 100 } }),
    );
    const [lifted] = await pixel(
      await applyRecipe(await grey(0), { adjust: { black: -100 } }),
    );
    expect(crushed).toBe(0);
    expect(lifted).toBeGreaterThanOrEqual(45);
  });

  it("brightens with brightness and exposure, and warms reds over blues", async () => {
    const [bright] = await pixel(
      await applyRecipe(await grey(100), { adjust: { brightness: 50 } }),
    );
    const [exposed] = await pixel(
      await applyRecipe(await grey(100), { adjust: { exposure: 100 } }),
    );
    const [r, , b] = await pixel(
      await applyRecipe(await grey(128), { adjust: { warmth: 100 } }),
    );
    expect(bright).toBeGreaterThan(100);
    expect(exposed).toBeGreaterThan(180);
    expect(r).toBeGreaterThan(b);
  });
});

describe("POST /api/edit/media/edit", () => {
  let dir: string;
  beforeEach(async () => {
    vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
    vi.stubEnv("STORE", "fs");
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "media-edit-"));
    vi.stubEnv("STORE_FS_MEDIA_DIR", dir);
    cookie.value = issueSession();
  });

  const send = (body: unknown) =>
    edit(
      new Request("http://localhost/api/edit/media/edit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const uploaded = async () => {
    const form = new FormData();
    form.set("slug", "sample-field-notes");
    form.set("file", new Blob([await halves()], { type: "image/png" }));
    const answer = await (
      await upload(
        new Request("http://localhost/api/edit/media", {
          method: "POST",
          body: form,
        }),
      )
    ).json();
    return answer.src.split("/").pop() as string;
  };

  it("bakes the recipe into a new base with its copies, and keeps the source", async () => {
    const source = await uploaded();
    const response = await send({
      slug: "sample-field-notes",
      source,
      recipe: { crop: { x: 0.5, y: 0, w: 0.5, h: 1 } },
    });
    const answer = await response.json();
    expect(answer).toEqual({
      src: expect.stringMatching(
        /^\/media\/sample-field-notes\/[0-9a-f]{24}\.webp$/,
      ),
      width: 200,
      height: 200,
    });
    const name = answer.src.split("/").pop();
    expect(name).not.toBe(source);
    const files = await fs.readdir(path.join(dir, "sample-field-notes"));
    expect(files).toEqual(
      expect.arrayContaining([source, name, name.replace(".webp", ".avif")]),
    );
  });

  it("answers the source itself for an empty recipe", async () => {
    const source = await uploaded();
    const answer = await (
      await send({ slug: "sample-field-notes", source, recipe: {} })
    ).json();
    expect(answer).toEqual({
      src: `/media/sample-field-notes/${source}`,
      width: 400,
      height: 200,
    });
  });

  it("refuses a source that isn't the study's, a bad recipe, and a signed-out editor", async () => {
    expect(
      (
        await send({
          slug: "sample-field-notes",
          source: "../secrets.webp",
          recipe: {},
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await send({
          slug: "sample-field-notes",
          source: "originals/other-study/x.png",
          recipe: {},
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await send({
          slug: "sample-field-notes",
          source: await uploaded(),
          recipe: { rotate: 45 },
        })
      ).status,
    ).toBe(400);
    expect(
      (await send({ slug: "Not A Slug", source: "a.webp", recipe: {} })).status,
    ).toBe(400);
    cookie.value = undefined;
    expect(
      (await send({ slug: "sample-field-notes", source: "a.webp", recipe: {} }))
        .status,
    ).toBe(401);
  });
});
