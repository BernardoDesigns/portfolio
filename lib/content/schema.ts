import { z } from "zod";
import { CURRENT_SCHEMA_VERSION, migrate } from "./migrations";
import { isFigmaLink } from "./figma";
import { isPageLink } from "./pages";
import { isWidgetLink } from "./widgets";
import { MAX_LABELS, MAX_LABEL_LENGTH } from "./labels";
import { MAX_SLIDES, MIN_SLIDES } from "./slides";
import { MAX_TAGS, MAX_TAG_LENGTH, repeatedTag } from "./tags";
import { isSafeHref, isSafeUrl, isSitePath, protocolOf } from "./urls";
import { editSchema } from "../media/recipe";

/**
 * Drafts may be half written: empty titles, empty galleries. Alt text is optional everywhere.
 * Publish holds the full bar. Everything else is the same shape in both modes.
 */
export type ValidationMode = "draft" | "publish";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export { SAFE_URL_PROTOCOLS, isSafeHref, isSafeUrl } from "./urls";

/** The one URL rule. Every URL field in the content model goes through it, so javascript:, data: and anything else fail. */
export const safeUrl = z.string().refine(isSafeUrl, { error: "must be an http, https or mailto URL", abort: true });

/** Media is referenced by URL, never embedded: a site path, or a URL that passes the shared rule and is https. */
export const mediaSrc = z
  .string()
  .refine((src) => isSitePath(src) || (isSafeUrl(src) && protocolOf(src) === "https:"), {
    error: "must be an https URL or a site path, never embedded data",
  });

const VIMEO_HOST = /^(www\.|player\.)?vimeo\.com$/;
const vimeoLink = safeUrl.refine((url) => protocolOf(url) !== "mailto:" && VIMEO_HOST.test(new URL(url).hostname), {
  error: "must be a vimeo.com link",
});

/** Drafts are forgiving: a media slot or link not filled in yet ("") saves. Publish holds the rule. */
// Not a union: that would bury the rule's own message ("must be a vimeo.com link") under "Invalid input".
const orEmpty = (mode: ValidationMode, schema: z.ZodType<string>) =>
  mode === "publish"
    ? schema
    : z.string().superRefine((value, ctx) => {
        if (value === "") return;
        for (const issue of schema.safeParse(value).error?.issues ?? []) ctx.addIssue({ code: "custom", message: issue.message });
      });

const required = (mode: ValidationMode) =>
  mode === "publish" ? z.string().trim().min(1, { error: "is required" }) : z.string();

/** An optional text field that, when filled, must match a pattern. An emptied field ("") is fine. */
const optionalPattern = (pattern: RegExp, error: string) =>
  z.string().refine((value) => value === "" || pattern.test(value), { error }).optional();

/**
 * Plain text on one line. Empty is fine, so a half-written draft always saves. Refuses every line break a paste can
 * bring: CR, LF, VT, FF, NEL, and Unicode's line and paragraph separators (Zl, Zp).
 */
const oneLine = z.string().refine((value) => !/[\r\n\v\f\x85\p{Zl}\p{Zp}]/u.test(value), { error: "must be one line" });

/** The longest the eyebrow's third label may be. */
export const MAX_DETAIL_LENGTH = 60;

/**
 * The words the site matches studies by at the end of a study. Optional: a study with none is simply never "like"
 * another. Each is one trimmed line, and no two are the same word in other letter case.
 */
const tags = z
  .array(
    oneLine
      .min(1, { error: "is an empty tag" })
      .max(MAX_TAG_LENGTH, { error: `must be ${MAX_TAG_LENGTH} characters or fewer` })
      .refine((tag) => tag === tag.trim(), { error: "must not start or end with a space" }),
  )
  .max(MAX_TAGS, { error: `must be ${MAX_TAGS} tags or fewer` })
  .refine((list) => repeatedTag(list) === undefined, { error: "must not repeat a tag" })
  .optional();

/**
 * The kind-of-work words shown over the study's eyebrow and in its index preview. Optional: a study with none shows
 * none. Each is one trimmed line, and no two are the same word in other letter case.
 */
