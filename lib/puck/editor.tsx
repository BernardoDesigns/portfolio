"use client";

import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { saveStatus, VIEWPORTS, type PublishPhase } from "../edit/bar-state";
import { buildStatus, discardDraft, publishDraft, saveDraft, stopBuild as stopSpare } from "../edit/actions";
import { deleteStudy, duplicateStudy, hideStudy, studyFacts, type StudyFacts } from "../edit/studies";
import { COPY_LINK, copyLink } from "../edit/copy-link";
import { createAutosave, NO_ANSWER, type Status } from "../edit/autosave";
import { pollBuild, type BuildLine } from "../edit/build-poll";
import { useStop } from "../edit/use-stop";
import { clearLater, endWatch, endWatchAt, markLater, pageOf, studyName, watchPublish } from "../edit/publish-watch";
import { useFollowedPublish } from "../edit/use-followed-publish";
import { openStudyFrom, playCaseOpen } from "../edit/case-open";
import { frostOut, useSheetClear } from "../edit/sheet-in";
import { useEditLinks } from "../edit/edit-links";
import { isEditKey, isMac } from "../shortcut/edit-shortcut";
import { Chrome, type GoTo } from "./chrome";
import { clearSteps, tabStore } from "../edit/steps-store";
import { useUploading } from "./uploads";
import { fromEditorData, type EditorData } from "./editor-data";
import { stillNeeded } from "../content/publish-steps";
import { isDone, nextOpen, recheck, startWalk, type Walk } from "./walk";
import { editorConfig } from "./config";
import type { Labelled } from "../../components/case/neighbours";
import { EditorIndex, withFrames, type Indexed } from "./frames";
import { EditorLayer, KEEP_MINE, type Discard, type PageNote, type Publish } from "./layer";
import { MediaSlug, withMediaFields } from "./media-fields";
import { keepWords, proofreadDraft } from "../edit/proofread";
import type { ReadResult, Slip } from "../content/proofread";
import { fixesHeld, writeFixes } from "./fixes";

/** The button's words while home's draft waits: the press sends both. */
export const PUBLISH_WITH_HOME = "Publish with home";

/** A slip as a row of the list: ticked to be fixed. refused: its fix could not be written. */
type Row = Slip & { ticked: boolean; refused?: boolean };
/** How long Publish waits for the read before it goes on unread. The server's own request gives up sooner. */
const READ_WAIT_MS = 20_000;
const NOT_READ: ReadResult = { ok: false, why: "failed" };
/** The read's answer, or "failed" when it throws (signed out, no network) or takes too long. */
const answerWithin = (read: Promise<ReadResult>, ms: number): Promise<ReadResult> =>
  new Promise((resolve) => {
    const late = setTimeout(() => resolve(NOT_READ), ms);
    read.then(resolve, () => resolve(NOT_READ)).finally(() => clearTimeout(late));
  });
/** Focus goes back to the bar when the list does: its Publish button, or the folded dot. After the bar has drawn again. */
const focusPublish = () =>
  requestAnimationFrame(() => (document.querySelector<HTMLElement>(".editor-chip-wrap .editor-bar :is(.editor-fill, .editor-state)") ?? document.querySelector<HTMLElement>(".editor-chip-wrap .editor-chip .editor-btn"))?.focus());

const config = withFrames(withMediaFields(editorConfig));

/** Cmd/Ctrl-S. Keys typed in Puck's iframe don't reach the page, so the iframe override listens there too. */
let onKey: (e: KeyboardEvent) => void = () => {};
const forwardKey = (e: KeyboardEvent) => onKey(e);

/** Hands the canvas document up to the editor, for text mode. */
const CanvasDocument = createContext<(doc: Document) => void>(() => {});

/**
 * The fonts are next/font CSS variables set by a class on <html>. Puck copies the host's stylesheets into its iframe
 * but not that class, so without this the canvas falls back to system fonts.
 */
function Frame({ children, document: frame }: { children: ReactNode; document?: Document }) {
  const report = use(CanvasDocument);
  // Before the canvas's first paint: opened from an index row, its header plays in as the public one does.
  useLayoutEffect(() => {
    if (frame) playCaseOpen(frame);
  }, [frame]);
  useEffect(() => {
    if (!frame) return;
    frame.documentElement.classList.add(...document.documentElement.classList);
    // The theme choice lives on this page's root: the canvas follows it, so the bar's switch turns the whole page.
    const theme = () => {
      const choice = document.documentElement.getAttribute("data-theme");
      if (choice) frame.documentElement.setAttribute("data-theme", choice);
      else frame.documentElement.removeAttribute("data-theme");
    };
    theme();
    const themed = new MutationObserver(theme);
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    frame.addEventListener("keydown", forwardKey);
    report(frame);
    return () => {
      themed.disconnect();
      frame.removeEventListener("keydown", forwardKey);
    };
  }, [frame, report]);
  return <>{children}</>;
}

