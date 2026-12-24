"use client";

import { useId, type ChangeEvent } from "react";
import { ErrorGlyph } from "../icons";
import { ProgressLine } from "./ProgressLine";

// Any data-* attribute lands on the real input, so a test or the cms gate can find it.
type DataProps = { [name in `data-${string}`]?: string };

type Props = DataProps & {
  // The field's name, as "Image".
  label: string;
  // Whether a file is there: the action reads "Replace file" when it is, "Choose file" when it is not.
  hasFile: boolean;
  // The current file's name, cut at its end with an ellipsis when it is long. "No image yet" shows when there is none.
  fileName?: string;
  // The input's accept list.
  accept: string;
  // Called once with the chosen file. The input is cleared after, so choosing the same file again calls it again.
  onPick: (file: File) => void;
  // One line under the row ("Uploading…", "Uploaded, 2560 × 1600.", an error in words). The line is always there.
  status?: string;
  // The status is an error: the editor's error icon shows beside its words, as every editor error does. Default false.
  statusIsError?: boolean;
  // A file on its way: 0 to 1 while it can be counted, null while it can't. The row's own rule becomes the progress line,
  // so the popover keeps its size. Left out, the row is as ever. The status line says the same in words.
  progress?: number | null;
};

// The file field of a settings popover: its label, then one boxed row that names the action and the current file. The row is
// drawn by spans; the real input lies over it, unseen, so it keeps focus, the keyboard and the file dialog.
export function FileField({ label, hasFile, fileName, accept, onPick, status, statusIsError = false, progress, ...data }: Props) {
  const id = useId();
  const [labelId, actionId, nameId] = [`${id}-label`, `${id}-action`, `${id}-name`];

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) onPick(file);
    input.value = "";
  };

  return (
    <div className="editor-field editor-file">
      <span id={labelId}>{label}</span>
      <div className="editor-file-row">
        <span id={actionId} className="editor-file-action">
          {hasFile ? "Replace file" : "Choose file"}
        </span>
        <span id={nameId} className="editor-file-name">
          {fileName || "No image yet"}
        </span>
        <input type="file" accept={accept} aria-labelledby={`${labelId} ${actionId}`} aria-describedby={nameId} onChange={pick} {...data} />
        {progress !== undefined && <ProgressLine value={progress} />}
      </div>
      <p role="status" data-error={status && statusIsError ? "" : undefined}>
        {status && statusIsError && <ErrorGlyph />}
        {status}
      </p>
    </div>
  );
}
