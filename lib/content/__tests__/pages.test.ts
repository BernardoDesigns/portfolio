import { describe, expect, it } from "vitest";
import { isPageLink, pageLinkFrom, pageName, pageSrc } from "../pages";

describe("any other page an Embed block frames", () => {
  it("takes an https page and frames its own address", () => {
    expect(pageSrc("https://my-project.vercel.app/demo?tab=2#top")).toBe("https://my-project.vercel.app/demo?tab=2#top");
    expect(pageSrc("https://example.com")).toBe("https://example.com/");
    expect(pageName("https://my-project.vercel.app/demo")).toBe("my-project.vercel.app");
  });

  it("turns away http, other schemes, a sign-in, a port, a name with no dot, pasted HTML and Figma's own addresses", () => {
    for (const link of [
      "",
      "http://example.com/",
      "javascript:alert(1)",
      "data:text/html,<p>x</p>",
      "//example.com/x",
      "/edit",
      "https://user:pass@example.com/",
      "https://example.com:8443/",
      "https://localhost/",
      '<iframe src="https://example.com/"></iframe>',
      "https://example.com/a b",
      "https://www.figma.com/site/AbC123/Home",
      "https://www.figma.com/proto/AbC123/Demo",
      "https://quiet-river-1234.figma.site/",
    ]) {
      expect(isPageLink(link), link).toBe(false);
      expect(pageSrc(link), link).toBeUndefined();
    }
  });

  it("reads what was typed: a bare name means its https address", () => {
    expect(pageLinkFrom("  my-project.vercel.app/demo ")).toBe("https://my-project.vercel.app/demo");
    expect(pageLinkFrom("https://example.com/x")).toBe("https://example.com/x");
    for (const typed of ["", "hello", "hello world.com", "http://example.com", "javascript:alert(1)", "www.figma.com/site/AbC123/Home"]) expect(pageLinkFrom(typed), typed).toBeUndefined();
  });
});