/** Puck's per-block action bar and its inline text menu: never shown. The one bar is ours. */
const NoActionBar = () => <></>;

const PREVIEWS = [
  { width: VIEWPORTS.desktop, label: "Desktop" },
  { width: VIEWPORTS.tablet, label: "Tablet" },
  { width: VIEWPORTS.phone, label: "Phone" },
];
/** Opens at desktop, the full window. Puck's own default is a narrow viewport. */
const UI = { viewports: { current: { width: VIEWPORTS.desktop, height: "auto" as const }, controlsVisible: false, options: PREVIEWS } };

type Props = {
  slug: string;
  data: EditorData;
  etag: string | null;
  /** The published sha the draft began from, saved with it for publish's conflict check. */
  baseSha: string | null;
  /** A draft exists, readable or not: Discard is the way out of an unreadable one. */
  hasDraft: boolean;
  /** The stored draft couldn't be read, so this opened the published page: a notice under the bar says so. */
  unreadable: boolean;
  iframe: boolean;
  /** The editor's index in order, hidden studies too: the case study end picks its two rows from the ones that aren't. */
  studies: readonly Indexed[];
  /** The label shelf: labels kept for the picker though no study carries them. */
  shelf?: readonly string[];
  /** Published with a page visitors can open, a hidden study's link included: Unpublish is offered. */
  live: boolean;
  /** This load follows an Unpublish from here: the word that it's done shows once. */
  unpublished?: boolean;
  /** The public page on the production domain, linked once a publish is live. */
  /** Where Cmd/Ctrl+Shift+E and Exit go: the public page, or the home page if this study has no page. */
  exitTo: string;
  /** This deployment can stop a build: while a publish builds, the bar offers Stop. */
  canStop?: boolean;
  /** Home has changes waiting in its draft: this study's Publish takes them along, and the button says so. */
  homeWaiting?: boolean;
};

