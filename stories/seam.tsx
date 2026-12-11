import type { ComponentProps } from "react";
import { Quote } from "@/components/blocks/Quote";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { sampleQuote, sampleSectionHeading } from "./fixtures";

// Two real blocks in the case study frame with the add line on the seam between them, and whatever it opens under it.
// Both blocks sit in the same wrapper the frame draws, so the line lies over the gap as it does on the page.
export function Seam({ onAdd = () => {}, ...line }: Partial<ComponentProps<typeof AddBlockLine>>) {
  return (
    <>
      <div className="editor-block">
        <SectionHeading {...sampleSectionHeading} />
        <AddBlockLine onAdd={onAdd} {...line} />
      </div>
      <div className="editor-block">
        <Quote {...sampleQuote} />
      </div>
    </>
  );
}