const labels = z
  .array(
    oneLine
      .min(1, { error: "is an empty label" })
      .max(MAX_LABEL_LENGTH, { error: `must be ${MAX_LABEL_LENGTH} characters or fewer` })
      .refine((label) => label === label.trim(), { error: "must not start or end with a space" }),
  )
  .max(MAX_LABELS, { error: `must be ${MAX_LABELS} labels or fewer` })
  .refine((list) => repeatedTag(list) === undefined, { error: "must not repeat a label" })
  .optional();

const pixels = z.number().int().positive();

const imageRef = (mode: ValidationMode) =>
  z.strictObject({
    src: orEmpty(mode, mediaSrc),
    /** Optional: an image with none renders alt="", which screen readers skip. */
    alt: z.string(),
    /** The uploaded file's own name, shown in the editor. Never rendered on the public pages. */
    name: oneLine.optional(),
    width: pixels,
    height: pixels,
    focalPoint: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
    /** The private upload this image was made from (originals/<slug>/…), so an edit can start from it. Never rendered. */
    original: z.string().optional(),
    /** The crop, turn and light applied to `src`, and the file they were applied to (lib/media/edit). Never rendered. */
    edit: editSchema.optional(),
  });

/** At the publish bar an empty link says so, rather than reading as a bad URL. */
const safeHref = z.string().refine(isSafeHref, { error: "must be an http, https or mailto URL, or a path on this site", abort: true });
const href = (mode: ValidationMode) =>
  mode === "publish" ? z.string().min(1, { error: "is an empty link", abort: true }).pipe(safeHref) : orEmpty(mode, safeHref);

/** A Tiptap mark. Any href a mark carries (a link's, in practice) goes through the URL rule, so a link can never carry a script. */
const richTextMark = (mode: ValidationMode) =>
  z.looseObject({
    type: z.string(),
    attrs: z.looseObject({ href: href(mode).nullish() }).optional(),
  });

// Rich text is Tiptap JSON. Node types, heading levels and link hrefs are checked; other attrs aren't.
const RICH_TEXT_NODES = [
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "text",
  "hardBreak",
] as const;

interface RichTextNode {
  type: (typeof RICH_TEXT_NODES)[number];
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  [key: string]: unknown;
}

function richTextDoc(mode: ValidationMode) {
  const mark = richTextMark(mode);
  const node: z.ZodType<RichTextNode> = z.lazy(() =>
    z
      .looseObject({
        type: z.enum(RICH_TEXT_NODES),
        attrs: z.record(z.string(), z.unknown()).optional(),
        content: z.array(node).optional(),
        marks: z.array(mark).optional(),
      })
      .refine((n) => n.type !== "heading" || [2, 3, 4].includes(n.attrs?.level as number), {
        error: "heading level must be 2, 3 or 4",
      }),
  );
  return z.strictObject({ type: z.literal("doc"), content: z.array(node) });
}

/**
 * A caption (Bernardo, Dec 30, 2026: "on all caption fields I want the full text edit menu that lets me add a link").
 * Plain words stay a string, as every caption was before. One with a mark (bold, italic, underline, a link) or a line
 * break is rich text of paragraphs only: no heading, list or quote fits under a picture.
 */
function captionOf(mode: ValidationMode) {
  type Node = { type?: string; content?: Node[] };
  const lines = richTextDoc(mode).refine(
    (doc) => (doc.content as Node[]).every((line) => line.type === "paragraph" && (line.content ?? []).every((run) => run.type === "text" || run.type === "hardBreak")),
    { error: "must be lines of text only" },
  );
  return z.union([z.string(), lines]).optional();
}
export type Caption = z.infer<ReturnType<typeof captionOf>>;

/** Rich text outside a case study: the home page's bio (lib/content/site.ts, lib/stores/types.ts). */
export const richText = richTextDoc;
export type RichText = z.infer<ReturnType<typeof richTextDoc>>;

