"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { IndexEditList, type IndexEditEntry } from "@/components/editor/IndexEditList";
import { buildStatus } from "./actions";
import { pollBuild, type BuildLine } from "./build-poll";
import { createStudy, hideStudy, reorderStudies } from "./studies";

const BUILD: Record<BuildLine, string> = {
  building: "Saved. The site is rebuilding.",
  live: "Live.",
  failed: "Saved, but the site's build failed, so the site still shows the old index.",
  slow: "Saved. The build is taking longer than usual.",
  unchecked: "Saved. Couldn't check on the build.",
};
const said = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * The index in edit mode, on /edit: the kit's rows, with what they report saved. A move or a press of the eye shows at
 * once and goes to the site straight away, one save after another in the order they were made; one that fails puts the
 * list back as the server last confirmed it and says why. A new study opens in the editor with a full load.
 */
export function IndexEditor({ studies }: { studies: IndexEditEntry[] }) {
  const [rows, setRows] = useState(studies);
  const [line, setLine] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  // What the server last confirmed, the saves still queued, and the build poll for the newest commit.
  const confirmed = useRef(studies);
  const queue = useRef(Promise.resolve());
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  /** Shows next at once, then saves it after the saves before it. Only the newest commit's build is followed. */
  const save = (next: IndexEditEntry[], send: () => Promise<{ ok: true; commit: string | null } | { ok: false; error: string }>) => {
    setRows(next);
    setLine("Saving");
    stop.current?.();
    queue.current = queue.current.then(async () => {
      const result = await send().catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
      if (!result.ok) {
        setRows(confirmed.current);
        return setLine(result.error);
      }
      confirmed.current = next;
      stop.current?.();
      const { commit } = result;
      if (!commit) return setLine("Saved.");
      setLine(BUILD.building);
      stop.current = pollBuild(() => buildStatus(commit), (state) => setLine(BUILD[state]));
    });
  };

  // A study's editor opens with a full load: it reads its study fresh, never from a client cache.
  const open = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href^='/edit/work/']");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    window.location.assign(link.href);
  };

  return (
    <section aria-label="Case studies" onClickCapture={open}>
      <IndexEditList
        rows={rows}
        pending={pending}
        error={error}
        onMove={(from, to) => {
          const next = [...rows];
          next.splice(to, 0, ...next.splice(from, 1));
          save(next, () => reorderStudies(next.map((row) => row.id)));
        }}
        onHide={(id, hidden) => save(rows.map((row) => (row.id === id ? { ...row, hidden } : row)), () => hideStudy(id, hidden))}
        onCreate={async (title) => {
          setError(undefined);
          setPending(true);
          const result = await createStudy(title).catch(() => ({ ok: false as const, error: "Couldn't make it. Try again." }));
          // Stays pending while the editor loads, so the row doesn't close under it.
          if (result.ok) return window.location.assign(result.to);
          setError(result.error);
          setPending(false);
        }}
      />
      <p role="status" className="index-new-message" data-index-saved>
        {line}
      </p>
    </section>
  );
}
