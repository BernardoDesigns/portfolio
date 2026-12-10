import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoopFigure, playerSrc, Video } from "../../../components/blocks/Video";

const poster = { src: "/samples/notes-video-poster.png", width: 1280, height: 720 };
const props = { videoId: "201476928", mode: "player" as const, poster, caption: "Demo" };
const html = (p: Parameters<typeof Video>[0]) => renderToStaticMarkup(createElement(Video, p));
const posterImg = '<img src="/samples/notes-video-poster.png" alt="" width="1280" height="720" loading="lazy" decoding="async"/>';

describe("the Video block", () => {
  it("player mode is a facade: the poster at its real size and a named Play button, no iframe yet", () => {
    expect(html(props)).toBe(
      `<figure>${posterImg}<button type="button">Play video</button><figcaption>Demo</figcaption></figure>`,
    );
    expect(html({ ...props, caption: undefined })).not.toContain("figcaption");
  });

  it("loop mode has no facade and, before the motion query is read, shows only the poster", () => {
    expect(html({ ...props, mode: "loop" })).toBe(`<figure>${posterImg}<figcaption>Demo</figcaption></figure>`);
  });

  it("points at player.vimeo.com with do-not-track, autoplay for a pressed player and background for a loop", () => {
    expect(playerSrc(props)).toBe("https://player.vimeo.com/video/201476928?dnt=1&autoplay=1");
    expect(playerSrc({ ...props, mode: "loop" })).toBe("https://player.vimeo.com/video/201476928?dnt=1&background=1");
    expect(playerSrc({ ...props, hash: "abc123" })).toBe("https://player.vimeo.com/video/201476928?dnt=1&autoplay=1&h=abc123");
  });

  it("carries no class or style attribute", () => {
    expect(html(props)).not.toMatch(/\s(class|style)=/);
  });
});

describe("a loop video's markup", () => {
  const loop = { ...props, mode: "loop" as const };
  const figure = (p: Partial<Parameters<typeof LoopFigure>[0]>) =>
    renderToStaticMarkup(
      createElement(LoopFigure, { ...loop, reduced: false, started: false, state: { playing: false, pausedByPerson: false }, ...p }),
    );
  const iframe = '<iframe src="https://player.vimeo.com/video/201476928?dnt=1&amp;background=1" title="Demo" width="1280" height="720"';

  it("reduced motion: the poster alone, no player and no toggle, even once started", () => {
    expect(figure({ reduced: true, started: true, state: { playing: true, pausedByPerson: false } })).toBe(
      `<figure>${posterImg}<figcaption>Demo</figcaption></figure>`,
    );
  });

  it("before it first plays: the poster and a Play toggle, not pressed", () => {
    expect(figure({})).toBe(
      `<figure>${posterImg}<button type="button" aria-pressed="false">Play video</button><figcaption>Demo</figcaption></figure>`,
    );
  });

  it("playing: the background player, out of the tab order, and a Pause toggle", () => {
    const out = figure({ started: true, state: { playing: true, pausedByPerson: false } });
    expect(out).toContain(iframe);
    expect(out).toContain('tabindex="-1"');
    expect(out).not.toContain("<img");
    expect(out).toContain('<button type="button" aria-pressed="false">Pause video</button>');
  });

  it("paused by the person: the toggle reads Play and is pressed", () => {
    const out = figure({ started: true, state: { playing: false, pausedByPerson: true } });
    expect(out).toContain(iframe);
    expect(out).toContain('<button type="button" aria-pressed="true">Play video</button>');
  });

  it("carries no class or style attribute in any state", () => {
    for (const started of [false, true]) expect(figure({ started })).not.toMatch(/\s(class|style)=/);
  });
});
