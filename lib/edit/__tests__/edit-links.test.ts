import { describe, expect, it } from "vitest";
import { editTwin } from "../edit-links";

const at = (pathname: string) => ({ origin: "https://site.test", pathname });

describe("editTwin: where a site link leads while editing", () => {
  it.each([
    ["/", "/edit/work/a", "/edit"],
    ["/#story", "/edit/photography", "/edit"],
    ["/#work", "/edit/photography", "/edit#work"],
    ["/work/b", "/edit/work/a", "/edit/work/b"],
    ["/photography", "/edit", "/edit/photography"],
    ["/edit", "/edit/work/a", "/edit"],
    ["/edit#work", "/edit/work/a", "/edit#work"],
    ["/edit/work/b", "/edit", "/edit/work/b"],
    ["https://site.test/work/b", "/edit", "/edit/work/b"],
  ])("%s from %s goes to %s", (href, from, to) => {
    expect(editTwin(href, at(from))).toBe(to);
  });

  it.each([
    ["https://github.com/someone", "/edit"],
    ["mailto:someone@site.test", "/edit"],
    ["/media/cover.webp", "/edit/work/a"],
    ["/api/edit/media", "/edit"],
    ["javascript:alert(1)", "/edit"],
    // A jump within the page being edited is the browser's own to make.
    ["#work", "/edit"],
    ["/edit#work", "/edit"],
    ["/#work", "/edit"],
  ])("%s from %s is left alone", (href, from) => {
    expect(editTwin(href, at(from))).toBeNull();
  });
});
