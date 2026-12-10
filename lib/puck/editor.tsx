"use client";

import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import { useEffect, useState, type ReactNode } from "react";
import { checkPublish, discardDraft, saveDraft, type CheckResult } from "../edit/actions";
import { createAutosave, NO_ANSWER, type Status } from "../edit/autosave";
import type { EditorData } from "./editor-data";
import { editorConfig } from "./config";
import { MediaSlug, withMediaFields } from "./media-fields";

const config = withMediaFields(editorConfig);

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Cmd/Ctrl-S. Keys typed in Puck's iframe don't reach the page, so the iframe override listens there too. */
let onKey: (e: KeyboardEvent) => void = () => {};
const forwardKey = (e: KeyboardEvent) => onKey(e);

/**
 * The fonts are next/font CSS variables set by a class on <html>. Puck copies the host's stylesheets into its iframe
 * but not that class, so without this the canvas falls back to system fonts.
 */
function Frame({ children, document: frame }: { children: ReactNode; document?: Document }) {
  useEffect(() => {
    frame?.documentElement.classList.add(...document.documentElement.classList);
    frame?.addEventListener("keydown", forwardKey);
    return () => frame?.removeEventListener("keydown", forwardKey);
  }, [frame]);
  return <>{children}</>;
}

/** Saving is automatic, so Puck's Publish button would be a second, different save. Ours is above the canvas. */
const NoActions = () => <></>;

type Props = {
  slug: string;
  data: EditorData;
  etag: string | null;
  /** The published sha the draft began from, saved with it for publish's conflict check. */
  baseSha: string | null;
  source: "draft" | "published";
  /** A draft exists, readable or not: Discard is the way out of an unreadable one. */
  hasDraft: boolean;
  iframe: boolean;
};

/** The iframe is off for walks (WALK=1), since the walker can't reach into frames. */
export function Editor({ slug, data, etag, baseSha, source, hasDraft, iframe }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [discard, setDiscard] = useState<"idle" | "confirm" | "conflict" | "error">("idle");
  const [publish, setPublish] = useState<CheckResult | { ok: false; unsaved: true } | { ok: false; error: true } | "checking" | null>(null);
  const [autosave] = useState(() => createAutosave(data, etag, (d, e, force) => saveDraft(slug, d, e, force, baseSha), setStatus));
  const drafted = hasDraft || autosave.etag() !== null;

  /**
   * Checks what's stored, so whatever is on screen is saved first: a save already running is waited out, then the
   * rest saved. Autosave pauses during the check, so its timer can't move the etag and make this tab conflict with
   * itself. C8b commits when the checks pass.
   */
  async function runPublish() {
    setPublish("checking");
    // Puck's rich text hands over its last keystrokes up to 200ms late, as with Cmd/Ctrl-S.
    await new Promise((resolve) => setTimeout(resolve, 250));
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) return setPublish({ ok: false, unsaved: true });
    autosave.stop();
    try {
      const result = await checkPublish(slug, autosave.etag()).catch(() => ({ ok: false, error: true }) as const);
      // An edit made while checking: the answer is about the draft before it, so say that instead.
      setPublish(autosave.unsaved() ? { ok: false, unsaved: true } : result);
    } finally {
      autosave.start();
    }
  }

  /** An edit makes a finished check stale, so its answer goes. */
  function change(next: unknown) {
    setPublish((shown) => (shown === "checking" ? shown : null));
    autosave.change(next);
  }

  /** No save may land after the delete, so autosave stops first; a full load then drops this editor's state. */
  async function runDiscard() {
    autosave.stop();
    try {
      const result = await discardDraft(slug, autosave.etag());
      if (result.ok) return location.assign(result.to);
      setDiscard("conflict");
    } catch {
      autosave.start();
      setDiscard("error");
    }
  }

  useEffect(() => {
    onKey = (e) => {
      if (!((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s")) return;
      e.preventDefault();
      // Puck's rich text hands over its last keystrokes up to 200ms late: wait them out, so the save has them.
      setTimeout(() => void autosave.save(), 250);
    };
    window.addEventListener("keydown", forwardKey);
    return () => window.removeEventListener("keydown", forwardKey);
  }, [autosave]);

  const line =
    status.kind === "dirty" ? "Not saved yet."
    : status.kind === "saving" ? "Saving…"
    : status.kind === "saved" ? `Saved at ${time(status.at)}.`
    : status.kind === "error" ? `Couldn't save: ${status.message}`
    : status.kind === "conflict" ? "The stored draft changed since this page opened, maybe in another tab. Nothing was overwritten."
    : `No changes yet. Opened from the ${source === "draft" ? "draft" : "published page"}.`;
  // A failed "Keep mine" leaves the conflict open, so the choice stays on screen.
  const choosing = status.kind === "conflict" || (status.kind === "error" && status.conflict);

  return (
    <>
      <p id="publish-status">{drafted ? "Unpublished changes" : "Published"}</p>
      <p role="status" id="save-status">{line}</p>
      {drafted ? (
        <div>
          <button type="button" disabled={publish === "checking"} onClick={() => void runPublish()}>Publish</button>
          <div role="status" id="publish-check">
          {publish === "checking" ? "Checking…"
          : publish === null ? null
          : publish.ok ? "Ready to publish: every check passed. Committing arrives with C8b."
          : "problems" in publish ? (
            <>
              Can&apos;t publish yet. Fix these first:
              <ul>{publish.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
            </>
          )
          : "conflict" in publish ? (
            <>
              The draft changed since this page opened, maybe in another tab, so nothing was checked.{" "}
              <button type="button" onClick={() => location.reload()}>Load the newer draft</button>
            </>
          )
          : "unsaved" in publish ? "The latest changes aren't saved yet, so nothing was checked. Save, then publish again."
          : `Couldn't check: ${NO_ANSWER}`}
          </div>
        </div>
      ) : null}
      {choosing ? (
        <p>
          <button type="button" onClick={() => location.reload()}>Load the newer draft</button>{" "}
          <button type="button" onClick={() => void autosave.save(true)}>Keep mine</button>
        </p>
      ) : null}
      <p>
        <a href={`/api/edit/preview?slug=${slug}`} target="_blank" rel="noreferrer">Preview</a> (shows the last save){" "}
        {discard === "confirm" ? (
          <>
            Delete the draft? You&apos;ll be back at the published version, or at the list if this was never published.
            This can&apos;t be undone.{" "}
            <button type="button" onClick={() => void runDiscard()}>Delete draft</button>{" "}
            <button type="button" onClick={() => setDiscard("idle")}>Cancel</button>
          </>
        ) : discard === "conflict" ? (
          <>
            The draft changed since this page opened, maybe in another tab, so nothing was deleted.{" "}
            <button type="button" onClick={() => location.reload()}>Load the newer draft</button>
          </>
        ) : discard === "error" ? (
          <>Couldn&apos;t delete the draft: {NO_ANSWER}</>
        ) : hasDraft || autosave.etag() ? (
          <button type="button" onClick={() => setDiscard("confirm")}>Discard draft</button>
        ) : null}
      </p>
      <MediaSlug value={slug}>
        <Puck
          config={config}
          data={data as Data}
          onChange={change}
          iframe={{ enabled: iframe }}
          overrides={{ iframe: Frame, headerActions: NoActions }}
        />
      </MediaSlug>
    </>
  );
}
