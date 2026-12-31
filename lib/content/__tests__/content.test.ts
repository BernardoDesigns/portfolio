import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { migrate } from "../migrations";
import {
  getCaseStudy,
  getLinkableCaseStudy,
  getPublicCaseStudy,
  listLinkableSlugs,
  listPublicCaseStudies,
  listPublicSlugs,
  loadAllCaseStudies,
  offPublic,
} from "../repo";
import { caseStudyDraftSchema, parseCaseStudy, withVisibility } from "../schema";

const ROOT = path.resolve(__dirname, "../../..");
const SAMPLES_DIR = path.join(ROOT, "content/case-studies");
const EMBEDDED_MEDIA = /data:[a-z]+\/[a-z0-9.+-]+[;,]|;base64,/i;
const DRAFT_FIXTURE =path.join(ROOT, "e2e/fixtures/drafts/sample-draft.json");
const LAUNCH_BLOCKS = [
  "SectionHeading",
  "RichText",
  "Image",
  "Video",
  "BeforeAfter",
  "Divider",
  "Spacer",
];

const sampleFiles = fs.readdirSync(SAMPLES_DIR).filter((f) => f.endsWith(".json"));
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));
const clinic = () => readJson(path.join(SAMPLES_DIR, "sample-clinic-scheduling.json"));

/** parseCaseStudy's error message, or "" when it parses. */
function problems(raw: unknown, mode: "draft" | "publish" = "publish"): string {
  try {
    parseCaseStudy(raw, { mode, source: "test.json" });
    return "";
  } catch (error) {
    return (error as Error).message;
  }
}

describe("samples (valid published)", () => {
  it.each(sampleFiles)("%s passes the publish schema", (file) => {
    expect(problems(readJson(path.join(SAMPLES_DIR, file)))).toBe("");
  });

  // Real studies live in the same folder and may use blocks added since launch, so this asks for "at least".
  it("together use every launch block", () => {
    const used = new Set(
      sampleFiles.flatMap((f) => readJson(path.join(SAMPLES_DIR, f)).content.map((b: { type: string }) => b.type)),
    );
    expect([...used]).toEqual(expect.arrayContaining(LAUNCH_BLOCKS));
  });

  // A data: address or a base64 payload, not the words: a published sentence may say "synthetic data: same themes"
  // (Priority Map, Dec 30, 2026, which the looser pattern read as embedded media).
  it("never embed media (no data: URLs or base64)", () => {
    for (const file of sampleFiles) {
      expect(fs.readFileSync(path.join(SAMPLES_DIR, file), "utf8")).not.toMatch(EMBEDDED_MEDIA);
    }
    expect('"src": "data:image/png;base64,iVBOR"').toMatch(EMBEDDED_MEDIA);
    expect('"src": "data:text/html,<p>"').toMatch(EMBEDDED_MEDIA);
    expect('"href": "DATA:application/pdf;base64,JVBERi0"').toMatch(EMBEDDED_MEDIA);
    expect("the real data into synthetic data: same themes").not.toMatch(EMBEDDED_MEDIA);
  });
});

describe("draft fixture (valid draft)", () => {
  it("passes the draft schema", () => {
    expect(caseStudyDraftSchema.safeParse(readJson(DRAFT_FIXTURE)).success).toBe(true);
  });

  it("passes the publish schema too: its empty alt is allowed", () => {
    expect(problems(readJson(DRAFT_FIXTURE))).toBe("");
  });
});