/** The iframe is off for walks (WALK=1), since the walker can't reach into frames. */
export function Editor({ slug, data, etag, baseSha, hasDraft, unreadable, iframe, studies, shelf, live, unpublished = false, exitTo, canStop = false, homeWaiting: homeWaits = false }: Props) {
  const index = useMemo(() => ({ slug, studies, shelf }), [slug, studies, shelf]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [discard, setDiscard] = useState<Discard>("idle");
  const [publish, setPublish] = useState<Publish>(null);
  // What a refused Publish asked for, walked one step at a time. It outlives edits: they're how its steps get done.
  const [walk, setWalk] = useState<Walk | null>(null);
  // A fixed step moves on by itself, a beat later, so the tick is seen first.
  useEffect(() => {
    if (!walk || walk.mode !== "one" || !isDone(walk, walk.at)) return;
    const later = setTimeout(() => setWalk((shown) => (shown ? { ...shown, at: nextOpen(shown, shown.at) ?? shown.at } : shown)), 700);
    return () => clearTimeout(later);
  }, [walk]);
  const [canvas, setCanvas] = useState<Document>();
  const [menu, setMenu] = useState(false);
  // What the Page menu's questions may truthfully say about GitHub, asked afresh each time the menu opens. Until the
  // answer is in, and if it never comes, they say the cautious thing.
  const [facts, setFacts] = useState<StudyFacts>();
  useEffect(() => {
    if (!menu) return;
    let open = true;
    studyFacts(slug).then(
      (now) => open && setFacts(now),
      () => {},
    );
    return () => {
      open = false;
      setFacts(undefined);
    };
  }, [menu, slug]);
  // The block whose add line has its picker open. One layer at a time: the picker and the page menu shut each other.
  const [picker, setPicker] = useState<string | null>(null);
  // The settings popover and what it's about: a block's id, or "study".
  const [settings, setSettings] = useState<string | null>(null);
  // Stable: the chrome closes settings from an effect.
  const onSettings = useCallback((about: string | null) => {
    if (about) {
      setMenu(false);
      setPicker(null);
      setSlips(null);
    }
    setSettings(about);
  }, []);
  const [note, setNote] = useState<PageNote>(unpublished ? "unpublished" : null);
  // As the page loaded, then as each publish leaves it: gone along, or still waiting after a failure.
  const [homeWaiting, setHomeWaiting] = useState(homeWaits);
  // The eye home's draft held for this study, published along with it: the page takes it (Chrome sets it), and that
  // one change is the site's, not an edit, so it starts no draft.
  const [eye, setEye] = useState<{ hidden: boolean; begin: () => void; end: () => void } | undefined>();
  // While Chrome moves the page to the new eye, what the page hands over is held, and the last of it adopted.
  const adopting = useRef<{ held?: unknown } | null>(null);
  const shownHidden = useRef((data as { root?: { props?: { hidden?: boolean } } }).root?.props?.hidden === true);
  // An unpublish loads the page again (the server saved the draft anew) with a mark in the address; the mark goes at once.
  useEffect(() => {
    if (unpublished) history.replaceState(null, "", location.pathname);
  }, [unpublished]);
  const [{ autosave, rebase, sha }] = useState(() => {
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
    return { autosave, rebase, sha: () => sha };
  });
  // Published from this tab: the loaded draft is gone, and only a new save makes another.
  const [draftGone, setDraftGone] = useState(false);
  const drafted = (hasDraft && !draftGone) || autosave.etag() !== null;
  const draftedNow = useRef(drafted);
  useEffect(() => void (draftedNow.current = drafted));
  // Ready once the canvas is there: the draft sheet, if one is down, clears.
  useSheetClear(!iframe || canvas !== undefined, iframe ? canvas?.defaultView : globalThis.window);
  const canvasNow = useRef(canvas);
  useEffect(() => void (canvasNow.current = canvas));
  // With the iframe off (walks) the canvas is this page: its header plays in from here. The iframe's does from Frame.
  useLayoutEffect(() => {
    if (!iframe) playCaseOpen(document);
  }, [iframe]);
  const [build, setBuild] = useState<BuildLine>("building");
  const stopBuild = useRef(() => {});
  useEffect(() => () => stopBuild.current(), []);
  // Stop, for the publish on its way: a stopped build is no longer followed.
  const stop = useStop(() => (stopBuild.current(), endWatch()));
  // The title as it stands, for the record of a publish that the other editor pages read.
  // This page pressed Publish and is following that build itself. Off again as the next Publish is pressed.
  const [ownBuild, setOwnBuild] = useState(false);
  // A publish went through from this page since it loaded, whatever its layer shows by now.
  const [publishedHere, setPublishedHere] = useState(false);
  // Whether a draft that exists now would be one begun after this page's Publish (set where it is worked out, below).
  const laterNow = useRef(false);
  const titleNow = useRef(String((data as { root?: { props?: { title?: unknown } } }).root?.props?.title ?? ""));
  const busy = useRef(false);
  useEffect(() => {
    busy.current = publish === "publishing" || discard === "deleting" || note === "duplicating" || note === "deleting";
  }, [publish, discard, note]);
  // The proofread at Publish (docs/specs/proofread-at-publish.md). slips: what the read found, waiting for his ticks;
  // nothing is publishing meanwhile. unread: the publish that went through was not read. reading: the read is out.
  const [slips, setSlips] = useState<Row[] | null>(null);
  const [unread, setUnread] = useState<"failed" | "long" | null>(null);
  const [reading, setReading] = useState(false);
  // The last read and the draft it read: Publish pressed again on that same draft pays for no second read.
  const lastRead = useRef<{ etag: string | null; result: ReadResult } | null>(null);
  // The draft a read had no answer for, so an Overwrite of that same draft still says it went out unread.
  const wentUnread = useRef<{ etag: string | null; why: "failed" | "long" } | null>(null);
  /** The list opens alone in the bar's slot: Study settings and History are drawn in its place, so they close first. */
  const openSlips = (rows: Row[]) => {
    setSettings(null);
    setNote((shown) => (shown === "history" ? null : shown));
    setSlips(rows);
  };
  // The page as Puck last handed it over, and Chrome's way to set it as one recorded step.
  const dataNow = useRef<unknown>(data);
  const setPage = useRef<((next: EditorData) => void) | null>(null);
  const onSetPage = useCallback((set: ((next: EditorData) => void) | null) => void (setPage.current = set), []);
  // Any press on the page closes the list: a press on words starts an edit anyway. One on the bar or the list does not.
  useEffect(() => {
    const page = iframe ? canvas : globalThis.document;
    if (!slips || !page) return;
    const close = (event: Event) => {
      if (!(event.target as Element | null)?.closest?.(".editor-pointer, .editor-chip-wrap")) setSlips(null);
    };
    // Esc from the bar under the list closes the list, not the bar: the list's own Esc is its own (SlipList).
    const esc = (event: KeyboardEvent) => {
      const on = event.target as Element | null;
      if (event.key !== "Escape" || !on?.closest?.(".editor-chip-wrap") || on.closest(".editor-slips")) return;
      event.stopPropagation();
      event.preventDefault();
      setSlips(null);
      focusPublish();
    };
    page.addEventListener("pointerdown", close, true);
    globalThis.document.addEventListener("keydown", esc, true);
    return () => {
      page.removeEventListener("pointerdown", close, true);
      globalThis.document.removeEventListener("keydown", esc, true);
    };
  }, [slips, canvas, iframe]);

  /** "Fix N and publish": the ticked fixes go onto the page as one step, the unticked words are kept, then it publishes. */
  function fixAndPublish(sawAll: boolean) {
    const ticked = slips?.filter((row) => row.ticked) ?? [];
    // A row he could not have seen is never written (Bernardo, Jan 2, 2027: "never change a word I haven't seen and approved first").
    if (!slips || !ticked.length || !sawAll || !setPage.current) return;
    const written = writeFixes(slug, dataNow.current as EditorData, ticked);
    if (written.refused.length) return setSlips(slips.map((row) => ({ ...row, refused: written.refused.includes(row.id) })));
    setPage.current(written.data);
    focusPublish();
    void runPublish(false, { rows: slips, texts: written.texts, keep: slips.filter((row) => !row.ticked).map((row) => row.word) });
  }

  /** "Publish as is": his words go as written. The rows he left unticked are kept, as the list says, if he saw them all. */
  function publishAsIs(sawAll: boolean) {
    if (!slips) return;
    focusPublish();
    void runPublish(false, { rows: slips, keep: sawAll ? slips.filter((row) => !row.ticked).map((row) => row.word) : [] });
  }

  /**
   * Publishes what's stored, so whatever is on screen is saved first: a save already running is waited out, then the
   * rest saved. Autosave pauses meanwhile, so its timer can't move the etag and make this tab conflict with itself.
   * overwrite: after "The published version changed since you started".
   */
  /**
   * answered: the slip list was answered on this press, so nothing is read again. With `texts`, fixes were just written
   * to the page: each fixed field must read that before anything is sent, or nothing is. keep: the words he left as
   * written, kept once the page is saved and the fixes are known to be on it.
   */
  async function runPublish(overwrite = false, answered?: { rows: Row[]; texts?: Record<string, string>; keep?: string[] }) {
    setWalk(null);
    setSlips(null);
    setUnread(null);
    setPublish("publishing");
    setOwnBuild(false);
    stopBuild.current();
    stop.reset();
    // Puck's rich text hands over its last keystrokes up to 200ms late, as with Cmd/Ctrl-S.
    await new Promise((resolve) => setTimeout(resolve, 250));
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) return setPublish({ ok: false, unsaved: true });
    await autosave.stop();
    try {
      const etag = autosave.etag();
      if (answered?.texts) {
        const lost = fixesHeld(slug, dataNow.current, answered.texts);
        if (lost.length) {
          setPublish(null);
          // Only the rows that did not land come back: the others are on the page already, and are not written twice.
          return openSlips(answered.rows.filter((row) => row.ticked && lost.includes(row.field)).map((row) => ({ ...row, refused: true })));
        }
      }
      if (answered?.keep?.length) void keepWords(answered.keep).catch(() => {});
      // His answer stands for this draft: a retry of this publish reads nothing again.
      if (answered) lastRead.current = { etag, result: { ok: true, slips: [] } };
      // The words are read before anything is sent (docs/specs/proofread-at-publish.md). Autosave is stopped, so an
      // edit made meanwhile stays unsaved and ends this press; the publish sends the draft that was read. A study the
      // page already knows can't publish is not read: the walk says what to fix. Overwrite follows a read.
      let notRead: "failed" | "long" | null = null;
      if (!answered && !overwrite && stillNeeded(fromEditorData(slug, dataNow.current)).length === 0) {
        let read = lastRead.current?.etag === etag ? lastRead.current.result : null;
        if (!read) {
          setReading(true);
          read = await answerWithin(proofreadDraft(slug, etag), READ_WAIT_MS).finally(() => setReading(false));
          if (read.ok) lastRead.current = { etag, result: read };
        }
        if (autosave.unsaved()) return setPublish({ ok: false, unsaved: true });
        if (!read.ok) notRead = read.why;
        wentUnread.current = notRead ? { etag, why: notRead } : null;
        if (read.ok && read.slips.length) {
          setPublish(null);
          return openSlips(read.slips.map((slip) => ({ ...slip, ticked: !slip.doubt })));
        }
      }
      // Overwrite reads nothing again: if the read before it had no answer, this publish is still an unread one.
      if (overwrite && wentUnread.current?.etag === etag) notRead = wentUnread.current.why;
      const result = await publishDraft(slug, etag, overwrite).catch(() => ({ ok: false, error: true }) as const);
      if (result.ok) {
        setUnread(notRead);
        // The draft is gone: an edit made meanwhile saves as a new draft from the new published version. One that
        // couldn't be deleted is saved over instead, with the new baseSha.
        rebase(result.sha, !!result.draftLeft);
        setDraftGone(!result.draftLeft);
        setPublishedHere(true);
        stopBuild.current();
        // A locked study has no commit: its private copy is what visitors with the password see, at once.
        // Home's waiting changes went too: its commit is the later one, and its build carries both. The study's own
        // build is then spare, so it is stopped where a stop is set up: one build to wait for and to pay for.
        const along = result.home && "commit" in result.home ? result.home.commit : null;
        const spare = along && result.commit && canStop ? stopSpare(result.commit).catch(() => "error" as const) : undefined;
        setHomeWaiting(result.home !== undefined && "error" in result.home);
        const hidden = result.hidden;
        if (hidden !== undefined && hidden !== shownHidden.current) {
          setEye({
            hidden,
            begin: () => void (adopting.current = {}),
            end: () => {
              const held = adopting.current?.held;
              adopting.current = null;
              if (held !== undefined) autosave.adopt(held);
            },
          });
        }
        const commit = along ?? result.commit;
        setBuild(commit ? "building" : "live");
        if (commit) {
          // Written down for the other editor pages; this page says how it went itself, and the record ends with that.
          setOwnBuild(true);
          watchPublish({ to: pageOf(location.pathname), name: studyName(titleNow.current), commit });
          stopBuild.current = pollBuild(() => buildStatus(commit), (line) => (setBuild(line), endWatch(commit)));
        } else endWatchAt(pageOf(location.pathname)); // Nothing builds: an earlier publish of this page is not the one to follow.
        stop.landed(commit, spare);
        return setPublish(result);
      }
      // Nothing was published, so there is nothing to stop.
      stop.reset();
      // An edit made while publishing: the answer is about the draft before it, so say that instead.
      if (autosave.unsaved()) return setPublish({ ok: false, unsaved: true });
      // Problems in the study are walked, one at a time; the store's own (unreadable, a sample) stay a plain line.
      if ("steps" in result && result.steps?.length) {
        setPublish(null);
        return setWalk(startWalk(result.steps));
      }
      setPublish(result);
    } finally {
      autosave.start();
    }
  }

  // A look at an earlier moment of the session (Page > History): what the page hands over then is not an edit.
  const looking = useRef(false);
  // The History rows wait while an unpublish runs (the page loads again after it) and while a file is on its way (it
  // lands on the page when it is done, and a look would take it).
  const [unpublishing, setUnpublishing] = useState(false);
  const uploading = useUploading();
  const [steps] = useState(() => ({
    look: {
      /** A save that was waiting goes out first, from the real page. No look while it is unsaved: that has the floor. */
      begin: async () => {
        await autosave.save();
        await autosave.save();
        if (autosave.unsaved()) return false;
        looking.current = true;
        return true;
      },
      end: () => void (looking.current = false),
    },
    /** Steps put back after a refresh: the page as it was, so nothing to save and nothing to say. */
    quiet: {
      begin: () => void (adopting.current = {}),
      end: () => {
        const held = adopting.current?.held;
        adopting.current = null;
        if (held !== undefined) autosave.adopt(held);
      },
    },
  }));

  /** An edit makes a finished check stale, so it goes. A publish stays: its build is still worth following. */
  function change(next: unknown) {
    if (looking.current) return;
    dataNow.current = next;
    // The rows were read from the words before this edit. (The fixes' own step lands after the list has closed.)
    setSlips(null);
    titleNow.current =String((next as { root?: { props?: { title?: unknown } } }).root?.props?.title ?? "");
    shownHidden.current = (next as { root?: { props?: { hidden?: boolean } } }).root?.props?.hidden === true;
    if (adopting.current) return void (adopting.current.held = next);
    // A stopped publish is over: the fix being typed is a new draft, and its Publish a new publish.
    if (stop.line === "stopped") {
      setPublish(null);
      stop.reset();
    } else setPublish((shown) => (shown === "publishing" || shown?.ok ? shown : null));
    setWalk((shown) => shown && recheck(shown, stillNeeded(fromEditorData(slug, next))));
    autosave.change(next);
  }

  /** No save may land after the delete, so autosave stops first; a full load then drops this editor's state. */
  async function runDiscard() {
    setDiscard("deleting");
    // Wait out a save already on its way, so the delete names the draft as stored and doesn't conflict with this tab.
    await autosave.stop();
    try {
      const result = await discardDraft(slug, autosave.etag());
      // The page that loads next is another draft by his own hand: the session's steps end here, with no word about it.
      if (result.ok) clearSteps(tabStore(), slug);
      // The edit made after a Publish went with the draft: the record of that publish no longer speaks of one.
      if (result.ok) clearLater(pageOf(location.pathname));
      if (result.ok) return location.assign(result.to);
      setDiscard("conflict");
    } catch {
      setDiscard("error");
    }
    // Nothing was deleted, so this tab keeps saving: its next save meets the newer draft and offers the choice.
    autosave.start();
  }

  /**
   * Copies what's on screen, so it's saved first, as for publish. The copy opens in the editor, by a full load. Nothing
   * is published.
   */
  async function runDuplicate() {
    setNote("duplicating");
    await new Promise((resolve) => setTimeout(resolve, 250));
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) return setNote({ error: "The latest changes aren't saved yet, so nothing was copied. Save, then duplicate again." });
    const result = await duplicateStudy(slug).catch(() => ({ ok: false, error: `Couldn't copy it: ${NO_ANSWER}` }) as const);
    if (!result.ok) return setNote({ error: result.error });
    // Edits made while it copied are this study's: saved before leaving, as Exit does, or the tab stays and says so.
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) return setNote({ error: "The copy is made (it's in All case studies), but the latest changes here aren't saved yet. Save, then open it." });
    location.assign(result.to);
  }

  /**
   * Deletes the whole study. Autosave stops first, so no save can bring the draft back after it; it starts again only
   * if nothing was deleted. anyway: after "The published version changed since this draft began".
   */
  async function runDelete(anyway = false) {
    setNote("deleting");
    await autosave.stop();
    const result = await deleteStudy(slug, sha(), anyway).catch(() => ({ ok: false, error: `Couldn't delete it: ${NO_ANSWER}` }) as const);
    if (result.ok) clearSteps(tabStore(), slug);
    // A publish of this study still being followed is no news of a study that is gone.
    if (result.ok) endWatchAt(pageOf(location.pathname));
    if (result.ok) return location.assign(result.to);
    setNote("changed" in result ? "changed" : { error: result.error });
    autosave.start();
  }

  /**
   * Takes the study off the site: the published file goes hidden and off the site, so its link stops too, and nothing else about it
   * changes. What's on screen is saved first, since the server then writes the draft's hidden flag; the page loads
   * again to pick that draft up, or the next save here would meet it as someone else's.
   */
  async function runUnpublish() {
    setNote("unpublishing");
    setUnpublishing(true);
    await autosave.save();
    await autosave.save();
    if (autosave.unsaved()) {
      setUnpublishing(false);
      return setNote({ error: "The latest changes aren't saved yet, so it's still on the site. Save, then unpublish again." });
    }
    await autosave.stop();
    const result = await hideStudy(slug, true, true).catch(() => ({ ok: false, error: `Couldn't unpublish it: ${NO_ANSWER}` }) as const);
    if (!result.ok) {
      setUnpublishing(false);
      setNote({ error: result.error });
      return autosave.start();
    }
    clearSteps(tabStore(), slug);
    // Off the site now: a publish of it still being followed would say it is live.
    endWatchAt(pageOf(location.pathname));
    location.assign(`${location.pathname}?unpublished`);
  }

  /** Cmd/Ctrl+Shift+E and the menu's Exit and All case studies land here. */
  const leave = useRef((to?: string, leavingNow?: () => void) => void [to, leavingNow]);

  useEffect(() => {
    const mac = isMac();
    /** Leaves edit mode once what's on screen is saved. A save that fails stays here and the bar says so. */
    // leavingNow: run once nothing can keep the page here any more, just before the load.
    const exit = async (to = exitTo, leavingNow?: () => void) => {
      // Mid-publish or mid-discard autosave is stopped, so leaving would skip that answer: the key is ignored then.
      if (busy.current) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
      // Twice, as publish does: the first may only wait out a save already on its way with older text.
      await autosave.save();
      await autosave.save();
      // Again: a publish started while this waited.
      if (autosave.unsaved() || busy.current) return;
      // The save just made may be the draft begun after Publish, and the load can beat the render that would mark it.
      if (laterNow.current && autosave.etag() !== null) markLater(pageOf(location.pathname));
      // To a public page the draft sheet frosts over first, and says whether a draft waits.
      busy.current = true;
      await frostOut(to, draftedNow.current, iframe ? canvasNow.current?.defaultView : window);
      // To another study, from this one's end rows: this one drains first, as the public page does.
      await openStudyFrom(to, (iframe ? canvasNow.current : document)?.querySelector<HTMLElement>("main"));
      leavingNow?.();
      location.assign(to);
    };
    leave.current = (to, leavingNow) => void exit(to, leavingNow);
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

  // The bar and the footer in the canvas are the site's own: their links open the editor's side of where they lead,
  // once what's on screen is saved (docs/specs/edit-frame.md). Walks turn the iframe off: the canvas is then this page.
  const go = useCallback((to: string) => leave.current(to), []);
  useEditLinks(iframe ? canvas : globalThis.document, go);

  const phase: PublishPhase = publish === "publishing" ? "publishing" : publish?.ok ? "published" : "none";
  // A publish made on another editor page, or this page's own after a load: the dot wears its ring, then a note.
  // Its own while this page's poll of that build runs, whatever its layer shows by then (a read note sets publish to null).
  const followed = useFollowedPublish(ownBuild && build === "building");
  // A draft begun after this page's Publish is not in that publish: the record says so, for the note. Either this page
  // published and its draft went (one the publish couldn't delete is the published text itself, so it is not one), or
  // the page was loaded again mid-build with no draft and now has one. markLater only marks this page's own record.
  const laterCounts = publishedHere ? draftGone : !hasDraft;
  useEffect(() => {
    laterNow.current = laterCounts;
    if (drafted && laterCounts) markLater(pageOf(location.pathname));
  }, [laterCounts, drafted]);
  const choosing = status.kind === "conflict" || (status.kind === "error" && status.conflict);
  // The History list has the slot unless a choice that could lose work, the discard flow or the menu does.
  const historyOpen = note === "history" && !choosing && discard === "idle" && !menu;
  const closeHistory = useCallback(() => setNote((shown) => (shown === "history" ? null : shown)), []);
  // A failed "Keep mine" leaves the conflict open, so the choice stays under the bar. The Page menu shows in page mode
  // only, which the chrome knows: in a block or a field it isn't the page's, and its button is gone.
  const layer = (title: string, goTo: GoTo, hidden = false, show?: () => void) => (
    <EditorLayer
      status={status}
      publish={publish}
      build={build}
      stop={stop.line}
      discard={discard}
      unreadable={unreadable}
      menu={menu}
      drafted={drafted}
      live={live}
      copyLink={live && (hidden || facts?.locked === true)}
      onShow={hidden ? show : undefined}
      title={title}
      facts={facts}
      note={note}
      followed={followed.note ? { ...followed.note, done: followed.done, open: followed.note.open ? () => leave.current(followed.note?.open, followed.done) : undefined } : null}
      walk={walk}
      slips={slips}
      unread={unread}
      goTo={goTo}
      on={{
        reload: () => location.reload(),
        keepMine: () => void autosave.save(true),
        overwrite: () => void runPublish(true),
        confirmDiscard: () => {
          setMenu(false);
          setDiscard("confirm");
        },
        // From the menu's own question too, so the menu makes way for the answer.
        discard: () => {
          setMenu(false);
          void runDiscard();
        },
        cancelDiscard: () => setDiscard("idle"),
        // Read mid-build, the layer no longer says how this page's build goes: the record's follower takes over, with
        // its ring and its note, as after a load.
        dismiss: () => {
          setPublish(null);
          if (ownBuild && build === "building") {
            stopBuild.current();
            setOwnBuild(false);
          }
        },
        closeStop: () => stop.reset(),
        walk: (next) => setWalk(next),
        slips: {
          tick: (id, ticked) => setSlips((rows) => rows && rows.map((row) => (row.id === id ? { ...row, ticked } : row))),
          fix: fixAndPublish,
          asIs: publishAsIs,
          cancel: () => {
            setSlips(null);
            focusPublish();
          },
          read: () => setUnread(null),
        },
        closeMenu: () => setMenu(false),
        closeNote: () => setNote(null),
        // Never two at once: a delete under a running publish could see no published file, then the publish lands.
        deleteStudy: (anyway) => {
          setMenu(false);
          if (busy.current) return;
          void runDelete(anyway);
        },
        unpublish: () => {
          setMenu(false);
          if (busy.current) return;
          void runUnpublish();
        },
        // Each item closes the menu; its answer, if any, takes the slot.
        item: (item) => {
          setMenu(false);
          if (item === "settings") return onSettings("study");
          // The public page in Draft Mode, in its own tab: it shows the last save, and edit mode stays as it is.
          if (item === "preview") return void window.open(`/api/edit/preview?slug=${slug}`, "_blank", "noopener");
          if (busy.current && item !== "history" && item !== "copy") return;
          if (item === "history") return setNote(item);
          if (item === "copy") return void copyLink(`/work/${slug}`).then(({ ok, link }) => setNote(ok ? "copied" : { error: COPY_LINK.failed(link) }));
          if (item === "duplicate") return void runDuplicate();
          leave.current(item === "all" ? "/edit" : undefined);
        },
      }}
    />
  );

  return (
    <CanvasDocument value={setCanvas}>
      {/* A selected block's overlay from Puck, empty since the action bar is off, still lands on this page's body (its
          block gives it no place) as a box that takes clicks. The frame is the one outline. */}
      <style>{"[data-puck-overlay] { display: none; }"}</style>
      <MediaSlug value={slug}>
        <EditorIndex value={index}>
        <Puck
          config={config}
          data={data as Data}
          onChange={change}
          iframe={{ enabled: iframe }}
          viewports={PREVIEWS}
          ui={UI}
          overrides={{ iframe: Frame, actionBar: NoActionBar }}
        >
          <Chrome
            // Walks turn the iframe off: the canvas is then this page.
            canvas={iframe ? canvas : globalThis.document}
            status={saveStatus(status, drafted, phase, build)}
            publishing={stop.line === "stopping" || (stop.line !== "stopped" && (phase === "publishing" || (phase === "published" && build === "building")))}
            following={followed.ring ? followed.status : undefined}
            // Stop is offered once per publish, until it is pressed.
            // Not while the words are read: nothing is sent yet, and a stop would wait for a commit that may not come.
            onStop={canStop && stop.line === null && !reading ? stop.press : undefined}
            stopping={stop.line === "stopping"}
            // Only a publish that broke on the way (the server or the network) is worth a plain retry: problems need a fix
            // and a conflict a choice, which the layer asks for.
            failed={publish && publish !== "publishing" && !publish.ok && "error" in publish ? "publish" : undefined}
            // Nothing drafted is nothing to publish.
            canPublish={drafted}
            publishLabel={homeWaiting ? PUBLISH_WITH_HOME : undefined}
      eye={eye}
            // A publish answers in the layer, so the menu makes way for it.
            onPublish={() => {
              if (!drafted) return;
              // The list is the question on the table: its own buttons publish, and this one points at it.
              if (slips) return document.querySelector<HTMLElement>(".editor-slips-count")?.focus();
              setMenu(false);
              void runPublish();
            }}
            onSetPage={onSetPage}
            // A plain retry can't pass a conflict (autosave waits for a choice), so Try again points at the choice.
            onRetry={() => (choosing ? document.getElementById(KEEP_MINE)?.focus() : void autosave.save())}
            pageOpen={menu || historyOpen}
            history={{ ...steps, open: historyOpen, busy: publish === "publishing" || discard === "deleting" || unpublishing || uploading, onClose: closeHistory, unreadable }}
            // While a publish, copy or delete runs, the menu stays shut: its answer is on its way.
            onPage={() => {
              // The History list is the Page button's layer too: a press on Page only closes it.
              if (historyOpen) return closeHistory();
              // Shut it always may; only opening waits for the answer on its way.
              if (busy.current) return setMenu(false);
              // One layer at a time: the slip list makes way, and nothing is published.
              setSlips(null);
              setNote((shown) => (shown === "duplicating" || shown === "deleting" ? shown : null));
              setSettings(null);
              // One layer at a time, one frame apart: the kit's picker gives focus back as it goes, which would blur the menu
              // shut, so the menu waits a frame.
              if (picker !== null) {
                setPicker(null);
                requestAnimationFrame(() => setMenu(true));
                return;
              }
              setMenu((open) => !open);
            }}
            picker={picker}
            onPicker={(id) => {
              if (id !== null) setSettings(null);
              // The other way round too: the menu's focus return would land after the picker took focus.
              if (id !== null && menu) {
                setMenu(false);
                requestAnimationFrame(() => setPicker(id));
                return;
              }
              setPicker(id);
            }}
            settings={settings}
            onSettings={onSettings}
            slug={slug}
            // The walk's way out on a phone, where there's no Esc: a press on the page's ground.
            onGround={() => setWalk(null)}
            layer={layer}
          />
        </Puck>
        </EditorIndex>
      </MediaSlug>
    </CanvasDocument>
  );
}
