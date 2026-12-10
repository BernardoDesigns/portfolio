import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { playerSrc, Video } from "../../../components/blocks/Video";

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
