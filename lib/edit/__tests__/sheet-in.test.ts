import { describe, expect, it } from "vitest";
import { isEditPath, isEntering } from "../sheet-in";

const origin = "https://site.test";
const at = (loaded: string, type = "navigate", referrer = "") => isEntering({ loaded: origin + loaded, type, referrer: referrer && origin + referrer, origin });

describe("isEditPath", () => {
  it("is every edit page but sign-in", () => {
    for (const path of ["/edit", "/edit/", "/edit/work/a-study", "/edit/photography"]) expect(isEditPath(path)).toBe(true);
    for (const path of ["/", "/work/a-study", "/edit/sign-in", "/editor", "/photography"]) expect(isEditPath(path)).toBe(false);
  });
});

describe("isEntering", () => {
  it("is a way in when the document began on a public page or on sign-in and got here without a load", () => {
    expect(at("/")).toBe(true);
    expect(at("/edit/sign-in?next=%2Fedit%2Fwork%2Fa-study")).toBe(true);
    // Whatever the load itself was: sign-in reloaded, then the password typed.
    expect(at("/edit/sign-in", "reload")).toBe(true);
  });

  it("is a way in when an edit page is loaded from a public page of this site", () => {
    expect(at("/edit/work/a-study", "navigate", "/work/a-study")).toBe(true);
    expect(at("/edit", "navigate", "/")).toBe(true);
  });

  it("is not one on a reload, on Back, from another edit page, from another site, or at an address opened cold", () => {
    expect(at("/edit/work/a-study", "reload", "/work/a-study")).toBe(false);
    expect(at("/edit/work/a-study", "back_forward", "/work/a-study")).toBe(false);
    expect(at("/edit/work/a-study", "navigate", "/edit")).toBe(false);
    expect(at("/edit/work/a-study")).toBe(false);
    expect(isEntering({ loaded: `${origin}/edit`, type: "navigate", referrer: "https://elsewhere.test/", origin })).toBe(false);
  });
});
