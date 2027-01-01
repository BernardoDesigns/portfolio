"use client";

import { copyLink } from "./copy-link";
import { useRef, useState, type MouseEvent } from "react";
import { IndexEditList, type IndexEditEntry } from "@/components/editor/IndexEditList";
import { LockPasswordDialog } from "@/components/editor/LockPasswordDialog";
import type { HomeChange } from "../stores/types";
import { openStudyFrom } from "./case-open";
import { deleteFromHome, unpublishFromHome } from "./home";
import { endWatchAt } from "./publish-watch";
import { useHomeEdit, useHomeRun, usePublishedAll, useStudyLocks } from "./home-editing";
import { createStudy, duplicateStudy, studyFacts } from "./studies";

/**
 * The index in edit mode, on /edit: the kit's rows. A move or a press of the eye shows at once and saves into the home
 * draft; the bar says so, and Publish puts it on the site. A press of the lock does the same, on any row, and the first
 * one ever asks for the password locked studies share. The eye decides whether a study is listed and the lock whether
 * it opens: neither changes the other. A new study opens in the editor with a full load.
 * A row's menu also does three things right away, outside the draft: Duplicate opens the copy in the editor, and
 * Unpublish and Delete load this page again, as the site and the stores then have it. The bar says what is under way.
 */
export function IndexEditor({ studies }: { studies: IndexEditEntry[] }) {
  const [rows, setRows] = useState(studies);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const edit = useHomeEdit();
  const locks = useStudyLocks();
  const run = useHomeRun();
  const all = usePublishedAll();
  // The study whose lock was pressed with no password set, while the dialog asks for one.
  const [asking, setAsking] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [refused, setRefused] = useState<string>();
  // The rows as the draft last kept them: where the list goes back to when a save fails (the bar says why).
  const confirmed = useRef(studies);
  const show = async (next: IndexEditEntry[], patch: HomeChange) => {
    setRows(next);
    if (await edit(patch)) confirmed.current = next;
    else setRows(confirmed.current);
  };

  // A study's editor opens with a full load: it reads its study fresh, never from a client cache.
  const open = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href^='/edit/work/']");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    // Publish all is under way: leaving now would drop the news of it. The link works again when it is over.
    if (all.busy()) return;
    // As the public index does it: the list drains, and the study's header plays in once its editor is up.
    const list = link.closest<HTMLElement>("ul, ol");
    void openStudyFrom(link.href, list).then(() => window.location.assign(link.href));
  };

  return (
    <section aria-label="Case studies" onClickCapture={open}>
      <IndexEditList
        // Every study has the lock, listed or hidden, but a sample (noLock, set by the page): a save would refuse it.
        // A study Publish all just sent reads Published at once, with no load.
        rows={rows.map((row) => ({ ...row, locked: locks.locked[row.id] ?? false, ...(all.went.has(row.id) ? { status: "Published" as const } : {}) }))}
        pending={pending}
        error={error}
        onMove={(from, to) => {
          const next = [...rows];
          next.splice(to, 0, ...next.splice(from, 1));
          show(next, { order: next.map((row) => row.id) });
        }}
        onHide={(id, hidden) => {
          show(rows.map((row) => (row.id === id ? { ...row, hidden } : row)), { hidden: { [id]: hidden } });
        }}
        onCopy={(id) => copyLink(`/work/${id}`).then((copied) => copied.ok)}
        onLock={(id, locked) => {
          if (locked && !locks.passwordSet) return setAsking(id);
          void locks.toggle(id, locked);
        }}
        onDuplicate={async (id) => {
          let to = "";
          const done = await run("Copying…", async () => {
            const result = await duplicateStudy(id);
            if (result.ok) to = result.to;
            return result;
          });
          if (done) window.location.assign(to);
        }}
        onUnpublish={async (id) => {
          // A publish of that study still being followed is no longer its news: it is off the site now.
          if (await run("Taking it off the site…", () => unpublishFromHome(id))) (endWatchAt(`/edit/work/${id}`), window.location.reload());
        }}
        onDelete={async (id) => {
          if (await run("Deleting…", () => deleteFromHome(id))) (endWatchAt(`/edit/work/${id}`), window.location.reload());
        }}
        facts={studyFacts}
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
      {asking !== null && (
        <LockPasswordDialog
          locking
          waiting={waiting}
          error={refused}
          onClose={() => {
            setAsking(null);
            setRefused(undefined);
          }}
          onSubmit={async (password) => {
            setWaiting(true);
            const result = await locks.setPassword(password);
            setWaiting(false);
            if (!result.ok) return setRefused(result.error);
            setAsking(null);
            setRefused(undefined);
            void locks.toggle(asking, true);
          }}
        />
      )}
    </section>
  );
}
