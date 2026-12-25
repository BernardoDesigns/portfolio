import type { Ref } from "react";

/** The preview window's empty box, behind the dot. `previewWindow` fills it, measures it and opens it. */
export function PreviewSheet({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="home-preview">
      <div className="home-preview-sheet">
        <div className="home-preview-copy">
          <p className="home-preview-labels" />
          <p className="home-preview-meta" />
          <p className="home-preview-title" />
          <p className="home-preview-summary" />
        </div>
      </div>
    </div>
  );
}
