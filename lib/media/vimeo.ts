import { cacheLife } from "next/cache";

/** What the editor needs to fill a Video block from a pasted link. */
export type VimeoInfo = { id: string; hash: string; title: string; width: number; height: number; thumbnail: string };
export type VimeoAnswer = { ok: true; video: VimeoInfo } | { ok: false; status: number; error: string };

/**
 * "201476928", vimeo.com/201476928, vimeo.com/channels/x/201476928, vimeo.com/201476928/<unlisted hash>, or
 * player.vimeo.com/video/201476928?h=<hash>. Anything else isn't a Vimeo video.
 */
export function parseVimeo(input: string): { id: string; hash: string } | null {
  const text = input.trim();
  if (/^\d+$/.test(text)) return { id: text, hash: "" };
  const url = URL.canParse(text) ? new URL(text) : URL.canParse(`https://${text}`) ? new URL(`https://${text}`) : null;
  if (!url || !/^https?:$/.test(url.protocol) || !/^(www\.|player\.)?vimeo\.com$/.test(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const at = parts.findLastIndex((part) => /^\d+$/.test(part));
  if (at < 0) return null;
  const hash = /^[0-9a-f]+$/.test(parts[at + 1] ?? "") ? parts[at + 1] : (url.searchParams.get("h") ?? "");
  return { id: parts[at], hash: /^[0-9a-f]*$/.test(hash) ? hash : "" };
}

type OEmbed = { video_id: number; title: string; thumbnail_url: string; thumbnail_width: number; thumbnail_height: number };

/**
 * Vimeo's public oEmbed (no token), cached: a video's answer for a day, a refusal for a minute (so a video made
 * public shows up soon). Only the editor's route calls this; public pages read the stored props and never Vimeo.
 */
async function oembed(id: string, hash: string): Promise<VimeoAnswer> {
  "use cache";
  const page = `https://vimeo.com/${id}${hash ? `/${hash}` : ""}`;
  // width=1280 asks for a poster-sized thumbnail (the default is 295px wide).
  const response = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(page)}&width=1280`).catch(() => null);
  if (!response?.ok) {
    cacheLife("minutes");
    const status = response?.status ?? 502;
    if (status === 404) return { ok: false, status, error: "No public Vimeo video has that link. Check it, or make the video public." };
    if (status === 403) return { ok: false, status, error: "That video's privacy settings don't let it be embedded here." };
    return { ok: false, status: 502, error: "Vimeo didn't answer. Try again in a minute." };
  }
  cacheLife("days");
  const o = (await response.json()) as OEmbed;
  // Size from the thumbnail, a frame of the video: oEmbed's own width and height are the embed box, which can differ.
  const [width, height] = [o.thumbnail_width, o.thumbnail_height];
  return { ok: true, video: { id: String(o.video_id), hash, title: o.title, width, height, thumbnail: o.thumbnail_url } };
}

/** For the gate e2e only (VIMEO_OEMBED_FAKE=1): the sample video answers, anything else is "not found". Never on Vercel. */
function fake(id: string, hash: string): VimeoAnswer {
  if (id !== "201476928") return { ok: false, status: 404, error: "No public Vimeo video has that link. Check it, or make the video public." };
  const video = { id, hash, title: "Sample video (faked)", width: 640, height: 360, thumbnail: "https://i.vimeocdn.com/video/sample_640x360" };
  return { ok: true, video };
}

const faked = (env = process.env) => env.VIMEO_OEMBED_FAKE === "1" && env.VERCEL_ENV !== "preview" && env.VERCEL_ENV !== "production";

export async function lookupVimeo(link: string): Promise<VimeoAnswer> {
  const ref = parseVimeo(link);
  if (!ref) return { ok: false, status: 400, error: "That isn't a Vimeo link or video id." };
  return faked() ? fake(ref.id, ref.hash) : oembed(ref.id, ref.hash);
}
