import { renderRichText, type RichTextDoc } from "../../lib/puck/rich-text";

export function RichText({ doc }: { doc: RichTextDoc }) {
  return <div className="rich-text">{renderRichText(doc)}</div>;
}
