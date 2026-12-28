/**
 * Markdown pasted into the editor (Bernardo, Dec 28, 2026: his case study scripts are written in Markdown, and pasted
 * as they were every mark had to be deleted by hand). Pure text in, text out: no DOM, so the rules are unit tested.
 * Only what the content schema holds comes out: paragraphs, headings 2 to 4, bullet and numbered lists, quotes, line
 * breaks, bold, italic, code and links. Anything else Markdown can say (a rule, a picture, a table, strikethrough)
 * keeps its words and loses its marks.
 */

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A link is kept only where the schema would keep it: an http, https or mailto address. */
const SAFE_LINK = /^(https?:\/\/|mailto:)[^\s<>"]+$/i;

const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const BULLET = /^\s*[-*+][ \t]+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)][ \t]+(.*)$/;
const QUOTE = /^ {0,3}>[ \t]?(.*)$/;
const RULE = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * Whether pasted text is written in Markdown: a line that opens as a heading, a list item, a quote or a fence, or
 * bold, italic, code or a link set inline. Plain prose answers no, and is pasted as it always was.
 */
export function looksLikeMarkdown(text: string): boolean {
  return (
    /^ {0,3}#{1,6}[ \t]+\S/m.test(text) ||
    /^\s*[-*+][ \t]+\S/m.test(text) ||
    /^\s*\d{1,3}[.)][ \t]+\S/m.test(text) ||
    /^ {0,3}>[ \t]?\S/m.test(text) ||
    /^ {0,3}(`{3,}|~{3,})/m.test(text) ||
    /(\*\*|__)\S(?:[^\n]*?\S)?\1/.test(text) ||
    /(^|[^\w*])\*[^\s*](?:[^*\n]*[^\s*])?\*(?![\w*])/.test(text) ||
    /(^|[^\w_])_[^\s_](?:[^_\n]*[^\s_])?_(?![\w_])/.test(text) ||
    /`[^`\n]+`/.test(text) ||
    /\[[^\]\n]+\]\([^)\s]+\)/.test(text)
  );
}

/**
 * One line's inline Markdown. `wrap` says how each kind is written out: as HTML for rich text, or as its bare words
 * for a field that holds plain text. Code spans are set aside first, so nothing inside one is read as a mark.
 */
