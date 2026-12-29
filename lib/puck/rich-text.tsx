import { renderJSONContentToReactElement } from "@tiptap/static-renderer/json/react";
import type { ReactNode } from "react";
import type { CaseStudy } from "../content/schema";
import { leavesSite } from "../content/urls";

export type RichTextDoc = CaseStudy["root"]["props"]["summary"];

/** Tiptap JSON to bare semantic HTML on the server. Only the nodes and marks the schema allows. */
const render = renderJSONContentToReactElement({
  nodeMapping: {
    doc: ({ children }) => <>{children}</>,
    paragraph: ({ children }) => <p>{children}</p>,
    heading: ({ node, children }) => {
      const Tag = `h${node.attrs?.level}` as "h2" | "h3" | "h4";
      return <Tag>{children}</Tag>;
    },
    bulletList: ({ children }) => <ul>{children}</ul>,
    orderedList: ({ children }) => <ol>{children}</ol>,
    listItem: ({ children }) => <li>{children}</li>,
    blockquote: ({ children }) => <blockquote>{children}</blockquote>,
    hardBreak: () => <br />,
    text: ({ node }) => <>{node.text}</>,
  },
  markMapping: {
    bold: ({ children }) => <strong>{children}</strong>,
    italic: ({ children }) => <em>{children}</em>,
    underline: ({ children }) => <u>{children}</u>,
    code: ({ children }) => <code>{children}</code>,
    // A link to another site opens in a new tab, and wears the arrow (the Links rules in globals.css). One of this site's own stays in the tab.
    link: ({ mark, children }) => {
      const href = mark.attrs?.href;
      return leavesSite(href) ? (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ) : (
        <a href={href}>{children}</a>
      );
    },
  },
  // The schema does not check marks, so an unknown one keeps its text instead of failing the page.
  unhandledMark: ({ children }) => <>{children}</>,
});

/** In the editor, Puck hands the render its own inline editor (an element) instead of the doc: pass that through. */
export function renderRichText(doc: RichTextDoc): ReactNode {
  if ((doc as { type?: unknown })?.type !== "doc") return doc as unknown as ReactNode;
  return render({ content: doc });
}
