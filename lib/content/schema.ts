import { z } from "zod";
import { CURRENT_SCHEMA_VERSION, migrate } from "./migrations";

/**
 * Drafts may be half written: empty titles, empty alt text, empty galleries.
 * Publish holds the full bar. Everything else is the same shape in both modes.
 */
export type ValidationMode = "draft" | "publish";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Media is referenced by URL, never embedded: an https URL or a path on this site. */
const mediaSrc = z
  .string()
  .refine((src) => src.startsWith("https://") || (src.startsWith("/") && !src.startsWith("//")), {
    error: "must be an https URL or a site path, never embedded data",
  });

const required = (mode: ValidationMode) =>
  mode === "publish" ? z.string().trim().min(1, { error: "is required" }) : z.string();

/** An optional text field that, when filled, must match a pattern. An emptied field ("") is fine. */
const optionalPattern = (pattern: RegExp, error: string) =>
  z.string().refine((value) => value === "" || pattern.test(value), { error }).optional();

const pixels = z.number().int().positive();

const imageRef = (mode: ValidationMode) =>
  z.strictObject({
    src: mediaSrc,
    alt: required(mode),
    width: pixels,
    height: pixels,
    focalPoint: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  });

// Rich text is Tiptap JSON. Only the node types are checked, not attrs or marks.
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

const richTextNode: z.ZodType<RichTextNode> = z.lazy(() =>
  z
    .looseObject({
      type: z.enum(RICH_TEXT_NODES),
      attrs: z.record(z.string(), z.unknown()).optional(),
      content: z.array(richTextNode).optional(),
    })
    .refine((node) => node.type !== "heading" || [2, 3, 4].includes(node.attrs?.level as number), {
      error: "heading level must be 2, 3 or 4",
    }),
);

const richTextDoc = z.strictObject({
  type: z.literal("doc"),
  content: z.array(richTextNode),
});

const size = z.enum(["sm", "md", "lg"]);
const blockId = z.string().min(1, { error: "is required" });

const block = (mode: ValidationMode) => {
  const image = imageRef(mode);
  const def = <T extends string, P extends z.ZodRawShape>(type: T, props: P) =>
    z.strictObject({ type: z.literal(type), props: z.strictObject({ id: blockId, ...props }) });

  return z.discriminatedUnion("type", [
    def("SectionHeading", {
      eyebrow: z.string().optional(),
      title: required(mode),
      anchor: optionalPattern(SLUG, "must be lowercase words joined by hyphens"),
    }),
    def("RichText", { doc: richTextDoc }),
    def("Image", {
      image,
      caption: z.string().optional(),
      size: z.enum(["inline", "wide", "full"]),
    }),
    def("Gallery", {
      layout: z.literal("grid"),
      columns: z.number().int().min(2).max(4),
      images: mode === "publish" ? z.array(image).min(1, { error: "needs at least one image" }) : z.array(image),
    }),
    def("Video", {
      vimeoUrl: z.url({ hostname: /^(www\.|player\.)?vimeo\.com$/, error: "must be a vimeo.com link" }),
      videoId: z.string().regex(/^\d+$/, { error: "must be the numeric Vimeo id" }),
      hash: optionalPattern(/^[0-9a-f]+$/, "must be the unlisted hash from the link"),
      mode: z.enum(["player", "loop"]),
      poster: z.strictObject({ src: mediaSrc, width: pixels, height: pixels }),
      aspect: z.number().positive(),
      caption: z.string().optional(),
    }),
    def("BeforeAfter", {
      before: image,
      after: image,
      labels: z.strictObject({ before: z.string(), after: z.string() }),
      startPosition: z.number().min(0).max(100),
    }),
    def("Quote", {
      text: required(mode),
      attribution: z.string().optional(),
      role: z.string().optional(),
    }),
    def("Metrics", {
      items: z.array(z.strictObject({ value: required(mode), label: required(mode) })).min(1),
    }),
    def("Divider", { size }),
    def("Spacer", { size }),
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
          summary: richTextDoc,
          cover: imageRef(mode),
          tags: z.array(z.string()),
          order: z.number().int(),
          hidden: z.boolean(),
          seo: z.strictObject({
            title: z.string(),
            description: z.string(),
            ogImage: imageRef(mode).nullable(),
          }),
        }),
      }),
      content: blocks,
      zones: z.record(z.string(), blocks),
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
      if (b?.type === "Video" && typeof vimeoUrl === "string" && typeof videoId === "string" && !vimeoUrl.includes(`/${videoId}`)) {
        ctx.addIssue({ code: "custom", path: [...at, i, "props", "videoId"], message: "must match the id in vimeoUrl" });
      }
    });
  }
}

export const caseStudySchema = caseStudy("publish");
export const caseStudyDraftSchema = caseStudy("draft");

export type CaseStudy = z.infer<typeof caseStudySchema>;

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
