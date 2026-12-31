import { BeforeAfter } from "../../components/blocks/BeforeAfter";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { Divider } from "../../components/blocks/Divider";
import { Embed } from "../../components/blocks/Embed";
import { Image } from "../../components/blocks/Image";
import { RichText } from "../../components/blocks/RichText";
import { SlideShow } from "../../components/blocks/SlideShow";
import { SectionHeading } from "../../components/blocks/SectionHeading";
import { Spacer } from "../../components/blocks/Spacer";
import { Video } from "../../components/blocks/Video";
import { figmaCard, figmaEmbedSrc } from "../content/figma";
import { pageName, pageSrc } from "../content/pages";
import { widgetOf } from "../content/widgets";
import { MAX_SLIDES } from "../content/slides";
import type { BlockProps, BlockType, CaseStudy } from "../content/schema";
import type { ReactNode } from "react";
import type { Config } from "./adapter";
import { renderRichText } from "./rich-text";
import { CaptionLink, EndingLink } from "./rich-extensions";

type RootProps = CaseStudy["root"]["props"];

/**
 * What the editor adds to the header, none of it on the public page. `frame` wraps the header; `headline` draws a title
 * that isn't a string (the inline field), so FitHeadline loads only on the canvas; `labelSlot` stands in for the labels' line so they can be picked in place; `addMetric` and `removeMetric` are the hero numbers' controls.
 */
export type HeaderSlots = {
  frame?: (header: ReactNode) => ReactNode;
  headline?: (title: ReactNode) => ReactNode;
  labelSlot?: ReactNode;
  /** The header anchor, drawn from the study's slug, which the root's props don't hold: whoever renders the study passes it. */
  anchor?: ReactNode;
  addMetric?: ReactNode;
  removeMetric?: (index: number) => ReactNode;
};

/** The study's article: its header, then the blocks. */
export const studyArticle = (
  { children, title, client, role, detail, summary, labels, metrics }: Pick<RootProps, "title" | "client" | "role" | "detail" | "summary" | "labels" | "metrics"> & {
    children: ReactNode;
  },
  { frame = (header) => header, ...slots }: HeaderSlots = {},
) => (
  <article>
    {frame(<CaseStudyHeader title={title} client={client} role={role} detail={detail} summary={renderRichText(summary)} labels={labels} metrics={metrics} {...slots} />)}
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
/**
 * Typed on the canvas. Only for fields a block prints as is: the editor hands the render an element, not a string, so
 * a field the block trims or tests  stays in the side panel.
 */
const inline = { type: "text", contentEditable: true } as const;
/**
 * A caption on the public page: the stored words or rich text, drawn by the block (components/blocks/Caption.tsx). No
 * field of Puck's: its Render would run a field's transform on it.
 */
const caption = stub;
/**
 * A caption in the editor, typed under what it captions (Bernardo, Dec 29, 2026: every block takes its caption the way
 * the slide show does), with the text menu's marks and links (Dec 30, 2026: "on all caption fields I want the full text
 * edit menu that lets me add a link"). Lines of text only: no heading, list or quote fits under a picture. The words
 * "Add caption here (optional)" are the stylesheet's, on the canvas only, and a caption left empty is not on the page.
 * editor-data.ts converts the stored caption to the HTML this field reads, and back on save.
 */
export const captionField = {
  type: "richtext" as const,
  contentEditable: true,
  options: {
    blockquote: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    heading: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    textAlign: false,
    link: false,
  } as const,
  tiptap: { extensions: [CaptionLink] },
};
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
    textAlign: false,
    heading: { levels: [2, 3, 4] as (2 | 3 | 4)[] },
    // Ours in its place: a link that ends where its words end (rich-extensions.ts).
    link: false,
  } as const,
  tiptap: { extensions: [EndingLink] },
};

