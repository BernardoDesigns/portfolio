import type { CSSProperties } from "react";

// How far a slow job has come: a number from 0 to 1 while it can be counted (a file on its way up), and null while it
// can't (the server making an image's web sizes), when the line sweeps instead of filling.
export type Progress = { value: number | null; words: string };

type Props = {
  value: number | null;
  // What the job is, as "Uploading 42%". With words the line is a progressbar by that name and shows them under itself.
  // With none it is drawn only: the place it sits in says the same in a status line of its own.
  words?: string;
  // Where it sits, when its place is measured (a block's box inside its frame).
  style?: CSSProperties;
};

// The editor's progress line (Bernardo, Dec 24, 2026: "sometimes it takes a while and the page feels broken"): slab weight (6px) in
// Marking pink along the top edge of what is waiting, its words small under it at the left. It takes no click.
export function ProgressLine({ value, words, style }: Props) {
  const counted = value === null ? null : Math.min(1, Math.max(0, value));
  const named = words
    ? ({ role: "progressbar", "aria-label": words, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": counted === null ? undefined : Math.round(counted * 100) } as const)
    : ({ "aria-hidden": true } as const);
  return (
    <div className="editor-progress" data-busy={counted === null ? "" : undefined} style={{ ...style, "--progress": counted ?? 0 } as CSSProperties} {...named}>
      <span className="editor-progress-track">
        <span className="editor-progress-fill" />
      </span>
      {words ? <span className="editor-progress-words">{words}</span> : null}
    </div>
  );
}
