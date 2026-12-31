"use client";

import { onEscape } from "../../components/editor/keys";
import { WATCH_BUTTONS } from "./publish-watch";

/**
 * How a publish made on another editor page ended (lib/edit/publish-watch.ts), in the layer above the dot: the same
 * note on a case study, home and Photography. Read and closed with Done, or Esc while focus is in it; Open it goes to
 * the page that published. It never takes focus: it arrives while he works on something else.
 */
export function FollowedNote({ words, alert, open, done }: { words: string; alert: boolean; open?: () => void; done: () => void }) {
  return (
    <div className="editor-layer editor-surface" role={alert ? "alert" : "status"} onKeyDown={onEscape(done)}>
      {words}{" "}
      {open ? (
        <>
          <button type="button" className="editor-btn" onClick={open}>
            {WATCH_BUTTONS.open}
          </button>{" "}
        </>
      ) : null}
      <button type="button" className="editor-btn" onClick={done}>
        {WATCH_BUTTONS.done}
      </button>
    </div>
  );
}
