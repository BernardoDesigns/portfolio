import { describe, expect, it } from "vitest";
import { MOVED, oldAddresses } from "../old-addresses";

/** Where an old address goes: the first match wins, as in Next. The published studies aren't read, so a publish never fails this. */
const goesTo = (path: string) => oldAddresses.find(({ source }) => source === path || (source === "/projects/:slug" && /^\/projects\/[^/]+$/.test(path)))?.destination;

describe("addresses from the old site", () => {
  it.each(MOVED)("sends the old %s to its page here", (slug) => {
    expect(goesTo(`/projects/${slug}`)).toBe(`/work/${slug}`);
  });

  it.each(["/projects", "/projects/casetext-legalpad", "/projects/zillow-hotpads", "/projects/gridspace-sift"])("sends %s to the work list", (path) => {
    expect(goesTo(path)).toBe("/work");
  });

  it("sends gridspace-sift, which has no page here, to the work list for now and not for good to a 404", () => {
    expect(oldAddresses.filter(({ source }) => source === "/projects/gridspace-sift")).toEqual([]);
    expect(oldAddresses.find(({ source }) => source === "/projects/:slug")).toMatchObject({ destination: "/work", permanent: false });
  });
});
