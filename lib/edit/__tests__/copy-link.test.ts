import { describe, expect, it } from "vitest";
import { COPY_LINK, linkTo } from "../copy-link";

describe("the link a hidden page is sent by", () => {
  it("is the page's public address on the site it was copied from, never the editor's", () => {
    expect(linkTo("/work/atlas", "https://example.test")).toBe("https://example.test/work/atlas");
    expect(linkTo("/photography", "https://example.test/edit/photography")).toBe("https://example.test/photography");
  });

  it("says the link itself when the clipboard refuses, so it can still be copied by hand", () => {
    expect(COPY_LINK.failed("https://example.test/work/atlas")).toBe("Couldn't copy the link. It is https://example.test/work/atlas");
  });
});