describe("invalid block", () => {
  it("names the file, block index, type, id and field", () => {
    const doc = clinic();
    doc.content[3].props.image.src = "";
    expect(problems(doc)).toContain("test.json content[3] Image gal-flow-1: image.src");
  });

  it("rejects an unknown block type", () => {
    const doc = clinic();
    doc.content[0].type = "Carousel";
    expect(problems(doc)).toMatch(/^test\.json content\[0\] Carousel sh-problem: type/);
  });

  it("rejects HTML in place of Tiptap JSON", () => {
    const doc = clinic();
    doc.content[1].props.doc = "<p>Hello</p>";
    expect(problems(doc)).toMatch(/content\[1\] RichText rt-problem: doc/);
  });

  it("rejects an unknown rich text node and a level 1 heading", () => {
    const doc = clinic();
    doc.content[1].props.doc.content.push({ type: "table", content: [] });
    doc.content[1].props.doc.content[1].attrs.level = 1;
    const message = problems(doc);
    expect(message).toMatch(/doc\.content\[4\]\.type/);
    expect(message).toMatch(/doc\.content\[1\]: heading level must be 2, 3 or 4/);
  });

  it("rejects duplicate block ids", () => {
    const doc = clinic();
    doc.content[7].props.id = "sh-problem";
    expect(problems(doc)).toBe("test.json content[7] RichText sh-problem: id must be unique in the case study");
  });

  it("still reports a duplicate id when another block is malformed", () => {
    const doc = clinic();
    doc.content[0].type = "Carousel";
    doc.content[7].props.id = "sh-problem";
    const lines = problems(doc).split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe("test.json content[7] RichText sh-problem: id must be unique in the case study");
  });

  it("labels an unknown prop as the block's props, not the document", () => {
    const doc = clinic();
    doc.content[6].props.caption = "x";
    expect(problems(doc)).toMatch(/^test\.json content\[6\] Divider div-1: props: Unrecognized key: "caption"/);
  });

  it("labels a block that isn't an object as the block", () => {
    const doc = clinic();
    doc.content[3] = "<p>x</p>";
    expect(problems(doc)).toMatch(/^test\.json content\[3\] block \(no id\): \(block\): /);
  });

  it("accepts emptied optional fields", () => {
    const doc = clinic();
    doc.content[0].props.anchor = "";
    expect(problems(doc)).toBe("");
  });

  it("rejects embedded media and the blurDataURL field", () => {
    const doc = clinic();
    doc.content[2].props.image.src = "data:image/png;base64,iVBORw0KGgo=";
    doc.content[2].props.image.blurDataURL = "data:image/png;base64,iVBORw0KGgo=";
    const message = problems(doc);
    expect(message).toMatch(/content\[2\] Image img-detail: image\.src must be an https URL or a site path/);
    expect(message).toMatch(/content\[2\] Image img-detail: .*blurDataURL/);
  });

  it("rejects a non-Vimeo video link", () => {
    const doc = readJson(path.join(SAMPLES_DIR, "sample-field-notes.json"));
    doc.content[1].props.vimeoUrl = "https://youtube.com/watch?v=1";
    expect(problems(doc)).toMatch(/content\[1\] Video vid-demo: vimeoUrl must be a vimeo\.com link/);
  });

  it("rejects a video id that doesn't match its link", () => {
    const doc = readJson(path.join(SAMPLES_DIR, "sample-field-notes.json"));
    doc.content[1].props.vimeoUrl = "https://vimeo.com/1";
    expect(problems(doc)).toBe("test.json content[1] Video vid-demo: videoId must match the id in vimeoUrl");
  });
});

describe("drafts are forgiving about unfilled media and links", () => {
  /** The field notes sample with every media slot, video field and link emptied to "". */
  function emptied() {
    const doc = readJson(path.join(SAMPLES_DIR, "sample-field-notes.json"));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a raw fixture edited by hand
    const blocks = doc.content as { type: string; props: Record<string, any> }[];
    const video = blocks.find((b) => b.type === "Video")!.props;
    Object.assign(video, { vimeoUrl: "", videoId: "" });
    video.poster.src = "";
    const ba = blocks.find((b) => b.type === "BeforeAfter")!.props;
    ba.before.src = "";
    doc.root.props.summary.content[0].content[0].marks = [{ type: "link", attrs: { href: "" } }];
    return doc;
  }

  it("saves as a draft", () => {
    expect(problems(emptied(), "draft")).toBe("");
  });

  it("still fails to publish, naming each empty field", () => {
    const message = problems(emptied(), "publish");
    for (const field of ["vimeoUrl", "videoId", "poster.src", "before.src", "href"]) expect(message).toContain(field);
  });

  it("only forgives empty: a bad value still fails the draft", () => {
    const doc = emptied();
    doc.content.find((b: { type: string }) => b.type === "BeforeAfter").props.before.src = "data:image/png;base64,AAAA";
    doc.root.props.summary.content[0].content[0].marks = [{ type: "link", attrs: { href: "javascript:alert(1)" } }];
    const draft = problems(doc, "draft");
    expect(draft).toContain("before.src");
    expect(draft).toContain("href");
    // Same words at both bars: the draft wrapper passes the rule's own message through.
    const publish = problems(doc, "publish");
    for (const line of draft.split("\n").filter((l) => /before\.src|href/.test(l))) expect(publish).toContain(line);
  });
});

