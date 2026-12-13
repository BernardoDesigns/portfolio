import fs from "node:fs";
import path from "node:path";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BeforeAfter } from "../../../components/blocks/BeforeAfter";
import { Divider } from "../../../components/blocks/Divider";
import { Gallery } from "../../../components/blocks/Gallery";
import { Image } from "../../../components/blocks/Image";
import { Metrics } from "../../../components/blocks/Metrics";
import { Quote } from "../../../components/blocks/Quote";
import { Spacer } from "../../../components/blocks/Spacer";
import { parseCaseStudy, type BlockProps, type BlockType, type CaseStudy } from "../../content/schema";
import { puckConfig } from "../config";

// Class attributes are the site lane's styling hooks (S5 on); these tests check structure only.
const html = <P extends object>(component: FunctionComponent<P>, props: P) =>
  renderToStaticMarkup(createElement(component, props)).replace(/ class="[^"]*"/g, "");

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

  it("Gallery is a list with one item per image, in order", () => {
    expect(html(Gallery, { id: "g", layout: "grid", columns: 2, images: [shot("a"), shot("b")] })).toBe(
      `<ul><li>${img("a")}</li><li>${img("b")}</li></ul>`,
    );
  });

  it("BeforeAfter shows both images with their labels, before first (site owns the slider from S6)", () => {
    const props = { id: "b", before: shot("old"), after: shot("new"), labels: { before: "Before", after: "After" }, startPosition: 50 };
    const out = html(BeforeAfter, props);
    expect(out.indexOf(img("old"))).toBeGreaterThanOrEqual(0);
    expect(out.indexOf(img("new"))).toBeGreaterThan(out.indexOf(img("old")));
    expect(out.replace(/<[^>]+>/g, "")).toMatch(/Before[\s\S]*After/);
    expect(html(BeforeAfter, { ...props, labels: { before: "", after: "After" } }).replace(/<[^>]+>/g, "")).not.toContain("Before");
  });

  it("Quote is a blockquote with the attribution and role in a figcaption", () => {
    expect(html(Quote, { id: "q", text: "Said it.", attribution: "Ana", role: "Lead" })).toBe(
      "<figure><blockquote><p>Said it.</p></blockquote><figcaption>Ana, Lead</figcaption></figure>",
    );
    expect(html(Quote, { id: "q", text: "Said it.", attribution: "Ana" })).toContain("<figcaption>Ana</figcaption>");
    expect(html(Quote, { id: "q", text: "Said it.", attribution: "  ", role: "Lead" })).toContain("<figcaption>Lead</figcaption>");
    expect(html(Quote, { id: "q", text: "Said it." })).toBe("<figure><blockquote><p>Said it.</p></blockquote></figure>");
  });

  it("Metrics is a description list: label as term, value as description", () => {
    const items = [{ value: "0", label: "Double bookings" }, { value: "2 min", label: "To reschedule" }];
    expect(html(Metrics, { id: "m", items })).toBe(
      "<dl><div><dt>Double bookings</dt><dd>0</dd></div><div><dt>To reschedule</dt><dd>2 min</dd></div></dl>",
    );
  });

  it("Metrics in the config puts the method footnote under the list, bare, and nothing when there's none", () => {
    const render = puckConfig.components.Metrics.render as unknown as FunctionComponent<BlockProps<"Metrics">>;
    const items = [{ value: "0", label: "Double bookings" }];
    const list = "<dl><div><dt>Double bookings</dt><dd>0</dd></div></dl>";
    expect(html(render, { id: "m", items, method: "Measured over 6 weeks." })).toBe(
      `${list}<p><small>Measured over 6 weeks.</small></p>`,
    );
    expect(html(render, { id: "m", items })).toBe(list);
    expect(html(render, { id: "m", items, method: "" })).toBe(list);
  });

  it("Divider is an hr and Spacer an aria-hidden div, whatever the size", () => {
    expect(html(Divider, { id: "d", size: "lg" })).toBe("<hr/>");
    expect(html(Spacer, { id: "s", size: "sm" })).toBe('<div aria-hidden="true"></div>');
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

      const gallery = sample();
      block(gallery, "Gallery").images[1].src = src;
      expect(parse(gallery)).toThrow("images[1].src must be an https URL or a site path");
    },
  );

  it("publishes an image with no alt text, and keeps an uploaded file's name", () => {
    const doc = sample();
    block(doc, "Gallery").images[0].alt = "";
    block(doc, "Gallery").images[0].name = "wall study.png";
    expect(parse(doc)).not.toThrow();
  });

  it("accepts an https URL next to the sample's site paths", () => {
    const doc = sample();
    block(doc, "Image").image.src = "https://cdn.example.com/a.png";
    expect(parse(doc)).not.toThrow();
  });
});
