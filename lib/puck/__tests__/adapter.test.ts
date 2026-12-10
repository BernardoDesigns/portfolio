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
  return renderToStaticMarkup(renderCaseStudy(study));
};

/** Every .ts and .tsx file in the repo that is ours to write: no dependencies, build output or tooling folders. */
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return /^(node_modules|\.next|\.git|\.atelier)$/.test(entry.name) ? [] : sourceFiles(full);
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

  it("is the only file that imports @puckeditor/core", () => {
    const importers = sourceFiles(ROOT)
      .filter((file) => !/__tests__|\.test\./.test(file) && PUCK_IMPORT.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(ROOT, file));
    expect(importers).toEqual(["lib/puck/adapter.ts"]);
  });

  it("has no client components in components/blocks", () => {
    const files = sourceFiles(path.join(ROOT, "components/blocks"));
    expect(files.map((file) => path.basename(file)).sort()).toEqual(["RichText.tsx", "SectionHeading.tsx"]);
    for (const file of files) expect(fs.readFileSync(file, "utf8")).not.toMatch(/["']use client["']/);
  });
});

describe("a rendered case study", () => {
  it("shows the header, then every block in JSON order (eyebrow and anchor present)", () => {
    const html = page("sample-clinic-scheduling");

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("<h1>Sample: Rethinking clinic scheduling</h1>");
    expect(html).toContain("<dd>Sample Clinic Group</dd>");
    expect(html).toContain("<dd>Lead Product Designer</dd>");
    expect(html).toContain("<dd>2025</dd>");
    expect(html).toContain("Placeholder case study. It exists so every launch block");
    expect(html).toContain('<img src="/samples/clinic-cover.png" alt="Soft blue gradient standing in for a cover image"');
    expect(html).toContain('<div id="problem"><p>The problem</p><h2>Front desks were booking by memory</h2></div>');

    const order = ["<h1>", "The problem", "Sample copy.", "<h3>What we heard</h3>", "Placeholder pull quote"].map((s) => html.indexOf(s));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("leaves out the eyebrow element and the id when they are absent", () => {
    const html = page("sample-field-notes");

    expect(html).toContain("<div><h2>The capture flow in motion</h2></div>");
    expect(html).not.toContain("id=");
    expect(html.indexOf("The capture flow in motion")).toBeLessThan(html.indexOf("<h2>Outcome</h2>"));
  });

  it("renders nothing for a block that is not in the config yet", () => {
    const clinic = page("sample-clinic-scheduling");
    expect(clinic).not.toContain("Placeholder for the new booking screen.");
    expect(clinic).not.toContain("clinic-flow-1.png");
    expect(clinic).not.toContain("Placeholder quote:");
    expect(clinic).not.toContain("double bookings in the pilot month");

    const notes = page("sample-field-notes");
    expect(notes).not.toContain("Sample video.");
    expect(notes).not.toContain("notes-before.png");
  });

  it.each(["sample-clinic-scheduling", "sample-field-notes"])("puts no class or style attribute on %s", (slug) => {
    expect(page(slug)).not.toMatch(/\s(class|style)=/);
  });
});