describe("retired root fields: promise, hoverLine", () => {
  it("a draft that still holds them reads, without them, at both bars", () => {
    const doc = clinic();
    Object.assign(doc.root.props, { promise: { lead: "Fewer double bookings.", rest: "Less time on the phone." }, hoverLine: "Scheduling" });
    for (const mode of ["draft", "publish"] as const) {
      const read = parseCaseStudy(doc, { mode, source: "test" });
      expect(read.root.props).not.toHaveProperty("promise");
      expect(read.root.props).not.toHaveProperty("hoverLine");
    }
  });
});

describe("hero metrics", () => {
  const withMetrics = (metrics: unknown) => {
    const doc = clinic();
    doc.root.props.metrics = metrics;
    return doc;
  };
  const three = [
    { value: "3.18x", label: "More efficient research" },
    { value: "90K+", label: "New users" },
    { value: "$650M", label: "Acquisition" },
  ];

  it("are optional, and up to 3 pass at both bars", () => {
    expect(problems(clinic())).toBe("");
    expect(problems(withMetrics(three))).toBe("");
    expect(problems(withMetrics(three), "draft")).toBe("");
  });

  it("refuse a fourth", () => {
    expect(problems(withMetrics([...three, { value: "1", label: "One" }]), "draft")).toContain("root.props.metrics");
  });

  it("let a half-typed number save as a draft, but not publish", () => {
    const half = withMetrics([{ value: "", label: "" }]);
    expect(problems(half, "draft")).toBe("");
    expect(problems(half)).toContain("root.props.metrics[0].value is required");
  });
});

type Migrated = { schemaVersion: number; root: { props: Record<string, unknown> }; content: { props: { doc: { content: unknown[] } } }[]; zones: unknown };

