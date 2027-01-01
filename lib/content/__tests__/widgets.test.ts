import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCaseStudy } from "../schema";
import { WIDGET_HEIGHT, WIDGET_NAMES, isWidgetLink, widgetLinkFrom, themeMessage, widgetHeight, widgetHref, widgetMessage, widgetOf, widgetSrc } from "../widgets";

const ADDRESS = "https://ask-the-map.bernardodesigns.com/map/embed";
const map = widgetOf(ADDRESS)!;

describe("the widget list", () => {
  it("takes the widget's own address, whole, over https", () => {
    expect(map.name).toBe("Ask the map");
    for (const link of [ADDRESS, "https://ASK-THE-MAP.bernardodesigns.com/map/embed", "https://ask-the-map.bernardodesigns.com:443/map/embed"]) expect(isWidgetLink(link), link).toBe(true);
  });

  it("turns away a look-alike host, another path, http and anything added to the address", () => {
    for (const link of [
      "",
      "http://ask-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.bernardodesigns.com.evil.example/map/embed",
      "https://evil.example/ask-the-map.bernardodesigns.com/map/embed",
      "https://аsk-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.vercel.app/map/embed",
      "https://x.ask-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.bernardodesigns.com/",
      "https://ask-the-map.bernardodesigns.com/map",
      "https://ask-the-map.bernardodesigns.com/map/embed/",
      "https://ask-the-map.bernardodesigns.com/map/embed/more",
      "https://ask-the-map.bernardodesigns.com/map/embedded",
      "https://ask-the-map.bernardodesigns.com/MAP/embed",
      "https://ask-the-map.bernardodesigns.com:8443/map/embed",
      "https://user@ask-the-map.bernardodesigns.com/map/embed",
      "https://user:pass@ask-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.bernardodesigns.com/map/embed?theme=dark",
      "https://ask-the-map.bernardodesigns.com/map/embed?",
      "https://ask-the-map.bernardodesigns.com/map/embed#x",
      "//ask-the-map.bernardodesigns.com/map/embed",
      "ask-the-map.bernardodesigns.com/map/embed",
      "javascript:alert(1)",
      `<iframe src="${ADDRESS}"></iframe>`,
    ])
      expect(isWidgetLink(link), link).toBe(false);
  });

  it("builds the frame's address from the list, with the page's theme in it", () => {
    expect(widgetSrc(map, "dark")).toBe(`${ADDRESS}?theme=dark`);
    expect(widgetSrc(widgetOf("https://ASK-THE-MAP.bernardodesigns.com:443/map/embed")!, "light")).toBe(`${ADDRESS}?theme=light`);
    expect(widgetHref(map)).toBe(ADDRESS);
  });
});

// Ask the map moved on Jan 1, 2027. Studies and drafts saved before then hold the old address.
describe("a widget's old address", () => {
  const OLD = "https://ask-the-map-theta.vercel.app/map/embed";

  it("still runs the widget, framed and linked from the new address", () => {
    expect(widgetOf(OLD)).toBe(map);
    expect(widgetSrc(widgetOf(OLD)!, "dark")).toBe(`${ADDRESS}?theme=dark`);
    expect(widgetHref(widgetOf(OLD)!)).toBe(ADDRESS);
  });

  it("is saved as the new one when it is typed in the editor", () => {
    for (const typed of [OLD, "ask-the-map-theta.vercel.app", "https://ask-the-map-theta.vercel.app/map?theme=dark"]) expect(widgetLinkFrom(typed), typed).toBe(ADDRESS);
  });

  it("is matched as strictly as the new one", () => {
    for (const link of ["http://ask-the-map-theta.vercel.app/map/embed", `${OLD}/`, `${OLD}?theme=dark`, "https://ask-the-map-theta.vercel.app:8443/map/embed", "https://ask-the-map-theta.vercel.app.evil.example/map/embed"]) expect(isWidgetLink(link), link).toBe(false);
  });
});