/** Rich text as one plain line: each block's words as typed, a space between blocks. Empty for a doc with no words. */
export function plainOf(doc: RichText): string {
  type Node = { text?: unknown; type?: string; content?: unknown[] };
  const words = (node: Node): string => {
    if (typeof node.text === "string") return node.text;
    if (node.type === "hardBreak") return " ";
    const inside = (node.content ?? []) as Node[];
    // A paragraph's runs (plain, bold, a link) are one stretch of words; blocks stand apart.
    const runs = inside.some((child) => typeof child.text === "string" || child.type === "hardBreak");
    return inside.map(words).join(runs ? "" : " ");
  };
  return (doc.content as Node[]).map(words).join(" ").replace(/\s+/g, " ").trim();
}

/** Room in pixels, set by the block's corner points in steps of 8 (components/editor/heights.ts holds the same bounds). */
const room = (min: number) => z.number().int().min(min).max(240).multipleOf(8);
/**
 * What an Embed block runs, as pasted: the share link of a Figma prototype or file, which the page frames through Figma's
 * own embed of it (figma.ts), the address of a trusted widget, whole (widgets.ts), or any other https page, framed as it
 * is (pages.ts).
 */
const embedLink = z.string().refine((link) => isFigmaLink(link) || isWidgetLink(link) || isPageLink(link), {
  error: "must be a figma.com link to a prototype, file, board, deck or Make file, a published figma.site link, the address of a trusted widget, or the https address of a page",
});
/** Where a block sits on the 12-column grid. Left out, the block keeps its default placement. */
const column = z.number().int().min(1).max(12);
const columns = z.strictObject({ start: column, span: column }).refine((l) => l.start + l.span - 1 <= 12, { error: "must end by column 12" });
const placement = columns.optional();
/**
 * The columns of a block that carries pictures, which can also be edge to edge: all 12 columns and on to the window's
 * edges (docs/specs/edge-to-edge-blocks.md).
 */
const widePlacement = z
  .strictObject({ start: column, span: column, edge: z.literal(true).optional() })
  .refine((l) => l.start + l.span - 1 <= 12, { error: "must end by column 12" })
  .refine((l) => !l.edge || (l.start === 1 && l.span === 12), { error: "is edge to edge only on all 12 columns" })
  .optional();
/** The same columns, for what sits on the grid outside a case study (the home page's bio). */
export const gridPlacement = placement;
const blockId = z.string().min(1, { error: "is required" });
/**
 * Width over height of a media frame, set by the block's corner points. The picture fills the frame, cropped from its
 * center, never stretched. Left out, the media keeps its own shape.
 */
const shape = z.number().min(0.1).max(10).optional();
/**
 * The least height of a text block in pixels, set by its corner points in steps of 8: room under the words, which are never
 * cut off. Left out, the text's own height. components/editor/heights.ts holds the same bounds.
 */
const minHeight = z.number().int().min(16).max(4000).multipleOf(8).optional();

const block = (mode: ValidationMode) => {
  const image = imageRef(mode);
  const caption = captionOf(mode);
  const def =<T extends string, P extends z.ZodRawShape>(type: T, props: P) =>
    z.strictObject({ type: z.literal(type), props: z.strictObject({ id: blockId, ...props }) });

  return z.discriminatedUnion("type", [
    def("SectionHeading", {
      eyebrow: z.string().optional(),
      title: required(mode),
      anchor: optionalPattern(SLUG, "must be lowercase words joined by hyphens"),
      placement,
      minHeight,
    }),
    def("RichText", { doc: richTextDoc(mode), placement, minHeight }),
    def("Image", {
      image,
      caption,
      size: z.enum(["inline", "wide", "full"]),
      placement: widePlacement,
      shape,
      /** Where the whole image goes when clicked. Absent or empty: not a link. Never refused for being empty, in either mode. */
      link: z.string().refine((value) => value === "" || isSafeHref(value), { error: "must be an http, https or mailto URL, or a path on this site" }).optional(),
    }),
    def("Video", {
      vimeoUrl: orEmpty(mode, vimeoLink),
      videoId: orEmpty(mode, z.string().regex(/^\d+$/, { error: "must be the numeric Vimeo id" })),
      hash: optionalPattern(/^[0-9a-f]+$/, "must be the unlisted hash from the link"),
      mode: z.enum(["player", "loop"]),
      poster: z.strictObject({ src: orEmpty(mode, mediaSrc), width: pixels, height: pixels }),
      aspect: z.number().positive(),
      caption,
      placement: widePlacement,
      shape,
    }),
    def("BeforeAfter", {
      before: image,
      after: image,
      labels: z.strictObject({ before: z.string(), after: z.string() }),
      startPosition: z.number().min(0).max(100),
      placement: widePlacement,
      shape,
    }),
    /**
     * Images shown one at a time, each with its own caption (Bernardo, Dec 26, 2026). A draft holds any number up to the
     * most; Publish asks for two, since one image is an Image block.
     */
    def("SlideShow", {
      slides: z
        .array(z.strictObject({ image, caption }))
        .min(mode === "publish" ? MIN_SLIDES : 0, { error: `needs at least ${MIN_SLIDES} images` })
        .max(MAX_SLIDES, { error: `must be ${MAX_SLIDES} images or fewer` }),
      placement: widePlacement,
      shape,
    }),
    def("Embed", {
      url: orEmpty(mode, embedLink),
      /** Names the frame for a screen reader. Left out, the page says "Figma prototype". */
      title: oneLine.optional(),
      /** Width over height of the frame. Figma fits the prototype inside it, so no shape clips it. A widget sets its own height and doesn't use it. */
      aspect: z.number().min(0.1).max(10),
      /** A Make link's still: what the block shows until its button is pressed. Left out, the button stands alone. */
      poster: image.optional(),
      caption,
      placement: widePlacement,
    }),
    /** The room above and below the rule, each. Under 32 the block would be shorter than the page's own gap between blocks. */
    def("Divider", { space: room(32), placement }),
    def("Spacer", { height: room(8), placement }),
  ]);
};

