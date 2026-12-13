import { BeforeAfter } from "../../components/blocks/BeforeAfter";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { Divider } from "../../components/blocks/Divider";
import { Gallery } from "../../components/blocks/Gallery";
import { Image } from "../../components/blocks/Image";
import { Metrics } from "../../components/blocks/Metrics";
import { Quote } from "../../components/blocks/Quote";
import { RichText } from "../../components/blocks/RichText";
import { SectionHeading } from "../../components/blocks/SectionHeading";
import { Spacer } from "../../components/blocks/Spacer";
import { Video } from "../../components/blocks/Video";
import type { BlockProps, BlockType, CaseStudy } from "../content/schema";
import type { ReactNode } from "react";
import type { Config } from "./adapter";
import { renderRichText } from "./rich-text";

type RootProps = CaseStudy["root"]["props"];

/** The study's article: its header, then the blocks. `frame` wraps the header: the editor puts it in a frame. */
export const studyArticle = (
  { children, title, client, role, year, summary, cover, metrics }: Pick<RootProps, "title" | "client" | "role" | "year" | "summary" | "cover" | "metrics"> & {
    children: ReactNode;
  },
  frame = (header: ReactNode) => header,
) => (
  <article>
    {frame(<CaseStudyHeader title={title} client={client} role={role} year={year} summary={renderRichText(summary)} cover={cover} metrics={metrics} />)}
    {children}
  </article>
);

/**
 * The canvas keeps the public layout: app/(site)/work/[slug]/layout.tsx's <main>, with its seams and gutters. Its
 * italics (Archivo Italic's variable) are added where the canvas and sign-in render it: next/font can't load here, in
 * unit tests and the public render.
 */
export const EDITOR_MAIN = "seam case-study";
/** A block's props without the id, which Puck adds itself. */
type Props<T extends BlockType> = Omit<BlockProps<T>, "id">;

/** Image refs and lists of them need real editors (media pickers come later). Until then, these stubs. */
const stub = { type: "custom", render: () => <></> } as const;
const select = (values: string[]) => ({ type: "select", options: values.map((value) => ({ label: value, value })) }) as const;
const sizes = select(["sm", "md", "lg"]);
/**
 * Typed on the canvas. Only for fields a block prints as is: the editor hands the render an element, not a string, so
 * a field the block trims or tests (Quote's attribution and role) stays in the side panel.
 */
const inline = { type: "text", contentEditable: true } as const;
/**
 * Rich text on the canvas, limited to what the schema allows. The stored doc is Tiptap JSON; editor-data.ts converts
 * it to the HTML this field reads, and back on save.
 */
const richtext = {
  type: "richtext" as const,
  contentEditable: true,
  options: {
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    textAlign: false,
    heading: { levels: [2, 3, 4] as (2 | 3 | 4)[] },
  } as const,
};

/** Every launch block. */
export const puckConfig: Config<{
  components: {
    SectionHeading: Props<"SectionHeading">;
    RichText: Props<"RichText">;
    Image: Props<"Image">;
    Gallery: Props<"Gallery">;
    Video: Props<"Video">;
    BeforeAfter: Props<"BeforeAfter">;
    Quote: Props<"Quote">;
    Metrics: Props<"Metrics">;
    Divider: Props<"Divider">;
    Spacer: Props<"Spacer">;
  };
  root: RootProps;
}> = {
  components: {
    SectionHeading: {
      // A placeholder, so an empty eyebrow on the canvas reads as a slot to fill rather than a stray gap.
      fields: { eyebrow: { ...inline, placeholder: "Eyebrow" }, title: inline, anchor: { type: "text" } },
      render: SectionHeading,
    },
    RichText: { fields: { doc: stub }, render: RichText },
    Image: {
      fields: {
        image: stub,
        caption: { type: "text" },
        size: select(["inline", "wide", "full"]),
      },
      render: Image,
    },
    Gallery: {
      fields: { layout: stub, columns: { type: "number", min: 2, max: 4 }, images: stub },
      render: Gallery,
    },
    Video: {
      fields: {
        vimeoUrl: { type: "text" },
        videoId: { type: "text" },
        hash: { type: "text" },
        mode: select(["player", "loop"]),
        poster: stub,
        aspect: { type: "number" },
        caption: { type: "text" },
      },
      // A client component: pass only the content props. Puck's own `puck` prop holds functions, which can't cross to the client.
      render: ({ videoId, hash, mode, poster, caption, placement }) => (
        <Video videoId={videoId} hash={hash} mode={mode} poster={poster} caption={caption} placement={placement} />
      ),
    },
    BeforeAfter: {
      fields: { before: stub, after: stub, labels: stub, startPosition: { type: "number", min: 0, max: 100 } },
      render: BeforeAfter,
    },
    Quote: {
      fields: { text: { type: "textarea", contentEditable: true }, attribution: { type: "text" }, role: { type: "text" } },
      render: Quote,
    },
    Metrics: {
      fields: { items: stub, method: stub },
      // The method footnote, bare until the site lane styles it.
      render: ({ id, items, method, placement }) => (
        <>
          <Metrics id={id} items={items} placement={placement} />
          {method ? <p><small>{method}</small></p> : null}
        </>
      ),
    },
    Divider: { fields: { size: sizes }, render: Divider },
    Spacer: { fields: { size: sizes }, render: Spacer },
  },
  root: {
    fields: {
      title: inline,
      client: inline,
      role: inline,
      year: { type: "number", min: 1990, max: 2100 },
      summary: stub,
      cover: stub,
      tags: stub,
      order: stub,
      hidden: stub,
      // Data only until the settings popover gives them a home.
      promise: stub,
      hoverLine: stub,
      // Typed in place on the hero; added and removed in the study's settings.
      metrics: { type: "array", max: 3, arrayFields: { value: inline, label: inline } },
      seo: stub,
    },
    render: (props) => studyArticle(props),
  },
};

/**
 * The editor's config: the same, with rich text typed on the canvas. Only the editor gets it. Puck's Render applies
 * a richtext field's transform too, and the public page holds Tiptap JSON, not the HTML that field expects.
 */
export const editorConfig: typeof puckConfig = {
  ...puckConfig,
  components: { ...puckConfig.components, RichText: { ...puckConfig.components.RichText, fields: { doc: richtext } } },
  root: {
    ...puckConfig.root,
    fields: { ...puckConfig.root!.fields!, summary: richtext },
    render: (props) => <main className={EDITOR_MAIN}>{studyArticle(props)}</main>,
  },
};
