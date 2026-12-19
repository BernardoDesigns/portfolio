"use client";

import { useEffect, useRef } from "react";
import { onEscape } from "./keys";

/** One thing Publish refused over. `where` names the place ("Cover", "Image, block 2"); `fix` says what to do there. */
export type WalkProblem = { id: string; where: string; fix: string; done: boolean };
export type WalkMode = "one" | "all";

export type PublishWalkProps = {
  problems: WalkProblem[];
  /** The index, in `problems`, of the one the walk is on. */
  at: number;
  mode: WalkMode;
  /** A line of the full list was pressed. The parent moves `at`, and picks the mode. */
  onGo: (index: number) => void;
  onNext: () => void;
  onBack: () => void;
  onMode: (mode: WalkMode) => void;
  /** Esc, from inside the walk. The parent must close it in the same handler, as with every layer (see keys.ts). */
  onEnd: () => void;
};

/**
 * What Publish refused over, one place at a time. It is the bar's alert line (the parent passes it as the status chip's
 * child), so the walk and the bar are one surface. It holds no state: the parent owns where the walk is, re-checks after
 * a fix and marks problems done. Fixed ones fold into the count; once all are, it says so, and the bar's own Publish is
 * the action.
 */
export function PublishWalk({ problems, at, mode, onGo, onNext, onBack, onMode, onEnd }: PublishWalkProps) {
  const layer = useRef<HTMLDivElement>(null);
  const total = problems.length;
  const fixed = problems.filter((problem) => problem.done).length;
  const allDone = total > 0 && fixed === total;
  const now = problems[at];

  // Changing the view swaps the control that was pressed for other ones, so focus follows to its counterpart: the line the
  // walk is on, or Show all. Never as the walk opens, when focus belongs to whoever opened it.
  const was = useRef(mode);
  useEffect(() => {
    if (was.current === mode) return;
    was.current = mode;
    const find = (selector: string) => layer.current?.querySelector<HTMLElement>(selector);
    (mode === "all" ? (find('[aria-current="step"]') ?? find(".editor-walk-row")) : find("[data-walk-all]"))?.focus();
  }, [mode]);

  return (
    <div ref={layer} className="editor-layer editor-surface editor-walk" role="alert" onKeyDown={onEscape(onEnd)}>
      {allDone ? (
        <p>All {total} fixed. Ready to publish.</p>
      ) : mode === "all" ? (
        <>
          <p>
            <strong>
              {total} {total === 1 ? "thing" : "things"} to fix{fixed > 0 ? ` · ${fixed} done` : ""}
            </strong>
          </p>
          <ul className="editor-walk-list">
            {problems.map((problem, index) =>
              problem.done ? null : (
                <li key={problem.id}>
                  <button type="button" className="editor-walk-row" aria-current={index === at ? "step" : undefined} onClick={() => onGo(index)}>
                    {problem.where} · {problem.fix}
                  </button>
                </li>
              ),
            )}
          </ul>
          <p>
            <button type="button" className="editor-btn" onClick={() => onMode("one")}>
              One at a time
            </button>
          </p>
        </>
      ) : now ? (
        <>
          <p>
            <strong>
              {at + 1} of {total} · {now.where}
            </strong>
          </p>
          <p>{now.done ? "Fixed." : now.fix}</p>
          <p>
            {at > 0 && (
              <button key="back" type="button" className="editor-btn" onClick={onBack}>
                Back
              </button>
            )}{" "}
            {at < total - 1 && (
              <button key="next" type="button" className="editor-btn" onClick={onNext}>
                Next
              </button>
            )}{" "}
            <button key="all" type="button" className="editor-btn" data-walk-all onClick={() => onMode("all")}>
              Show all
            </button>
          </p>
        </>
      ) : null}
    </div>
  );
}
