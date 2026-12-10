import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "../../proxy";

const run = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`));

describe("proxy", () => {
  it.each([
    ["/work/x", true],
    ["/work", false],
    ["/work/x/y", false],
    ["/", false],
  ])("matcher on %s: %s", (url, matches) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(matches);
  });

  it("lets a public slug through", () => {
    expect(isRewrite(run("/work/sample-field-notes"))).toBe(false);
  });

  it("rewrites an unknown slug to a path no route matches, so Next answers 404", () => {
    const response = run("/work/no-such-case-study");
    expect(isRewrite(response)).toBe(true);
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
  });

  it("treats an escaped slug as unknown, since public slugs are plain words", () => {
    expect(getRewrittenUrl(run("/work/%E0%A4%A"))).toBe("http://localhost:3000/404");
  });
});