const caseStudy = (mode: ValidationMode) => {
  const blocks = z.array(block(mode));
  return z
    .strictObject({
      schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
      slug: z.string().regex(SLUG, { error: "must be lowercase words joined by hyphens" }),
      updatedAt: z.iso.datetime({ offset: true }),
      root: z.strictObject({
        props: z.strictObject({
          title: required(mode),
          client: z.string(),
          role: z.string(),
          year: z.number().int().min(1990).max(2100),
          /** The eyebrow's third label, after the client and the role: any short line. None or empty: not drawn (Bernardo, Dec 28, 2026). */
          detail: oneLine.max(MAX_DETAIL_LENGTH, { error: `must be ${MAX_DETAIL_LENGTH} characters or fewer` }).optional(),
          summary: richTextDoc(mode),
          tags,
          labels,
          order: z.number().int(),
          /** Left out of the index. The page still answers at its address, so it can be linked or sent. */
          hidden: z.boolean(),
          /** Unpublished: with `hidden`, the page is off the site too, and its address is a 404. Kept by withVisibility. */
          offSite: z.boolean().optional(),
          /** The hero's numbers, up to 3, under one rule below the cover. None: no rule, nothing drawn. */
          metrics: z.array(z.strictObject({ value: required(mode), label: required(mode) })).max(3).optional(),
          seo: z.strictObject({
            title: z.string(),
            description: z.string(),
            ogImage: imageRef(mode).nullable(),
          }),
        }),
      }),
      content: blocks,
      zones: z.record(z.string(), blocks),
      // Drafts only: the published file's git sha when the draft began (absent if never published). Publish strips it.
      baseSha: (mode === "draft" ? z.string().regex(/^[0-9a-f]{40}$/, { error: "must be a git sha" }) : z.never()).optional(),
    })
    // Runs even when other parts of the doc failed, so one save reports every problem.
    .superRefine((doc, ctx) => checkAcrossBlocks(doc, ctx), { when: () => true });
};

type BlockLike = { type?: unknown; props?: { id?: unknown; vimeoUrl?: unknown; videoId?: unknown } };