/** Every launch block. */
export const puckConfig: Config<{
  components: {
    SectionHeading: Props<"SectionHeading">;
    RichText: Props<"RichText">;
    Image: Props<"Image">;
    Video: Props<"Video">;
    BeforeAfter: Props<"BeforeAfter">;
    SlideShow: Props<"SlideShow">;
    Embed: Props<"Embed">;
    Divider: Props<"Divider">;
    Spacer: Props<"Spacer">;
  };
  root: RootProps;
}> = {
  components: {
    SectionHeading: {
      // Placeholders, so an empty eyebrow reads as a slot to fill, and an empty title has a box to click into at all (with no
      // text and no placeholder Puck's inline field is zero wide: a new heading could not be typed).
      fields: { eyebrow: { ...inline, placeholder: "Eyebrow" }, title: { ...inline, placeholder: "Heading" }, anchor: { type: "text" } },
      render: SectionHeading,
    },
    RichText: { fields: { doc: stub }, render: RichText },
    Image: {
      fields: {
        image: stub,
        caption,
        size: select(["inline", "wide", "full"]),
      },
      render: Image,
    },
    Video: {
      fields: {
        vimeoUrl: { type: "text" },
        videoId: { type: "text" },
        hash: { type: "text" },
        mode: select(["player", "loop"]),
        poster: stub,
        aspect: { type: "number" },
        caption,
      },
      // A client component: pass only the content props. Puck's own `puck` prop holds functions, which can't cross to the client.
      render: ({ videoId, hash, mode, poster, caption, placement, shape, puck }) => (
        <Video videoId={videoId} hash={hash} mode={mode} poster={poster} caption={caption} placement={placement} shape={shape} editing={puck?.isEditing} />
      ),
    },
    BeforeAfter: {
      fields: { before: stub, after: stub, labels: stub, startPosition: { type: "number", min: 0, max: 100 } },
      render: ({ puck, ...props }) => <BeforeAfter {...props} editing={puck?.isEditing} />,
    },
    SlideShow: {
      // The images come by drop or the file chooser (lib/puck/batch.ts); each caption is typed under its image.
      fields: { slides: { type: "array", max: MAX_SLIDES, arrayFields: { image: stub, caption } } },
      // The box is a client component: only the content props and whether this is the canvas cross to it.
      render: ({ slides, placement, shape, puck }) => <SlideShow slides={slides} placement={placement} shape={shape} editing={puck?.isEditing} />,
    },
    Embed: {
      fields: { url: { type: "text" }, title: { type: "text" }, aspect: { type: "number" }, poster: stub, caption },
      // The frame's address is made here from the stored link, so the page only ever frames Figma's own embed host.
      // A Make link is a poster card: nothing of it is framed until its button is pressed, and a Make file never is.
      // A trusted widget's address (widgets.ts) is the one other thing framed: in its own, tighter frame, from the list's address.
      render: ({ url, title, aspect, caption, placement, poster, puck }) => {
        const editing = puck?.isEditing;
        const widget = widgetOf(url);
        if (widget) return <Embed src="" widget={widget} title={title ?? ""} aspect={aspect} caption={caption} editing={editing} placement={placement} />;
        const make = figmaCard(url);
        const still = make && poster?.src ? { src: poster.src, alt: poster.alt, width: poster.width, height: poster.height } : undefined;
        // Any other https page is framed as it is (pages.ts), in the same locked frame, named by its site when untitled.
        const page = make || figmaEmbedSrc(url) ? undefined : pageSrc(url);
        if (page) return <Embed src={page} title={title || pageName(url)} aspect={aspect} caption={caption} editing={editing} placement={placement} />;
        return <Embed src={make?.src ?? figmaEmbedSrc(url) ?? ""} card={make?.card} poster={still} title={title ?? ""} aspect={aspect} caption={caption} editing={editing} placement={placement} />;
      },
    },
    // Sized by their corner points, so neither has a field in Settings.
    Divider: { fields: { space: { type: "number" } }, render: ({ space, placement }) => <Divider space={space} placement={placement} /> },
    Spacer: { fields: { height: { type: "number" } }, render: ({ height, placement }) => <Spacer height={height} placement={placement} /> },
  },
  root: {
    fields: {
      title: inline,
      client: inline,
      role: inline,
      // The eyebrow's third label (Bernardo, Dec 28, 2026): typed in place, and not drawn on the page while it is empty.
      detail: inline,
      // Stored but shown nowhere since the eyebrow lost it (Bernardo, Dec 25, 2026).
      year: { type: "number", min: 1990, max: 2100 },
      summary: stub,
      tags: stub,
      labels: stub,
      order: stub,
      hidden: stub,
      offSite: stub,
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
  components: {
    ...puckConfig.components,
    RichText: { ...puckConfig.components.RichText, fields: { doc: richtext } },
    Image: { ...puckConfig.components.Image, fields: { ...puckConfig.components.Image.fields!, caption: captionField } },
    Video: { ...puckConfig.components.Video, fields: { ...puckConfig.components.Video.fields!, caption: captionField } },
    Embed: { ...puckConfig.components.Embed, fields: { ...puckConfig.components.Embed.fields!, caption: captionField } },
    SlideShow: { ...puckConfig.components.SlideShow, fields: { slides: { type: "array", max: MAX_SLIDES, arrayFields: { image: stub, caption: captionField } } } },
  },
  root: {
    ...puckConfig.root,
    fields: { ...puckConfig.root!.fields!, summary: richtext },
    render: (props) => <main className={EDITOR_MAIN}>{studyArticle(props)}</main>,
  },
};
