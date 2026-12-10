import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCaseStudy } from "../repo";
import { parseCaseStudy, type CaseStudy } from "../schema";

vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
const { checkForPublish } = await import("../publish-checks");

const SHA = "a".repeat(40);
const copy = (slug: string): CaseStudy => structuredClone(getCaseStudy(slug)!);
const indexOf = (doc: CaseStudy, type: string) => doc.content.findIndex((b) => b.type === type);

beforeEach(() => {
  // No network: the fake knows videos 201476928 and 76979871 only.
  vi.stubEnv("VIMEO_OEMBED_FAKE", "1");
  vi.stubEnv("VERCEL_ENV", "");
});

describe("checkForPublish", () => {
  it("passes a published sample, video included, and hands back the doc without the draft's baseSha", async () => {
    const draft = { ...copy("sample-field-notes"), baseSha: SHA };
    const result = await checkForPublish(draft);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.doc).not.toHaveProperty("baseSha");
  });

  it("names every block that fails the strict bar: alt text, title, an empty link", async () => {
    const doc = copy("sample-clinic-scheduling");
    doc.root.props.title = "  ";
    const at = indexOf(doc, "Image");
    const image = doc.content[at] as Extract<CaseStudy["content"][number], { type: "Image" }>;
    image.props.image.alt = "";
    doc.content.push({
      type: "RichText",
      props: {
        id: "rt-link",
        doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "" } }] }] }] },
      },
    });
    const result = await checkForPublish(doc);
    expect(result.ok).toBe(false);
    const problems = result.ok ? [] : result.problems;
    expect(problems).toContain("root.props.title is required");
    expect(problems).toContain(`content[${at}] Image ${image.props.id}: image.alt is required`);
    expect(problems.find((p) => p.includes("rt-link"))).toMatch(/^content\[\d+\] RichText rt-link: .*href is an empty link$/);
  });

  it("checks videos in zones too", async () => {
    const doc = copy("sample-field-notes");
    const video = structuredClone(doc.content[indexOf(doc, "Video")]) as Extract<CaseStudy["content"][number], { type: "Video" }>;
    Object.assign(video.props, { id: "zoned-video", vimeoUrl: "https://vimeo.com/222", videoId: "222", hash: "" });
    doc.zones = { "cols-1:left": [video] };
    const result = await checkForPublish(doc);
    expect(result.ok ? [] : result.problems).toEqual([
      "zones.cols-1:left[0] Video zoned-video: vimeoUrl: No public Vimeo video has that link. Check it, or make the video public.",
    ]);
  });

  it("the publish schema itself refuses a baseSha, so one can never be parsed as published", () => {
    const doc = { ...copy("sample-clinic-scheduling"), baseSha: SHA };
    expect(() => parseCaseStudy(doc, { mode: "publish", source: "x" })).toThrow("baseSha");
    expect(parseCaseStudy(doc, { mode: "draft", source: "x" })).toHaveProperty("baseSha", SHA);
  });

  it("refuses a /media/ path that isn't one of this study's uploads, since publish wouldn't copy it", async () => {
    const doc = copy("sample-clinic-scheduling");
    const ours = `/media/${doc.slug}/${"a".repeat(24)}.webp`;
    doc.root.props.cover.src = ours;
    // Used twice: said once.
    doc.root.props.seo.ogImage = { ...doc.root.props.cover, src: "/media/other-study/" + "b".repeat(24) + ".webp" };
    doc.root.props.cover.src = doc.root.props.seo.ogImage.src;
    doc.root.props.cover = { ...doc.root.props.cover };
    doc.content.push({ type: "Image", props: { id: "ours", image: { ...doc.root.props.cover, src: ours }, size: "inline" } });
    const at = indexOf(doc, "Image");
    (doc.content[at] as Extract<CaseStudy["content"][number], { type: "Image" }>).props.image.src = `/media/${doc.slug}/photo.jpg`;
    const result = await checkForPublish(doc);
    expect(result.ok ? [] : result.problems).toEqual([
      `root: /media/other-study/${"b".repeat(24)}.webp isn't an image uploaded to this case study. Upload it here again.`,
      `content[${at}] Image img-detail: /media/${doc.slug}/photo.jpg isn't an image uploaded to this case study. Upload it here again.`,
    ]);
  });

  it("refuses a video Vimeo no longer resolves, naming the block", async () => {
    const doc = copy("sample-field-notes");
    const at = indexOf(doc, "Video");
    const video = doc.content[at] as Extract<CaseStudy["content"][number], { type: "Video" }>;
    Object.assign(video.props, { vimeoUrl: "https://vimeo.com/111", videoId: "111", hash: "" });
    const result = await checkForPublish(doc);
    expect(result).toEqual({
      ok: false,
      problems: [`content[${at}] Video ${video.props.id}: vimeoUrl: No public Vimeo video has that link. Check it, or make the video public.`],
    });
  });
});
