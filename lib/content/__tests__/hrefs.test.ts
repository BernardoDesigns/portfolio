import { describe, expect, it } from "vitest";
import sample from "../../../content/case-studies/sample-clinic-scheduling.json";
import { parseCaseStudy } from "../schema";
import { isSafeHref } from "../urls";

describe("isSafeHref", () => {
  it("takes http(s), mailto and site paths, and nothing that runs or leaves by another scheme", () => {
    for (const ok of ["https://example.com", "http://example.com/a", "mailto:a@b.co", "/work", "/work/atelier"]) {
      expect(isSafeHref(ok), ok).toBe(true);
    }
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "work", "ftp://x.com", ""]) {
      expect(isSafeHref(bad), bad).toBe(false);
    }
  });
});

describe("a link mark in a draft", () => {
  // A real sample with its summary swapped for one linked word.
  const draft = (href: string) => ({
    ...sample,
    root: {
      ...sample.root,
      props: {
        ...sample.root.props,
        summary: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a", marks: [{ type: "link", attrs: { href } }] }] }] },
      },
    },
  });
  const parse = (href: string) => () => parseCaseStudy(draft(href), { mode: "draft", source: "test" });

  it("saves with a site path, saves while still empty, and refuses a script", () => {
    expect(parse("/work")).not.toThrow();
    expect(parse("")).not.toThrow();
    expect(parse("javascript:alert(1)")).toThrow(/http, https or mailto URL, or a path on this site/);
  });
});
