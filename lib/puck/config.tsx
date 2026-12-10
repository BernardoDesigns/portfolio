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
import type { Config } from "./adapter";
import { renderRichText } from "./rich-text";

type RootProps = CaseStudy["root"]["props"];
/** A block's props without the id, which Puck adds itself. */
type Props<T extends BlockType> = Omit<BlockProps<T>, "id">;

/** Tiptap JSON, image refs and lists of them need real editors. The editor slice replaces these stubs. */
const stub = { type: "custom", render: () => <></> } as const;
const select = (values: string[]) => ({ type: "select", options: values.map((value) => ({ label: value, value })) }) as const;
const sizes = select(["sm", "md", "lg"]);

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
      fields: { eyebrow: { type: "text" }, title: { type: "text" }, anchor: { type: "text" } },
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
      render: ({ videoId, hash, mode, poster, caption }) => (
        <Video videoId={videoId} hash={hash} mode={mode} poster={poster} caption={caption} />
      ),
    },
    BeforeAfter: {
      fields: { before: stub, after: stub, labels: stub, startPosition: { type: "number", min: 0, max: 100 } },
      render: BeforeAfter,
    },
    Quote: {
      fields: { text: { type: "textarea" }, attribution: { type: "text" }, role: { type: "text" } },
      render: Quote,
    },
    Metrics: { fields: { items: stub }, render: Metrics },
    Divider: { fields: { size: sizes }, render: Divider },
    Spacer: { fields: { size: sizes }, render: Spacer },
  },
  root: {
    render: ({ children, title, client, role, year, summary, cover }) => (
      <article>
        <CaseStudyHeader title={title} client={client} role={role} year={year} summary={renderRichText(summary)} cover={cover} />
        {children}
      </article>
    ),
  },
};
