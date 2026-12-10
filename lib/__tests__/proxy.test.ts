import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "../../proxy";

const run = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`));

describe("proxy", () => {
  it("only matches /work/:slug", () => {
    expect(config.matcher).toBe("/work/:slug");
  });

  it("lets a public slug through", () => {
    expect(run("/work/sample-field-notes").headers.get("x-middleware-next")).toBe("1");
  });

  it("rewrites an unknown slug to a path no route matches, so Next answers 404", () => {
    const response = run("/work/no-such-case-study");
    expect(response.headers.get("x-middleware-next")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/404");
  });

  it("treats an escaped slug as unknown, since public slugs are plain words", () => {
    expect(run("/work/%E0%A4%A").headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/404");
  });
});