/** Rules that span blocks: ids unique in the case study, and a Video's id matching its link. Reads defensively, since the doc may be malformed. */
function checkAcrossBlocks(doc: unknown, ctx: z.RefinementCtx) {
  const { content, zones } = (doc ?? {}) as { content?: unknown; zones?: unknown };
  const lists: [PropertyKey[], unknown][] = [[["content"], content]];
  if (zones && typeof zones === "object") {
    lists.push(...Object.entries(zones).map(([zone, list]): [PropertyKey[], unknown] => [["zones", zone], list]));
  }
  const seen = new Set<string>();
  for (const [at, list] of lists) {
    if (!Array.isArray(list)) continue;
    list.forEach((b: BlockLike, i) => {
      const props = b?.props;
      if (typeof props?.id === "string") {
        if (seen.has(props.id)) {
          ctx.addIssue({ code: "custom", path: [...at, i, "props", "id"], message: "must be unique in the case study" });
        }
        seen.add(props.id);
      }
      const { vimeoUrl, videoId } = props ?? {};
      if (b?.type === "Video" && typeof vimeoUrl === "string" && vimeoLink.safeParse(vimeoUrl).success && typeof videoId === "string" && !vimeoUrl.includes(`/${videoId}`)) {
        ctx.addIssue({ code: "custom", path: [...at, i, "props", "videoId"], message: "must match the id in vimeoUrl" });
      }
    });
  }
}

export const caseStudySchema = caseStudy("publish");
export const caseStudyDraftSchema = caseStudy("draft");

/** A published case study: never a baseSha, so a draft can't be passed where a published doc is meant. */
export type CaseStudy = Omit<z.infer<typeof caseStudySchema>, "baseSha">;
/** A draft: a case study that may also carry the baseSha it started from (the publish schema refuses one). */
export type DraftDoc = CaseStudy & { baseSha?: string };

/** The props of one block type, as the schema defines them: `BlockProps<"Image">`. */
export type BlockType = CaseStudy["content"][number]["type"];
export type BlockProps<T extends BlockType> = Extract<CaseStudy["content"][number], { type: T }>["props"];

export class ContentError extends Error {
  override name = "ContentError";
}

/** "images[0].alt" from ["images", 0, "alt"]. */
function fieldPath(path: PropertyKey[]): string {
  return path
    .map((key, i) => (typeof key === "number" ? `[${key}]` : `${i === 0 ? "" : "."}${String(key)}`))
    .join("");
}

/** One readable line per issue, naming the block a field belongs to. */
function describeIssue(issue: z.core.$ZodIssue, raw: unknown): string {
  const path = issue.path;
  let where = "";
  let rest = path;
  let empty = "(document)";
  const list = path[0] === "content" ? 1 : path[0] === "zones" ? 2 : 0;
  if (list && typeof path[list] === "number") {
    const index = path[list] as number;
    const container = path.slice(0, list).reduce<unknown>((node, key) => (node as Record<PropertyKey, unknown>)?.[key], raw);
    const b = (container as BlockLike[] | undefined)?.[index];
    where = `${fieldPath(path.slice(0, list + 1))} ${String(b?.type ?? "block")} ${String(b?.props?.id ?? "(no id)")}: `;
    const inProps = path[list + 1] === "props";
    rest = path.slice(list + (inProps ? 2 : 1));
    empty = inProps ? "props" : "(block)";
  }
  const field = fieldPath(rest) || empty;
  const joiner = /^(is|must|needs) /.test(issue.message) ? " " : ": ";
  return `${where}${field}${joiner}${issue.message}`;
}

/** Migrates, then validates. Throws a ContentError with one line per problem, each prefixed with the source. */
export function parseCaseStudy(raw: unknown, options: { mode: ValidationMode; source: string }): CaseStudy {
  let doc: unknown;
  try {
    doc = migrate(raw);
  } catch (error) {
    throw new ContentError(`${options.source}: ${(error as Error).message}`);
  }
  const schema = options.mode === "publish" ? caseStudySchema : caseStudyDraftSchema;
  const result = schema.safeParse(doc);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `${options.source} ${describeIssue(issue, doc)}`);
    throw new ContentError(lines.join("\n"));
  }
  return result.data as CaseStudy;
}

/**
 * Header fields with `hidden` set. offSite is Unpublish's: the page goes too, not only its row. Setting `hidden` any
 * other way drops the old mark, so a study shown again and hidden later has a working link.
 */
export function withVisibility<P extends { hidden: boolean; offSite?: boolean }>(props: P, hidden: boolean, offSite = false): P {
  const next = { ...props, hidden };
  delete next.offSite;
  if (hidden && offSite) next.offSite = true;
  return next;
}
