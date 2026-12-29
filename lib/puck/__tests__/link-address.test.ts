import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isSafeHref } from "../../content/urls";
import { asHref } from "../link-layer";

// Bernardo, Dec 29, 2026, on his phone: "Setting links from mobile doesn't take I tap set link twice and nothing
// happens". He had typed www.github.com/bernardodesigns, and an address with no https:// was refused.
describe("the address typed into Set link", () => {
  it("gets the https:// a site's name left out", () => {
    expect(asHref("www.github.com/bernardodesigns")).toBe("https://www.github.com/bernardodesigns");
    expect(asHref("  github.com  ")).toBe("https://github.com");
    expect(asHref("example.co.uk/a/b?c=d#e")).toBe("https://example.co.uk/a/b?c=d#e");
    expect(asHref("localhost.dev:3000/x")).toBe("https://localhost.dev:3000/x");
    for (const typed of ["www.github.com/bernardodesigns", "github.com", "example.co.uk/a/b?c=d#e"]) expect(isSafeHref(asHref(typed))).toBe(true);
  });

  it("gets the mailto: an email address left out", () => {
    expect(asHref("someone@example.com")).toBe("mailto:someone@example.com");
    expect(isSafeHref(asHref("someone@example.com"))).toBe(true);
  });

  it("leaves a good address, and an empty one, as typed", () => {
    for (const typed of ["https://example.com/a", "http://example.com", "mailto:someone@example.com", "/work/atelier", "/#work", ""]) expect(asHref(typed)).toBe(typed);
  });

  it("is the image block's Link field's rule too", () => {
    const settings = readFileSync("lib/puck/settings.tsx", "utf8");
    expect(settings).toContain("!isSafeHref(asHref(shown))");
    expect(settings).toContain("const next = asHref(e.target.value);");
  });

  it("makes nothing safe that is not: those are still refused in words", () => {
    for (const typed of ["javascript:alert(1)", "data:text/html,x", "just words", "two words.com", "nodot", "ftp://example.com", "//example.com", "a.b"]) {
      expect(asHref(typed)).toBe(typed.trim());
      expect(isSafeHref(asHref(typed)), typed).toBe(false);
    }
  });
});
