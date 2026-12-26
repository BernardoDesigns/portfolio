import { startingPlacement, type Placement } from "./layout";

export const CURRENT_SCHEMA_VERSION = 4;

type RawDoc = Record<string, unknown>;
type Migration = (doc: RawDoc) => RawDoc;

/**
 * Keyed by the version a step upgrades from: migrations[1] turns a v1 doc into v2.
 * Bumping CURRENT_SCHEMA_VERSION means adding the step that reaches it.
 */
const migrations: Record<number, Migration> = {
  1: v1ToV2,
  2: v2ToV3,
  3: v3ToV4,
};

type RawBlock = { type?: unknown; props?: RawDoc };
type Metric = { value: string; label: string };

/**
 * v2 cuts the Metrics, Quote and Gallery blocks (Dec 13 2026). Their content is kept where it has a home:
 * - Metrics: the first 3 filled numbers become the hero's `metrics`, unless the study already has some.
 * - Quote: a Text block holding the quote, with its attribution and role on a line under it.
 * - Gallery: one Image block per image, in order, on the gallery's columns.
 */
function v1ToV2(doc: RawDoc): RawDoc {
  const found: Metric[] = [];
  const upgrade = (blocks: unknown) =>
    Array.isArray(blocks)
      ? (blocks as RawBlock[]).flatMap((block): RawBlock[] => {
          const props = (block?.props ?? {}) as RawDoc;
          if (block?.type === "Metrics") {
            for (const item of Array.isArray(props.items) ? (props.items as Partial<Metric>[]) : []) {
              if (item?.value || item?.label) found.push({ value: String(item.value ?? ""), label: String(item.label ?? "") });
            }
            return [];
          }
          if (block?.type === "Quote") return [{ type: "RichText", props: { id: props.id, doc: quoteDoc(props), ...placed(props) } }];
          if (block?.type === "Gallery") {
            const images = Array.isArray(props.images) ? props.images : [];
            return images.map((image, i) => ({ type: "Image", props: { id: `${props.id}-${i + 1}`, image, size: "inline", ...placed(props) } }));
          }
          return [block];
        })
      : blocks;

  const content = upgrade(doc.content);
  const zones = isRecord(doc.zones) ? Object.fromEntries(Object.entries(doc.zones).map(([zone, blocks]) => [zone, upgrade(blocks)])) : doc.zones;
  const root = isRecord(doc.root) ? doc.root : {};
  const rootProps = isRecord(root.props) ? root.props : {};
  const metrics = rootProps.metrics ?? (found.length ? found.slice(0, 3) : undefined);
  return { ...doc, content, zones, root: { ...root, props: { ...rootProps, ...(metrics ? { metrics } : {}) } } };
}

/**
 * v3 gives every content block columns of its own (Dec 15 2026). Until then a block stored none unless it had been
 * resized, and the stylesheet stood it on default columns. A block with a placement is never touched. One is also left
 * as it was where its new columns would pull it, or the block after it, into one row: the page's rows stay the rows.
 */
function v2ToV3(doc: RawDoc): RawDoc {
  const columns = (block: RawBlock | undefined) => (isRecord(block?.props) && isRecord(block.props.placement) ? (block.props.placement as Placement) : undefined);
  const place = (blocks: unknown) => {
    if (!Array.isArray(blocks)) return blocks;
    let reach = 12;
    return (blocks as RawBlock[]).map((block, index) => {
      const next = columns(blocks[index + 1]);
      const start = columns(block) ? undefined : startingPlacement(String(block?.type), block?.props?.size);
      const fits = start && start.start <= reach && !(next && next.start > start.start + start.span - 1);
      const now = fits ? start : columns(block);
      reach = now ? now.start + now.span - 1 : 12;
      return fits ? { ...block, props: { ...block.props, placement: start } } : block;
    });
  };
  const zones = isRecord(doc.zones) ? Object.fromEntries(Object.entries(doc.zones).map(([zone, blocks]) => [zone, place(blocks)])) : doc.zones;
  return { ...doc, content: place(doc.content), zones };
}

