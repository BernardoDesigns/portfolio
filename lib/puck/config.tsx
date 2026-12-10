import { RichText } from "../../components/blocks/RichText";
import { SectionHeading } from "../../components/blocks/SectionHeading";
import type { CaseStudy } from "../content/schema";
import type { Config } from "./adapter";
import { renderRichText, type RichTextDoc } from "./rich-text";

type RootProps = CaseStudy["root"]["props"];

/** The launch blocks that exist so far. The other eight arrive in later slices and render nothing until then. */
export const puckConfig: Config<{
  components: {
    SectionHeading: { eyebrow?: string; title: string; anchor?: string };
    RichText: { doc: RichTextDoc };
  };
  root: RootProps;
}> = {
  components: {
    SectionHeading: {
      fields: { eyebrow: { type: "text" }, title: { type: "text" }, anchor: { type: "text" } },
      render: SectionHeading,
    },
    RichText: {
      // Tiptap JSON is not a text or textarea field. The editor slice replaces this stub with the Tiptap editor.
      fields: { doc: { type: "custom", render: () => <></> } },
      render: RichText,
    },
  },
  root: {
    render: ({ children, title, client, role, year, summary, cover }) => (
      <article>
        <header>
          <h1>{title}</h1>
          <dl>
            <dt>Client</dt>
            <dd>{client}</dd>
            <dt>Role</dt>
            <dd>{role}</dd>
            <dt>Year</dt>
            <dd>{year}</dd>
          </dl>
          {renderRichText(summary)}
          {/* eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML */}
          <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} />
        </header>
        {children}
      </article>
    ),
  },
};