describe("a widget's messages", () => {
  const frame = { is: "the frame's window" };
  const other = { is: "another window" };
  const from = (source: unknown, data: unknown) => widgetMessage(map, { source, data }, frame);

  it("reads ready and height from the frame's own window", () => {
    expect(from(frame, { type: "ask-the-map:ready" })).toEqual({ type: "ready" });
    expect(from(frame, { type: "ask-the-map:height", height: 812.4 })).toEqual({ type: "height", height: 813 });
  });

  it("ignores the same messages from any other window, and from none", () => {
    for (const source of [other, null, undefined, {}]) {
      expect(from(source, { type: "ask-the-map:ready" })).toBeUndefined();
      expect(from(source, { type: "ask-the-map:height", height: 900 })).toBeUndefined();
    }
    // A frame that hasn't loaded has no window: nothing matches it, a message with no source included.
    expect(widgetMessage(map, { source: null, data: { type: "ask-the-map:ready" } }, null)).toBeUndefined();
    expect(widgetMessage(map, { source: undefined, data: { type: "ask-the-map:ready" } }, undefined)).toBeUndefined();
  });

  it("ignores every other message, and a height that isn't a real number above zero", () => {
    for (const data of [
      null,
      undefined,
      "ask-the-map:ready",
      42,
      {},
      { type: "ask-the-map:theme", theme: "dark" },
      { type: "other:ready" },
      { type: "ready" },
      { type: ["ask-the-map:ready"] },
      { type: "ask-the-map:height" },
      { type: "ask-the-map:height", height: "900" },
      { type: "ask-the-map:height", height: NaN },
      { type: "ask-the-map:height", height: Infinity },
      { type: "ask-the-map:height", height: 0 },
      { type: "ask-the-map:height", height: -40 },
    ])
      expect(from(frame, data), JSON.stringify(data)).toBeUndefined();
  });

  it("keeps a height inside its range", () => {
    expect(widgetHeight(1)).toBe(WIDGET_HEIGHT.min);
    expect(widgetHeight(1e9)).toBe(WIDGET_HEIGHT.max);
    expect(widgetHeight(640)).toBe(640);
    expect(from(frame, { type: "ask-the-map:height", height: 5 })).toEqual({ type: "height", height: WIDGET_HEIGHT.min });
    expect(WIDGET_HEIGHT.hold).toBeGreaterThanOrEqual(WIDGET_HEIGHT.min);
    expect(WIDGET_HEIGHT.hold).toBeLessThanOrEqual(WIDGET_HEIGHT.max);
  });

  it("tells the widget the theme", () => {
    expect(themeMessage(map, "dark")).toEqual({ type: "ask-the-map:theme", theme: "dark" });
    expect(themeMessage(map, "light")).toEqual({ type: "ask-the-map:theme", theme: "light" });
  });
});

describe("a widget link as typed in the editor", () => {
  it("reads any page on the widget's own site as the widget, and gives back the listed address", () => {
    for (const typed of [
      ADDRESS,
      "https://ask-the-map.bernardodesigns.com",
      "https://ask-the-map.bernardodesigns.com/",
      "https://ask-the-map.bernardodesigns.com/map",
      "https://ask-the-map.bernardodesigns.com/map/embed/",
      "https://ask-the-map.bernardodesigns.com/map/embed?theme=dark#top",
      "http://ask-the-map.bernardodesigns.com/map",
      "ask-the-map.bernardodesigns.com/map",
      "  ASK-THE-MAP.bernardodesigns.com  ",
    ])
      expect(widgetLinkFrom(typed), typed).toBe(ADDRESS);
  });

  it("turns away a look-alike host, another port, a sign-in, other sites and anything that is no link", () => {
    for (const typed of [
      "",
      "ask the map",
      "https://ask-the-map.bernardodesigns.com.evil.example/map/embed",
      "https://evil.example/ask-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.bernardodesigns.com:8443/map/embed",
      "https://user:pass@ask-the-map.bernardodesigns.com/map/embed",
      "https://evil.example@ask-the-map.bernardodesigns.com/map/embed",
      "https://ask-the-map.bernardodesigns.com@evil.example/map/embed",
      "https://ask-the-map-bernardodesigns.com/map/embed",
      "javascript:alert(1)//ask-the-map.bernardodesigns.com",
      "https://example.com/widget",
    ])
      expect(widgetLinkFrom(typed), typed).toBeUndefined();
  });

  it("names the widgets for the editor's words", () => {
    expect(WIDGET_NAMES).toEqual(["Ask the map"]);
  });
});

describe("an Embed block's link, in the schema", () => {
  // A real published study, with one Embed block added.
  const sample = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../content/case-studies/sample-field-notes.json"), "utf8"));
  const study = (url: string) => ({ ...sample, content: [...sample.content, { type: "Embed", props: { id: "embed-under-test", url, aspect: 1.5 } }] });
  const takes = (url: string, mode: "draft" | "publish") => {
    try {
      parseCaseStudy(study(url), { mode, source: "test" });
      return true;
    } catch {
      return false;
    }
  };

  it("takes the widget's address and a Figma link, to save and to publish", () => {
    for (const mode of ["draft", "publish"] as const) {
      expect(takes(ADDRESS, mode), mode).toBe(true);
      expect(takes("https://www.figma.com/proto/AbC123/Checkout", mode), mode).toBe(true);
    }
  });

  it("takes any other https page as a page, never as the widget, and turns away http", () => {
    for (const mode of ["draft", "publish"] as const) {
      for (const url of ["https://ask-the-map.bernardodesigns.com.evil.example/map/embed", "https://ask-the-map.bernardodesigns.com/map", "https://ask-the-map.bernardodesigns.com/map/embed?theme=dark", "https://example.com/widget"]) {
        expect(takes(url, mode), `${mode} ${url}`).toBe(true);
        // Only the listed address, whole, gets the widget's bare frame and its messages.
        expect(widgetOf(url), url).toBeUndefined();
      }
      expect(takes("http://ask-the-map.bernardodesigns.com/map/embed", mode), mode).toBe(false);
    }
  });
});