function inline(text: string, html: boolean): string {
  const kept: string[] = [];
  const keep = (value: string) => `\u0000${kept.push(value) - 1}\u0000`;
  const word = (value: string) => (html ? escape(value) : value);
  let out = text.replace(/\u0000/g, "").replace(/(`+)([^`\n]|[^`\n][^\n]*?[^`\n])\1(?!`)/g, (_, __, code: string) => keep(html ? `<code>${escape(code.trim())}</code>` : code.trim()));
  // A backslash before a mark makes it a plain character.
  out = out.replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, (_, char: string) => keep(word(char)));
  out = word(out);
  // A picture keeps its description; a link keeps its words, and its address where that is safe to keep.
  out = out.replace(/!\[([^\]\n]*)\]\([^)\n]*\)/g, "$1");
  // A finished tag is set aside like a code span, so no later mark is read inside an address.
  out = out.replace(/\[([^\]\n]+)\]\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+(?:&quot;|")[^)\n]*)?\s*\)/g, (_, words: string, to: string) => {
    const href = to.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    return html && SAFE_LINK.test(href) ? `${keep(`<a href="${escape(href)}">`)}${words}${keep("</a>")}` : words;
  });
  out = out.replace(/&lt;((?:https?:\/\/|mailto:)[^\s&]+)&gt;/g, (_, to: string) => keep(html ? `<a href="${to}">${to}</a>` : to));
  const [strong, em] = html ? [["<strong>", "</strong>"], ["<em>", "</em>"]] : [["", ""], ["", ""]];
  out = out.replace(/(\*\*\*|___)(?=\S)([^\n]*?\S)\1/g, `${strong[0]}${em[0]}$2${em[1]}${strong[1]}`);
  out = out.replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, `${strong[0]}$1${strong[1]}`);
  out = out.replace(/(^|[^\w])__(?=\S)([^\n]*?\S)__(?!\w)/g, `$1${strong[0]}$2${strong[1]}`);
  out = out.replace(/\*(?=[^\s*])([^*\n]*?[^\s*])\*/g, `${em[0]}$1${em[1]}`);
  out = out.replace(/(^|[^\w])_(?=[^\s_])([^_\n]*?[^\s_])_(?!\w)/g, `$1${em[0]}$2${em[1]}`);
  out = out.replace(/~~(?=\S)([^\n]*?\S)~~/g, "$1");
  return out.replace(/\u0000(\d+)\u0000/g, (_, at: string) => kept[Number(at)]);
}

/** A paragraph's lines as one: Markdown wraps softly, and a line that ends in two spaces or a backslash breaks. */
function lines(parts: string[], html: boolean): string {
  return parts
    .map((part, at) => {
      const hard = at < parts.length - 1 && / {2,}$|\\$/.test(part);
      return inline(part.replace(/ {2,}$|\\$/, "").trim(), html) + (at === parts.length - 1 ? "" : hard && html ? "<br>" : " ");
    })
    .join("");
}

type Block = { kind: "p" | "h2" | "h3" | "h4" | "quote" | "ul" | "ol" | "code"; items: string[][] };

/** The text as blocks, in order. A list's and a quote's lines are gathered; a rule is dropped. */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  let open: Block | null = null;
  let fence: string | null = null;
  const start = (kind: Block["kind"], first: string[]) => void out.push((open = { kind, items: [first] }));
  for (const raw of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    const fenced = raw.match(FENCE);
    if (fence) {
      if (fenced && fenced[1][0] === fence[0] && fenced[1].length >= fence.length) [fence, open] = [null, null];
      else open!.items.push([raw]);
      continue;
    }
    if (fenced) {
      fence = fenced[1];
      out.push((open = { kind: "code", items: [] }));
      continue;
    }
    if (!raw.trim()) {
      open = null;
      continue;
    }
    if (RULE.test(raw)) {
      open = null;
      continue;
    }
    const heading = raw.match(HEADING);
    if (heading) {
      const level = heading[1].length;
      out.push({ kind: level <= 2 ? "h2" : level === 3 ? "h3" : "h4", items: [[heading[2]]] });
      open = null;
      continue;
    }
    const quote = raw.match(QUOTE);
    if (quote) {
      if (open?.kind === "quote") open.items[0].push(quote[1]);
      else start("quote", [quote[1]]);
      continue;
    }
    const [bullet, numbered] = [raw.match(BULLET), raw.match(NUMBERED)];
    const item = bullet ?? numbered;
    if (item) {
      const kind = bullet ? "ul" : "ol";
      if (open?.kind === kind) open.items.push([item[1]]);
      else start(kind, [item[1]]);
      continue;
    }
    // A line with no mark of its own goes on with what is open: a paragraph, a list's last item, a quote.
    if (open && open.kind !== "code") open.items[open.items.length - 1].push(raw);
    else start("p", [raw]);
  }
  return out.filter((block) => block.items.length);
}

/** Markdown as the HTML the rich text editor reads on a paste. Empty in, empty out. */
export function markdownToHtml(text: string): string {
  return blocks(text)
    .map(({ kind, items }) => {
      if (kind === "ul" || kind === "ol") return `<${kind}>${items.map((item) => `<li><p>${lines(item, true)}</p></li>`).join("")}</${kind}>`;
      if (kind === "quote") {
        // A quote's blank lines ("> " alone) part its paragraphs.
        const paragraphs = items[0].join("\n").split(/\n\s*\n/).filter((each) => each.trim());
        return `<blockquote>${paragraphs.map((each) => `<p>${lines(each.split("\n"), true)}</p>`).join("")}</blockquote>`;
      }
      if (kind === "code") return items.filter(([line]) => line.trim()).map(([line]) => `<p><code>${escape(line)}</code></p>`).join("");
      return `<${kind}>${lines(items[0], true)}</${kind}>`;
    })
    .join("");
}

/**
 * Markdown as one plain line, for a field that holds plain text (a title, a section's heading, a caption): the words,
 * with every mark gone and one space where a line ended.
 */
export function markdownToPlain(text: string): string {
  // One line that opens with a number keeps it: in a title "1. Intro" is the title, not a list.
  const one = text.trim();
  if (!one.includes("\n") && NUMBERED.test(one)) return inline(one, false).replace(/\s+/g, " ");
  return blocks(text)
    .flatMap(({ kind, items }) => (kind === "code" ? items.map(([line]) => line.trim()) : items.map((item) => lines(item, false))))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
