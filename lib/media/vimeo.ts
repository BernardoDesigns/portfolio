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
  // Showcases, albums, groups and channels can be numbered too, so their video id is found by position. Otherwise it's
  // the first all-digit segment: an unlisted hash after it can be all digits too.
  const marker: Record<string, string> = { showcase: "video", album: "video", groups: "videos" };
  const at = marker[parts[0]]
    ? parts.indexOf(marker[parts[0]]) + 1
    : parts[0] === "channels"
      ? 2
      : parts.findIndex((part) => /^\d+$/.test(part));
  if (!/^\d+$/.test(parts[at] ?? "")) return null;
  const hash = /^[0-9a-f]+$/.test(parts[at + 1] ?? "") ? parts[at + 1] : (url.searchParams.get("h") ?? "");
  return { id: parts[at], hash: /^[0-9a-f]*$/.test(hash) ? hash : "" };
}

type OEmbed = { video_id: number; title: string; thumbnail_url: string; thumbnail_width: number; thumbnail_height: number };

/**
 * Vimeo's public oEmbed (no token), cached: a video's answer revalidates daily, a refusal every minute (so a video made
 * public shows up soon, on the second try after a minute: stale-while-revalidate). The default cache is in memory per
 * server instance, so on Vercel this is best effort; the editor also keeps one lookup per link per session. Only the editor's route and the publish checks call this; public pages read the stored props and never Vimeo.
 */
async function oembed(id: string, hash: string): Promise<VimeoAnswer> {
  "use cache";
  const page = `https://vimeo.com/${id}${hash ? `/${hash}` : ""}`;
  // width=1280 asks for a poster-sized thumbnail (the default is 295px wide).
  const url = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(page)}&width=1280`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  const o = response?.ok ? ((await response.json().catch(() => null)) as OEmbed | null) : null;
  if (!o) {
    cacheLife("minutes");
    const status = response?.status ?? 502;
    if (status === 404) return { ok: false, status, error: "No public Vimeo video has that link. Check it, or make the video public." };
    if (status === 403) return { ok: false, status, error: "That video's privacy settings don't let it be embedded here." };
    return { ok: false, status: 502, error: "Vimeo didn't answer. Try again in a minute." };
  }
  cacheLife("days");
  // Size from the thumbnail, a frame of the video: oEmbed's own width and height are the embed box, which can differ.
  const [width, height] = [o.thumbnail_width, o.thumbnail_height];
  return { ok: true, video: { id: String(o.video_id), hash, title: o.title, width, height, thumbnail: o.thumbnail_url } };
}

/** For the gate e2e only (VIMEO_OEMBED_FAKE=1): two fixture videos answer, anything else is "not found". Never on Vercel. */
const FAKES: Record<string, [title: string, width: number, height: number]> = {
  "201476928": ["Sample video (faked)", 640, 360],
  "76979871": ["Second sample (faked)", 800, 600],
};
function fake(id: string, hash: string): VimeoAnswer {
  const known = FAKES[id];
  if (!known) return { ok: false, status: 404, error: "No public Vimeo video has that link. Check it, or make the video public." };
  const [title, width, height] = known;
  return { ok: true, video: { id, hash, title, width, height, thumbnail: `https://i.vimeocdn.com/video/${id}_${width}x${height}` } };
}

const faked = (env = process.env) => env.VIMEO_OEMBED_FAKE === "1" && env.VERCEL_ENV !== "preview" && env.VERCEL_ENV !== "production";

export async function lookupVimeo(link: string): Promise<VimeoAnswer> {
  const ref = parseVimeo(link);
  if (!ref) return { ok: false, status: 400, error: "That isn't a Vimeo link or video id." };
  return faked() ? fake(ref.id, ref.hash) : oembed(ref.id, ref.hash);
}
