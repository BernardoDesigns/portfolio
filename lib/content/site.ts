import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import { z } from "zod";
import { lockedCardSlugs, listPublicSlugs } from "./repo";
import { ContentError, gridPlacement, mediaSrc, richText } from "./schema";

/** One clip in the home hero's reel. `studySlug`, when set, is the case study the clip links to: a public one, or a locked one the index lists. */
const clip = (publicSlugs: readonly string[]) =>
  z.strictObject({
    src: mediaSrc,
    poster: mediaSrc,
    /** Optional: may be empty. */
    alt: z.string(),
    studySlug: z
      .string()
      .refine((slug) => publicSlugs.includes(slug), { error: "must be the slug of a public case study" })
      .optional(),
  });

const siteSettings = (publicSlugs: readonly string[]) =>
  z.strictObject({
    schemaVersion: z.literal(1),
    /** In the order the hero plays them. May be empty. */
    reel: z.array(clip(publicSlugs)),
    /** The order the index lists case studies in, by slug. A study not named comes after, by its own order. */
    order: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: "must be a slug" })).optional(),
    /**
     * The cards of the locked studies the index lists (lib/content/card): all the public repo holds of each. Strict, so
     * a field that isn't one of the six fails the build instead of going out with it.
     */
    locked: z
      .array(
        z.strictObject({
          slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: "must be a slug" }),
          title: z.string(),
          client: z.string(),
          role: z.string(),
          year: z.int(),
          summary: z.string(),
        }),
      )
      .optional(),
    /** The home page's sentence under the name: one line of plain words, as long as he likes. Optional: may be missing or empty. */
    sentence: z.string().optional(),
    /**
     * The same words as rich text, once they have been formatted on /edit (Bernardo, Dec 28, 2026: the bio is typed
     * like a case study's text block). The page shows this when it is here, and `sentence` keeps its plain words.
     */
    bio: richText("publish").optional(),
    /** The columns the bio sits on, set by its corner points. Left out, it keeps the page's own width. */
    bioPlacement: gridPlacement,
    /** The scrub story's lines on the home page, top to bottom. Optional: missing means the built-in four. */
    lines: z.array(z.string().trim().min(1, { error: "must not be empty" }).max(40, { error: "must be 40 characters at most" })).min(1).max(6).optional(),
    /**
     * The photography page's own words and the columns its photos sit on (docs/specs/same-edit-mode.md). Each is
     * optional: a missing heading or sentence shows the page's own, an empty sentence shows none, and with no placement
     * the photos keep the page's column.
     */
    photography: z
      .strictObject({
        heading: z.string().max(40, { error: "must be 40 characters at most" }).optional(),
        sentence: z.string().max(240, { error: "must be 240 characters at most" }).optional(),
        placement: z
          .strictObject({ start: z.int().min(1).max(12), span: z.int().min(1).max(12) })
          .refine(({ start, span }) => start + span <= 13, { error: "must end on the grid's 12 columns" })
          .optional(),
        /** The page's own photos, in order (lib/content/photo-roll). Left out, the page shows the Flickr feed. */
        photos: z
          .array(
            z.strictObject({
              src: z.string().regex(/^\/media\/photography\/[^/]+\.(webp|png)$/, { error: "must be one of the photography page's uploads" }),
              alt: z.string().max(300),
              width: z.int().min(1),
              height: z.int().min(1),
              name: z.string().max(200).optional(),
            }),
          )
          .max(300)
          .optional(),
      })
      .optional(),
  });

/** Site-wide settings, published in content/site.json. */
export type SiteSettings = z.infer<ReturnType<typeof siteSettings>>;
export type ReelClip = SiteSettings["reel"][number];

/** Validates site settings. Throws a ContentError with one line per problem, each prefixed with the source. */
export function parseSiteSettings(raw: unknown, options: { source: string; publicSlugs: readonly string[] }): SiteSettings {
  const result = siteSettings(options.publicSlugs).safeParse(raw);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => {
    const field = issue.path.map((key) => (typeof key === "number" ? `[${key}]` : `.${String(key)}`)).join("").slice(1);
    return `${options.source} ${field || "(document)"}${/^(is|must) /.test(issue.message) ? " " : ": "}${issue.message}`;
  });
  throw new ContentError(lines.join("\n"));
}

/**
 * The site settings, read from the repo at build time. Never fetched client-side. A bad file throws, so it fails the
 * build rather than a page. The path stays static, so the server trace takes content/site.json alone. Cached per
 * request, so a layout and the hero calling it both read the studies once.
 */
export const getSiteSettings = cache((): SiteSettings => {
  const text = fs.readFileSync(path.join(process.cwd(), "content", "site.json"), "utf8");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new ContentError(`site.json: not valid JSON (${(error as Error).message})`);
  }
  // A reel clip may lead to a locked study the index lists: its link asks for the password, like its row.
  return parseSiteSettings(raw, { source: "site.json", publicSlugs: [...listPublicSlugs(), ...lockedCardSlugs()] });
});
