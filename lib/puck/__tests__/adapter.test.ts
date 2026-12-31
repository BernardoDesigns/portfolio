import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { renderCaseStudy } from "../adapter";

const ROOT = path.resolve(__dirname, "../../..");

const page = (slug: string) => {
  const study = getPublicCaseStudy(slug);
  if (!study) throw new Error(`no public case study ${slug}`);
  // Class attributes are the site lane's styling hooks (S5 on); these tests check structure and order only.
  return renderToStaticMarkup(renderCaseStudy(study)).replace(/ class="[^"]*"/g, "");
};

/** Every .ts and .tsx file in the repo that is ours to write: no dependencies, build output or tooling folders. */
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return /^(node_modules|\.next|\.git|\.atelier|\.claude)$/.test(entry.name) ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("the Puck adapter", () => {
  // Static, side-effect and dynamic imports, and require. Test files are skipped: they hold these lines as sample strings.
  const PUCK_IMPORT = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*["']@puckeditor\/core/;

  it("the guard catches every import form", () => {
    for (const line of [
      'import { Render } from "@puckeditor/core/rsc";',
      'import "@puckeditor/core/puck.css";',
      'const m = await import("@puckeditor/core");',
      'const m = require("@puckeditor/core");',
      'export { Render } from "@puckeditor/core";',
    ]) {
      expect(line).toMatch(PUCK_IMPORT);
    }
  });

  // The chrome (the one bar around Puck's canvas) and the block frames are part of the editor's client mount: only
  // editor.tsx and chrome.tsx import them. history.tsx is the session's steps, read and set through Puck's own history.
  it("is, with the editor's client mount, the only file that imports @puckeditor/core", () => {
    const importers = sourceFiles(ROOT)
      .filter((file) => !/__tests__|\.test\./.test(file) && PUCK_IMPORT.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(ROOT, file))
      .sort();
    expect(importers).toEqual(["lib/puck/adapter.ts", "lib/puck/chrome.tsx", "lib/puck/editor.tsx", "lib/puck/frames.tsx", "lib/puck/history.tsx", "lib/puck/image-edit.tsx", "lib/puck/settings.tsx", "lib/puck/slide-files.tsx"]);
  });

  it("has three client components in components/blocks: Video, which needs a click and the motion query, MakeRun, which needs a click, and WidgetFrame, which listens to its widget", () => {
    const files = sourceFiles(path.join(ROOT, "components/blocks"));
    // The site lane owns this folder from S5 and may add files; only the client-component rule is pinned here.
    const clients = files.filter((file) => /^["']use client["']/.test(fs.readFileSync(file, "utf8")));
    expect(clients.map((file) => path.basename(file))).toEqual(["MakeRun.tsx", "Video.tsx", "WidgetFrame.tsx"]);
  });
});

describe("a rendered case study", () => {
  it("shows the header, then every block in JSON order (eyebrow and anchor present)", () => {
    const html = page("sample-clinic-scheduling");
    // The header's words come from the file, which a publish rewrites (the hand checks do), so they're read, not pinned.
    const { title, client, role, summary } = getPublicCaseStudy("sample-clinic-scheduling")!.root.props;

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<h1 style="--headline-fit:[\\d.]+">${title}</h1>`));
    // The eyebrow: client and role, in that order.
    expect(html).toContain(`<span>${client}</span> <span aria-hidden="true">·</span> <span>${role}</span></div>`);
    expect(html).toContain(JSON.stringify(summary).match(/"text":"([^"]+)"/)![1]);
    // The stored cover is not drawn (Bernardo, Dec 25, 2026).
    expect(html).not.toContain("clinic-cover.png");
    expect(html).toContain('<div id="problem" data-start="2" data-span="10"><p>The problem</p><h2>Front desks were booking by memory</h2></div>');

    const order = ["<h1", "The problem", "Sample copy.", "<h3>What we heard</h3>", "Placeholder pull quote"].map((s) => html.indexOf(s));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("draws the hero metrics after the cover, and nothing when there are none", () => {
    const study = structuredClone(getPublicCaseStudy("sample-clinic-scheduling")!);
    delete study.root.props.metrics;
    const header = (html: string) => html.slice(0, html.indexOf("</header>"));
    expect(header(renderToStaticMarkup(renderCaseStudy(study)))).not.toContain("<dl");

    study.root.props.metrics = [
      { value: "3.18x", label: "More efficient research" },
      { value: "$650M", label: "Acquisition" },
    ];
    const html = header(renderToStaticMarkup(renderCaseStudy(study)).replace(/ class="[^"]*"/g, ""));
    expect(html).toContain("<dl><div><dt>More efficient research</dt><dd>3.18<span>x</span></dd></div><div><dt>Acquisition</dt><dd>$650<span>M</span></dd></div></dl>");
    expect(html.indexOf("<img")).toBeLessThan(html.indexOf("<dl"));
  });

  it("leaves out the eyebrow element and the id when they are absent", () => {
    const html = page("sample-field-notes");

    expect(html).toContain('<div data-start="2" data-span="10"><h2>The capture flow in motion</h2></div>');
    expect(html).not.toContain("id=");
    expect(html.indexOf("The capture flow in motion")).toBeLessThan(html.indexOf("<h2>Outcome</h2>"));
  });

  it("renders the Video block as its facade, after the heading that introduces it", () => {
    const notes = page("sample-field-notes");
    expect(notes).toContain('<img src="/samples/notes-video-poster.png" alt="" width="1280" height="720"');
    // Meaning, not markup: the site lane draws the button's glyph and boxes poster + button together.
    const plain = notes.replace(/<svg[\s\S]*?<\/svg>/g, "");
    expect(plain).toMatch(/<button type="button">Play video<\/button>(<\/div>)?<figcaption>Sample video\./);
    expect(notes.indexOf("The capture flow in motion")).toBeLessThan(notes.indexOf("Play video"));
  });

  it("renders every other block type in JSON order", () => {
    const clinic = page("sample-clinic-scheduling");
    const clinicOrder = ["</header>", "Placeholder pull quote", "clinic-detail.png", "clinic-flow-1.png", "clinic-flow-2.png", "<hr style=", "<blockquote><p>Placeholder quote:"];
    const notes = page("sample-field-notes");
    const notesOrder = ["The capture flow in motion", '<div aria-hidden="true" style="--spacer-height:', "notes-before.png", "notes-after.png", "<h2>Outcome</h2>"];

    for (const [html, order] of [[clinic, clinicOrder], [notes, notesOrder]] as const) {
      const at = order.map((s) => html.indexOf(s));
      expect(at).not.toContain(-1);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });

  it("loads every block image lazily", () => {
    const html = page("sample-clinic-scheduling");
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs).toHaveLength(4);
    for (const img of imgs) expect(img).toContain('loading="lazy"');
    // The content's own size, not a default: clinic-detail is the only 1600 x 900 image in the sample.
    expect(imgs[0]).toContain('src="/samples/clinic-detail.png" alt="Warm beige gradient standing in for a booking screen" width="1600" height="900"');
  });

  // Allowed: sizes handed to the stylesheet as custom properties, set on the server so the public page needs no
  // script. The headline's measured fit, and the room a divider, a spacer or an embed was given by its corner points.
  it.each(["sample-clinic-scheduling", "sample-field-notes"])("puts no inline style attribute on %s but a size or a place for the stylesheet", (slug) => {
    const html = page(slug)
      .replace(/<h1 style="--headline-fit:[\d.]+">/, "<h1>")
      .replace(/ style="--(divider-space|spacer-height):\d+px"/g, "")
      .replace(/ style="--embed-aspect:[\d.]+"/g, "")
      // The header anchor's lines: where each lies, when it is drawn, and where it starts and stops across the window.
      .replace(/ style="--at:-?\d+;--step:\d+;--from:\d+(?:\.\d)?;--to:\d+(?:\.\d)?"/g, "");
    expect(html).not.toMatch(/\sstyle=/);
  });
});
