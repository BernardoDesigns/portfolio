import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoopFigure, playerSrc, Video } from "../../../components/blocks/Video";

const poster = { src: "/samples/notes-video-poster.png", width: 1280, height: 720 };
const props = { videoId: "201476928", mode: "player" as const, poster, caption: "Demo" };
const html = (p: Parameters<typeof Video>[0]) => unstyled(renderToStaticMarkup(createElement(Video, p)));
const posterImg = '<img src="/samples/notes-video-poster.png" alt="" width="1280" height="720" loading="lazy" decoding="async"/>';

/**
 * Site styles these blocks from S6 on (components/blocks/ is site-owned), so these tests pin what cms needs and
 * nothing about presentation: class attributes and decorative markup (icons, wrappers) are free to change.
 */
const unstyled = (markup: string) => markup.replace(/ class="[^"]*"/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
const button = (name: string) => new RegExp(`<button type="button"[^>]*>(?:(?!</button>).)*${name}(?:(?!</button>).)*</button>`);
const text = (markup: string) => markup.replace(/<[^>]+>/g, "");

describe("the Video block", () => {
  it("player mode is a facade: the poster at its real size and a named Play button, no iframe yet", () => {
    const out = html(props);
    expect(out).toMatch(/^<figure>/);
    expect(out).toContain(posterImg);
    expect(out).toMatch(button("Play video"));
    expect(out).toContain("<figcaption>Demo</figcaption>");
    expect(out).not.toContain("<iframe");
    expect(html({ ...props, caption: undefined })).not.toContain("figcaption");
  });

  it("loop mode has no facade and, before the motion query is read, shows only the poster", () => {
    const out = html({ ...props, mode: "loop" });
    expect(out).toContain(posterImg);
    expect(out).toContain("<figcaption>Demo</figcaption>");
    expect(out).not.toMatch(/<button|<iframe/);
  });

  it("points at player.vimeo.com with do-not-track, autoplay for a pressed player and background for a loop", () => {
    expect(playerSrc(props)).toBe("https://player.vimeo.com/video/201476928?dnt=1&autoplay=1");
    expect(playerSrc({ ...props, mode: "loop" })).toBe("https://player.vimeo.com/video/201476928?dnt=1&background=1");
    expect(playerSrc({ ...props, hash: "abc123" })).toBe("https://player.vimeo.com/video/201476928?dnt=1&autoplay=1&h=abc123");
  });

  it("carries no style attribute", () => {
    expect(renderToStaticMarkup(createElement(Video, props))).not.toMatch(/\sstyle=/);
  });
});

describe("a loop video's markup", () => {
  const loop = { ...props, mode: "loop" as const };
  const figure = (p: Partial<Parameters<typeof LoopFigure>[0]>) =>
    unstyled(
      renderToStaticMarkup(
        createElement(LoopFigure, { ...loop, reduced: false, started: false, state: { playing: false, pausedByPerson: false }, ...p }),
      ),
    );
  const iframe = '<iframe src="https://player.vimeo.com/video/201476928?dnt=1&amp;background=1" title="Demo" width="1280" height="720"';

  it("reduced motion: the poster alone, no player and no toggle, even once started", () => {
    const out = figure({ reduced: true, started: true, state: { playing: true, pausedByPerson: false } });
    expect(out).toContain(posterImg);
    expect(out).toContain("<figcaption>Demo</figcaption>");
    expect(out).not.toMatch(/<button|<iframe/);
  });

  it("before it first plays: the poster and a Play toggle, its label the only state (no aria-pressed)", () => {
    const out = figure({});
    expect(out).toContain(posterImg);
    expect(out).toMatch(button("Play video"));
    expect(out).not.toContain("aria-pressed");
    expect(out).not.toContain("<iframe");
  });

  it("playing: the background player, out of the tab order, and a Pause toggle", () => {
    const out = figure({ started: true, state: { playing: true, pausedByPerson: false } });
    expect(out).toContain(iframe);
    expect(out).toContain('tabindex="-1"');
    expect(out).not.toContain("<img");
    expect(out).toMatch(button("Pause video"));
  });

  it("paused by the person: the player stays and the toggle reads Play", () => {
    const out = figure({ started: true, state: { playing: false, pausedByPerson: true } });
    expect(out).toContain(iframe);
    expect(out).toMatch(button("Play video"));
    expect(text(out)).not.toContain("Pause video");
  });

  it("carries no style attribute in any state", () => {
    for (const started of [false, true]) {
      const raw = renderToStaticMarkup(
        createElement(LoopFigure, { ...loop, reduced: false, started, state: { playing: started, pausedByPerson: false } }),
      );
      expect(raw).not.toMatch(/\sstyle=/);
    }
  });
});
