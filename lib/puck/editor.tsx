"use client";

import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { buildStatus, discardDraft, publishDraft, saveDraft, type PublishResult } from "../edit/actions";
import { createAutosave, NO_ANSWER, type Status } from "../edit/autosave";
import { pollBuild, type BuildLine } from "../edit/build-poll";
import { isEditKey, isMac } from "../shortcut/edit-shortcut";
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
  /** The public page on the production domain, linked once a publish is live. */
  liveUrl: string;
  /** Where Cmd/Ctrl+Shift+E goes: the public page, or /edit if the public can't see this study. */
  exitTo: string;
};

/** The iframe is off for walks (WALK=1), since the walker can't reach into frames. */
export function Editor({ slug, data, etag, baseSha, source, hasDraft, iframe, liveUrl, exitTo }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [discard, setDiscard] = useState<"idle" | "confirm" | "deleting" | "conflict" | "error">("idle");
  const [publish, setPublish] = useState<PublishResult | { ok: false; unsaved: true } | { ok: false; error: true } | "publishing" | null>(null);
  const [{ autosave, rebase }] = useState(() => {
    // The sha each save records: the loaded one, then each publish's new one.
    let sha = baseSha;
    const autosave = createAutosave(data, etag, (d, e, force) => saveDraft(slug, d, e, force, sha), setStatus);
    /**
     * After a publish: the next save records the new published file. A deleted draft is forgotten, so it starts anew;
     * one left behind is saved over at once (start() sees it unsaved), so its old baseSha can't make the next publish
     * conflict with this one.
     */
    const rebase = (next: string, draftLeft: boolean) => {
      sha = next;
      if (draftLeft) autosave.restamp();
      else autosave.forget();
    };
    return { autosave, rebase };
  });
  // Published from this tab: the loaded draft is gone, and only a new save makes another.
  const [draftGone, setDraftGone] = useState(false);
  const drafted = (hasDraft && !draftGone) || autosave.etag() !== null;
  const [build, setBuild] = useState<BuildLine>("building");
  const stopBuild = useRef(() => {});
  useEffect(() => () => stopBuild.current(), []);
  const busy = useRef(false);
  useEffect(() => {
    busy.current = publish === "publishing" || discard === "deleting";
  }, [publish, discard]);

  /**
   * Publishes what's stored, so whatever is on screen is saved first: a save already running is waited out, then the
   * rest saved. Autosave pauses meanwhile, so its timer can't move the etag and make this tab conflict with itself.
   * overwrite: after "The published version changed since you started".
   */
  async function runPublish(overwrite = false) {
    setPublish("publishing");
    stopBuild.current();
    // Puck's rich text hands over its last keystrokes up to 200ms late, as with Cmd/Ctrl-S.
    await new Promise((resolve) => setTimeout(resolve, 250));
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) return setPublish({ ok: false, unsaved: true });
    await autosave.stop();
    try {
      const result = await publishDraft(slug, autosave.etag(), overwrite).catch(() => ({ ok: false, error: true }) as const);
      if (result.ok) {
        // The draft is gone: an edit made meanwhile saves as a new draft from the new published version. One that
        // couldn't be deleted is saved over instead, with the new baseSha.
        rebase(result.sha, !!result.draftLeft);
        setDraftGone(!result.draftLeft);
        stopBuild.current();
        setBuild("building");
        stopBuild.current = pollBuild(() => buildStatus(result.commit), setBuild);
        return setPublish(result);
      }
      // An edit made while publishing: the answer is about the draft before it, so say that instead.
      setPublish(autosave.unsaved() ? { ok: false, unsaved: true } : result);
    } finally {
      autosave.start();
    }
  }

  /** An edit makes a finished check stale, so it goes. A publish stays: its build is still worth following. */
  function change(next: unknown) {
    setPublish((shown) => (shown === "publishing" || shown?.ok ? shown : null));
    autosave.change(next);
  }

  /** No save may land after the delete, so autosave stops first; a full load then drops this editor's state. */
  async function runDiscard() {
    setDiscard("deleting");
    // Wait out a save already on its way, so the delete names the draft as stored and doesn't conflict with this tab.
    await autosave.stop();
    try {
      const result = await discardDraft(slug, autosave.etag());
      if (result.ok) return location.assign(result.to);
      setDiscard("conflict");
    } catch {
      setDiscard("error");
    }
    // Nothing was deleted, so this tab keeps saving: its next save meets the newer draft and offers the choice.
    autosave.start();
  }

  useEffect(() => {
    const mac = isMac();
    /** Cmd/Ctrl+Shift+E leaves edit mode once what's on screen is saved. A save that fails stays here and says so. */
    const exit = async () => {
      // Mid-publish or mid-discard autosave is stopped, so leaving would skip that answer: the key is ignored then.
      if (busy.current) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
      // Twice, as publish does: the first may only wait out a save already on its way with older text.
      await autosave.save();
      await autosave.save();
      // Again: a publish started while this waited.
      if (!autosave.unsaved() && !busy.current) location.assign(exitTo);
    };
    onKey = (e) => {
      if (isEditKey(e, mac)) {
        e.preventDefault();
        return void exit();
      }
      if (!((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s")) return;
      e.preventDefault();
      // Puck's rich text hands over its last keystrokes up to 200ms late: wait them out, so the save has them.
      setTimeout(() => void autosave.save(), 250);
    };
    window.addEventListener("keydown", forwardKey);
    return () => window.removeEventListener("keydown", forwardKey);
  }, [autosave, exitTo]);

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
      <div>
        {drafted ? (
          <button type="button" disabled={publish === "publishing"} onClick={() => void runPublish()}>Publish</button>
        ) : null}
        <div role="status" id="publish-check">
          {publish === "publishing" ? "Publishing…"
          : publish === null ? null
          : publish.ok ? (
            <>
              {publish.draftLeft ? "Published, but the draft couldn't be deleted, so it still counts as unpublished changes. " : "Published. "}
              {build === "building" ? "Building…"
              : build === "live" ? <>Live. <a href={liveUrl} target="_blank" rel="noreferrer">Open the live page</a></>
              : build === "failed" ? "The build failed or was canceled, so the site still shows the previous version. The commit is in GitHub; Vercel says why."
              : build === "slow" ? "Still building. Check back later."
              : "The build can't be checked from here. Vercel shows how it went."}
            </>
          )
          : "problems" in publish ? (
            <>
              Can&apos;t publish yet. Fix these first:
              <ul>{publish.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
            </>
          )
          : "changed" in publish ? (
            <>
              The published version changed since you started.{" "}
              <button type="button" onClick={() => void runPublish(true)}>Overwrite</button>{" "}
              <button type="button" onClick={() => setDiscard("confirm")}>Reload</button>
            </>
          )
          : "conflict" in publish ? (
            <>
              The draft changed since this page opened, maybe in another tab, so nothing was published.{" "}
              <button type="button" onClick={() => location.reload()}>Load the newer draft</button>
            </>
          )
          : "unsaved" in publish ? "The latest changes aren't saved yet, so nothing was published. Save, then publish again."
          : `Couldn't publish: ${NO_ANSWER}`}
        </div>
      </div>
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
        ) : discard === "deleting" ? (
          <>Deleting the draft…</>
        ) : discard === "conflict" ? (
          <>
            The draft changed since this page opened, maybe in another tab, so nothing was deleted.{" "}
            <button type="button" onClick={() => location.reload()}>Load the newer draft</button>
          </>
        ) : discard === "error" ? (
          <>Couldn&apos;t delete the draft: {NO_ANSWER}</>
        ) : drafted ? (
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
