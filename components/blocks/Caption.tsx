import { Fragment, type ReactNode } from "react";
import type { RichText } from "../../lib/content/schema";

/**
 * What a block is handed as its caption: plain words, rich text (words with a mark or a link, lib/content/schema.ts),
 * or, on the editor's canvas, the field typed in place.
 */
export type CaptionValue = ReactNode | RichText;

type Run = { type?: string; text?: string; marks?: { type?: string; attrs?: { href?: unknown } }[] };
type Line = { content?: Run[] };

const isDoc = (caption: CaptionValue): caption is RichText =>
  typeof caption === "object" && caption !== null && (caption as { type?: unknown }).type === "doc" && Array.isArray((caption as { content?: unknown }).content);

/** A line's end. The space is not seen: it keeps two lines' words apart where they are read as one (the larger view). */
const lineEnd = (
  <>
    {" "}
    <br />
  </>
);

/** One run of a caption's words inside its marks, the link aside. A mark the caption does not know keeps its words. */
function run({ type, text, marks = [] }: Run): ReactNode {
  if (type === "hardBreak") return lineEnd;
  return marks.reduceRight<ReactNode>((inside, mark) => {
    if (mark.type === "bold") return <strong>{inside}</strong>;
    if (mark.type === "italic") return <em>{inside}</em>;
    if (mark.type === "underline") return <u>{inside}</u>;
    return inside;
  }, typeof text === "string" ? text : "");
}

const linkOf = ({ marks = [] }: Run): string => {
  const href = marks.find((mark) => mark.type === "link")?.attrs?.href;
  return typeof href === "string" ? href : "";
};

/**
 * A line's runs, with the runs of one link inside one `<a>`: a link with a bold word in it is one link, one stop for the
 * Tab key and one arrow. A link in a caption opens in another tab (Bernardo, Dec 30, 2026), a page's address that is:
 * an email link opens the mail app, and would leave an empty tab behind.
 */
function line(runs: Run[]): ReactNode {
  // A break at either end of a line is an empty line, and not drawn. (No findLastIndex: a video's caption is drawn in
  // the browser too, and an older Safari has none.)
  const kept = [...runs];
  while (kept[0]?.type === "hardBreak") kept.shift();
  while (kept[kept.length - 1]?.type === "hardBreak") kept.pop();
  const groups: { href: string; runs: Run[] }[] = [];
  for (const part of kept) {
    const href = linkOf(part);
    const last = groups[groups.length - 1];
    if (last && last.href === href) last.runs.push(part);
    else groups.push({ href, runs: [part] });
  }
  return groups.map((group, at) => {
    const inside = group.runs.map((part, key) => <Fragment key={key}>{run(part)}</Fragment>);
    if (!group.href) return <Fragment key={at}>{inside}</Fragment>;
    const page = !/^mailto:/i.test(group.href);
    return (
      <a key={at} href={group.href} {...(page ? { target: "_blank", rel: "noreferrer" } : {})}>
        {inside}
      </a>
    );
  });
}

/** A caption ready to draw: rich text as its words, marks and links, one line under another; anything else as it is. */
export function captionNode(caption: CaptionValue): ReactNode {
  if (!isDoc(caption)) return caption as ReactNode;
  const lines = (caption.content as Line[]).filter((of) => (of.content ?? []).some((part) => part.type !== "hardBreak"));
  return lines.map((of, at) => (
    <Fragment key={at}>
      {at > 0 ? lineEnd : null}
      {line(of.content ?? [])}
    </Fragment>
  ));
}

/**
 * A block's caption, under what it captions (Bernardo, Dec 29, 2026: every block takes its caption the way the slide
 * show does). On the page it is there only when it says something. On the editor's canvas `caption` is the field typed
 * in place, there once the block has what it shows (`filled`). Centered by the stylesheet.
 */
export function Caption({ caption, editing, filled = true }: { caption?: CaptionValue; editing?: boolean; filled?: boolean }) {
  const shown = editing ? filled && caption != null && caption !== false : typeof caption === "string" || isDoc(caption) ? captionWords(caption) !== "" : Boolean(caption);
  return shown ? <figcaption>{captionNode(caption)}</figcaption> : null;
}

/** The caption's words where a name is needed (a link, a player's title): on the canvas it is a field, and names nothing. */
export function captionWords(caption: CaptionValue): string {
  if (typeof caption === "string") return caption.trim();
  if (!isDoc(caption)) return "";
  // Its lines as one, a space where a line ends. Written here, not taken from the schema: a block is on the public
  // page, and the schema's own code is not.
  const words = (of: Line) => (of.content ?? []).map((part) => (part.type === "hardBreak" ? " " : (part.text ?? ""))).join("");
  return (caption.content as Line[]).map(words).join(" ").replace(/\s+/g, " ").trim();
}
