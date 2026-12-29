import fs from "node:fs";
import path from "node:path";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BeforeAfter } from "../../../components/blocks/BeforeAfter";
import { Divider } from "../../../components/blocks/Divider";
import { Image } from "../../../components/blocks/Image";
import { Spacer } from "../../../components/blocks/Spacer";
import { parseCaseStudy, type BlockProps, type BlockType, type CaseStudy } from "../../content/schema";

// Class attributes are the site lane's styling hooks (S5 on); these tests check structure only. So is the magnifier, the
// button that opens a public image or slide show larger: tests/site/lightbox.test.ts checks where it is and is not.
const html = <P extends object>(component: FunctionComponent<P>, props: P) =>
  renderToStaticMarkup(createElement(component, props))
    .replace(/ class="[^"]*"/g, "")
    .replace(/<button type="button" aria-label="See this (?:image|slide show) larger">.*?<\/button>/g, "");

const shot = (name: string) => ({ src: `/samples/${name}.png`, alt: `Alt for ${name}`, width: 1200, height: 800 });
const img = (name: string) =>
  `<img src="/samples/${name}.png" alt="Alt for ${name}" width="1200" height="800" loading="lazy" decoding="async"/>`;

describe("the bare blocks", () => {
  it("Image is a figure with real size, alt and lazy loading, and a caption only when there is one", () => {
    expect(html(Image, { id: "i", image: shot("a"), caption: "Cap", size: "wide" })).toBe(
      `<figure>${img("a")}<figcaption>Cap</figcaption></figure>`,
    );
    expect(html(Image, { id: "i", image: shot("a"), size: "full" })).toBe(`<figure>${img("a")}</figure>`);
  });

  it("BeforeAfter shows both images with their labels, before first (site owns the slider from S6)", () => {
    const props = { id: "b", before: shot("old"), after: shot("new"), labels: { before: "Before", after: "After" }, startPosition: 50 };
    const out = html(BeforeAfter, props);
    expect(out.indexOf(img("old"))).toBeGreaterThanOrEqual(0);
    expect(out.indexOf(img("new"))).toBeGreaterThan(out.indexOf(img("old")));
    expect(out.replace(/<[^>]+>/g, "")).toMatch(/Before[\s\S]*After/);
    expect(html(BeforeAfter, { ...props, labels: { before: "", after: "After" } }).replace(/<[^>]+>/g, "")).not.toContain("Before");
  });

  it("Divider is an hr and Spacer an aria-hidden div, each carrying only its size", () => {
    expect(html(Divider, { id: "d", space: 96 })).toBe('<hr style="--divider-space:96px"/>');
    expect(html(Spacer, { id: "s", height: 24 })).toBe('<div aria-hidden="true" style="--spacer-height:24px"></div>');
  });
});

describe("media in a case study", () => {
  const file = path.resolve(__dirname, "../../../content/case-studies/sample-clinic-scheduling.json");
  const sample = (): CaseStudy => JSON.parse(fs.readFileSync(file, "utf8"));
  const parse = (doc: unknown) => () => parseCaseStudy(doc, { mode: "publish", source: "test.json" });
  const block = <T extends BlockType>(doc: CaseStudy, type: T) => doc.content.find((b) => b.type === type)!.props as BlockProps<T>;

  it.each(["javascript:alert(1)", "data:image/png;base64,AAAA", "http://example.com/a.png", "//example.com/a.png"])(
    "fails the publish parse, which runs before every render, with src %s",
    (src) => {
      const image = sample();
      block(image, "Image").image.src = src;
      expect(parse(image)).toThrow("must be an https URL or a site path");

    },
  );

  it("publishes an image with no alt text, and keeps an uploaded file's name", () => {
    const doc = sample();
    block(doc, "Image").image.alt = "";
    block(doc, "Image").image.name = "wall study.png";
    expect(parse(doc)).not.toThrow();
  });

  it("accepts an https URL next to the sample's site paths", () => {
    const doc = sample();
    block(doc, "Image").image.src = "https://cdn.example.com/a.png";
    expect(parse(doc)).not.toThrow();
  });
});
