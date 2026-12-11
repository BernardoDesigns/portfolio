import type { ReactNode } from "react";
import { PlusGlyph } from "../icons";

type Props = {
  onAdd: () => void;
  // Whether the picker under the line is open: the line stays drawn while it is.
  open?: boolean;
  // The line alone, with no "+", where a dragged block would land.
  dropTarget?: boolean;
  // A layer anchored under the line: the block picker.
  children?: ReactNode;
};

// A line on the seam between two blocks, with a "+" that adds one. It takes no layout space: the stylesheet lays it over the gap.
export function AddBlockLine({ onAdd, open = false, dropTarget = false, children }: Props) {
  return (
    <div className="editor-add" data-open={open || undefined} data-drop={dropTarget || undefined}>
      {!dropTarget && (
        <button type="button" className="editor-add-btn" aria-label="Add block" aria-haspopup="dialog" aria-expanded={open} onClick={onAdd}>
          <PlusGlyph />
        </button>
      )}
      {children}
    </div>
  );
}