/** What Small, Medium and Large were, in pixels (the stylesheet's .divider-* and .spacer-* until v4). */
const ROOM: Record<string, number> = { sm: 24, md: 48, lg: 96 };
/** A Divider's room starts at 32 (the page's own gap between blocks), so a Small one grows by 8 a side. */
const DIVIDER_MIN = 32;

/**
 * v4 sizes a Divider and a Spacer by their corner points (Dec 17 2026), not by Small, Medium or Large in a menu: a
 * Divider keeps the room above and below its rule as `space`, a Spacer its `height`, both in pixels. Each keeps the
 * size it had, but a Small Divider: its 24 becomes 32, the least a Divider's room can be. Neither is given columns: with none it is the whole row, as before.
 */
function v3ToV4(doc: RawDoc): RawDoc {
  const sized = (blocks: unknown) =>
    Array.isArray(blocks)
      ? (blocks as RawBlock[]).map((block) => {
          if (block?.type !== "Divider" && block?.type !== "Spacer") return block;
          const { size, ...props } = (block.props ?? {}) as RawDoc;
          const px = ROOM[String(size)] ?? ROOM.md;
          return { ...block, props: block.type === "Divider" ? { space: Math.max(DIVIDER_MIN, px), ...props } : { height: px, ...props } };
        })
      : blocks;
  const zones = isRecord(doc.zones) ? Object.fromEntries(Object.entries(doc.zones).map(([zone, blocks]) => [zone, sized(blocks)])) : doc.zones;
  return { ...doc, content: sized(doc.content), zones };
}

const placed = (props: RawDoc) => (props.placement ? { placement: props.placement } : {});

const paragraph = (text: string) => ({ type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) });

function quoteDoc(props: RawDoc) {
  const by = [props.attribution, props.role].filter((part) => typeof part === "string" && part.trim()).join(", ");
  const quote = { type: "blockquote", content: [paragraph(String(props.text ?? ""))] };
  return { type: "doc", content: by ? [quote, paragraph(by)] : [quote] };
}

function isRecord(value: unknown): value is RawDoc {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Upgrades a raw case study to the current schemaVersion. Runs on every read, before validation. */
export function migrate(raw: unknown): RawDoc {
  if (!isRecord(raw)) {
    throw new Error("a case study must be a JSON object");
  }
  const version = raw.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new Error(`schemaVersion is missing or invalid (got ${JSON.stringify(version) ?? "nothing"})`);
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `schemaVersion ${version} is newer than this site reads (${CURRENT_SCHEMA_VERSION})`,
    );
  }

  let doc = raw;
  for (let from = version; from < CURRENT_SCHEMA_VERSION; from++) {
    const step = migrations[from];
    if (!step) {
      throw new Error(`no migration from schemaVersion ${from} to ${from + 1}`);
    }
    doc = { ...step(doc), schemaVersion: from + 1 };
  }
  return withoutRetired(doc);
}

/**
 * Root fields the editor offered once and no page ever read (Dec 19, 2026): the header's two-part promise and the
 * hover line. None was ever published; a draft that still holds one loses it on its next read instead of becoming
 * unreadable under the strict root.
 * `cover` joined them on Dec 25, 2026 (Bernardo: "lets lose all the current cover / poster images"; the header anchor
 * takes its place): a published study, a locked one or a draft that still holds a cover loses it on its next read.
 */
const RETIRED = ["promise", "hoverLine", "cover"];
function withoutRetired(doc: RawDoc): RawDoc {
  const root = doc.root;
  if (!isRecord(root) || !isRecord(root.props) || !RETIRED.some((key) => key in (root.props as object))) return doc;
  const props = { ...(root.props as Record<string, unknown>) };
  for (const key of RETIRED) delete props[key];
  return { ...doc, root: { ...root, props } };
}