describe("migrate on read (unknown version)", () => {
  it("is a no-op at the current version", () => {
    const doc = migrate(clinic());
    const copy = structuredClone(doc);
    expect(migrate(doc)).toBe(doc);
    expect(doc).toEqual(copy);
  });

  it("v1 on: Metrics fill the hero (first 3, unless it has some), Quote becomes text, Gallery becomes images", () => {
    const placement = { start: 3, span: 6 };
    const v1 = {
      schemaVersion: 1,
      root: { props: { title: "T" } },
      content: [
        { type: "Metrics", props: { id: "m1", items: [{ value: "1", label: "One" }, { value: "", label: "" }], method: "Self-reported" } },
        { type: "Quote", props: { id: "q", text: "Said it.", attribution: "Ana", role: "Lead", placement } },
        { type: "Gallery", props: { id: "g", layout: "grid", columns: 2, images: [{ src: "/a.png" }, { src: "/b.png" }], placement } },
      ],
      zones: { "x:y": [{ type: "Metrics", props: { id: "m2", items: [{ value: "2", label: "Two" }, { value: "3", label: "Three" }, { value: "4", label: "Four" }] } }] },
    };
    const v2 = migrate(structuredClone(v1)) as unknown as Migrated;
    expect(v2.schemaVersion).toBe(4);
    expect(v2.root.props.metrics).toEqual([{ value: "1", label: "One" }, { value: "2", label: "Two" }, { value: "3", label: "Three" }]);
    expect(v2.content).toEqual([
      {
        type: "RichText",
        props: {
          id: "q",
          doc: { type: "doc", content: [{ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Said it." }] }] }, { type: "paragraph", content: [{ type: "text", text: "Ana, Lead" }] }] },
          placement,
        },
      },
      { type: "Image", props: { id: "g-1", image: { src: "/a.png" }, size: "inline", placement } },
      { type: "Image", props: { id: "g-2", image: { src: "/b.png" }, size: "inline", placement } },
    ]);
    expect(v2.zones).toEqual({ "x:y": [] });

    const kept = migrate({ ...structuredClone(v1), root: { props: { title: "T", metrics: [{ value: "9", label: "Nine" }] } } }) as unknown as Migrated;
    expect(kept.root.props.metrics).toEqual([{ value: "9", label: "Nine" }]);
    const none = migrate({ schemaVersion: 1, root: { props: {} }, content: [{ type: "Quote", props: { id: "q", text: "Hi" } }] }) as unknown as Migrated;
    expect(none.root.props).not.toHaveProperty("metrics");
    expect(none.content[0].props.doc.content).toHaveLength(1);
  });

  it("v2 to v3: a block with no columns gets its starting ones, hidden study or not; stored columns never move; rows stay rows", () => {
    const kept = { start: 1, span: 12 };
    const block = (type: string, props: object = {}) => ({ type, props: { id: type, ...props } });
    const v2 = (hidden: boolean, content: unknown[]) => ({ schemaVersion: 2, root: { props: { title: "T", hidden } }, content, zones: {} });
    const columns = (doc: unknown) => (doc as { content: { props: { placement?: object } }[] }).content.map((b) => b.props.placement);
    for (const hidden of [false, true]) {
      const doc = migrate(v2(hidden, [
        block("SectionHeading"), block("RichText"), block("Image", { size: "inline" }), block("Image", { size: "wide" }), block("Image", { size: "full" }),
        block("Video"), block("BeforeAfter"), block("Divider"), block("RichText", { placement: kept }),
      ]));
      expect(doc.schemaVersion).toBe(4);
      expect(columns(doc)).toEqual([{ start: 2, span: 10 }, { start: 3, span: 7 }, { start: 3, span: 8 }, { start: 2, span: 10 }, undefined, { start: 2, span: 10 }, { start: 2, span: 10 }, undefined, kept]);
    }
    // A narrow block on the left, then a text: its new columns would start to the right of it and pair them. Left alone.
    expect(columns(migrate(v2(false, [block("Image", { placement: { start: 1, span: 2 } }), block("RichText")])))).toEqual([{ start: 1, span: 2 }, undefined]);
    // A text, then a block kept on the far right: the text's new columns would end before it and pair them. Left alone.
    expect(columns(migrate(v2(false, [block("RichText"), block("RichText", { placement: { start: 11, span: 2 } })])))).toEqual([undefined, { start: 11, span: 2 }]);
  });

  it("refuses a version newer than the site reads", () => {
    expect(problems({ ...clinic(), schemaVersion: 99 })).toBe(
      "test.json: schemaVersion 99 is newer than this site reads (4)",
    );
  });

  it("refuses a missing version", () => {
    const doc = clinic();
    delete doc.schemaVersion;
    expect(problems(doc)).toBe("test.json: schemaVersion is missing or invalid (got nothing)");
  });
});

describe("repo (hidden)", () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

  function contentDir(docs: Record<string, unknown>): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "case-studies-"));
    dirs.push(dir);
    for (const [file, doc] of Object.entries(docs)) {
      fs.writeFileSync(path.join(dir, file), typeof doc === "string" ? doc : JSON.stringify(doc));
    }
    return dir;
  }

  function study(slug: string, order: number, hidden = false) {
    const doc = clinic();
    doc.slug = slug;
    doc.root.props.order = order;
    doc.root.props.hidden = hidden;
    return doc;
  }

  it("reads the repo's own case studies by default", () => {
    expect(loadAllCaseStudies().map((s) => s.slug)).toEqual(expect.arrayContaining(["sample-clinic-scheduling", "sample-field-notes"]));
  });

  it("leaves hidden case studies out of the list and static params, sorted by order", () => {
    const dir = contentDir({
      "late.json": study("late", 3),
      "secret.json": study("secret", 1, true),
      "early.json": study("early", 2),
    });
    expect(listPublicCaseStudies(dir).map((s) => s.slug)).toEqual(["early", "late"]);
    expect(listPublicSlugs(dir)).toEqual(["early", "late"]);
  });

  it("lists in the index's order when site.json keeps one: named slugs first, the rest by their own order", () => {
    const dir = contentDir({
      "late.json": study("late", 3),
      "secret.json": study("secret", 1, true),
      "early.json": study("early", 2),
      "middle.json": study("middle", 1),
    });
    expect(listPublicCaseStudies(dir, ["late", "secret", "gone"]).map((s) => s.slug)).toEqual(["late", "middle", "early"]);
  });

  it("keeps a hidden case study out of the public list, and opens it by its link", () => {
    const dir = contentDir({ "secret.json": study("secret", 1, true), "open.json": study("open", 2) });
    expect(getCaseStudy("secret", dir)?.slug).toBe("secret");
    expect(getPublicCaseStudy("secret", dir)).toBeUndefined();
    expect(getLinkableCaseStudy("secret", dir)?.slug).toBe("secret");
    expect(listLinkableSlugs(dir).sort()).toEqual(["open", "secret"]);
  });

  it("gives an unpublished case study no page, even by its link, until it is shown again", () => {
    const gone = study("gone", 1);
    gone.root.props = withVisibility(gone.root.props, true, true);
    const dir = contentDir({ "gone.json": gone });
    expect(listPublicSlugs(dir)).toEqual([]);
    expect(listLinkableSlugs(dir)).toEqual([]);
    expect(getLinkableCaseStudy("gone", dir)).toBeUndefined();
    expect(getCaseStudy("gone", dir)?.slug).toBe("gone");
    // Shown, then hidden again: the old mark is gone, so the link works.
    const back = withVisibility(withVisibility(gone.root.props, false), true);
    expect(back).toMatchObject({ hidden: true });
    expect(back).not.toHaveProperty("offSite");
  });

  it("keeps the sample-* studies off live production only, where the tests never read them", () => {
    const dir = contentDir({ "sample-a.json": study("sample-a", 1), "real.json": study("real", 2) });
    expect(listPublicCaseStudies(dir).map((s) => s.slug)).toEqual(["sample-a", "real"]);
    const before = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = "production";
    try {
      expect(listPublicCaseStudies(dir).map((s) => s.slug)).toEqual(["real"]);
      expect(getPublicCaseStudy("sample-a", dir)).toBeUndefined();
      expect(getLinkableCaseStudy("sample-a", dir)).toBeUndefined();
      expect(getCaseStudy("sample-a", dir)?.slug).toBe("sample-a");
    } finally {
      if (before === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = before;
    }
    expect(offPublic(study("sample-b", 1), { VERCEL_ENV: "preview" })).toBe(false);
  });

  it("lists every bad file in one error", () => {
    const dir = contentDir({
      "wrong-name.json": study("right-name", 1),
      "broken.json": "{ not json",
    });
    expect(() => loadAllCaseStudies(dir)).toThrow(/broken\.json: not valid JSON[\s\S]*wrong-name\.json slug: must match the file name/);
  });

  it("ignores files that aren't JSON", () => {
    const dir = contentDir({ "a.json": study("a", 1), "notes.txt": "draft ideas" });
    expect(listPublicSlugs(dir)).toEqual(["a"]);
  });
});

describe("promises", () => {
  // Static, dynamic and side-effect imports, and require: `from "x"`, `import "x"`, `import("x")`, `require("x")`.
  const PUCK_IMPORT = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*["'][^"']*puck/i;

  it("the Puck guard catches every import form", () => {
    for (const line of [
      'import { Render } from "@puckeditor/core";',
      'import "@measured/puck/puck.css";',
      'const m = await import("@measured/puck");',
      'const m = require("@puckeditor/core");',
    ]) {
      expect(line).toMatch(PUCK_IMPORT);
    }
  });

  it("nothing under lib/content imports Puck", () => {
    const dir = path.join(ROOT, "lib/content");
    const sources = fs
      .readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"));
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) {
      expect(fs.readFileSync(path.join(dir, file), "utf8"), file).not.toMatch(PUCK_IMPORT);
    }
  });
});
