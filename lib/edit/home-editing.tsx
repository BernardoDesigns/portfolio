"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { LockPasswordDialog } from "@/components/editor/LockPasswordDialog";
import { StatusChip } from "@/components/editor/PointerMenu";
import { PageMenu } from "@/components/editor/PageMenu";
import { COPY_LINK, copyLink } from "./copy-link";
import type { SaveStatus } from "@/components/editor/types";
import type { HomeChange } from "../stores/types";
import { exitKeys, isEditKey, isMac } from "../shortcut/edit-shortcut";
import { buildStatus, publishAll, stopBuild as stopSpare } from "./actions";
import type { StopAnswer } from "./build-stop";
import { pollBuild, type BuildLine } from "./build-poll";
import { STOP_WORDS, useStop } from "./use-stop";
import { clearLater, endWatch, endWatchAt, markLater, pageOf, watchPublish } from "./publish-watch";
import { FollowedNote } from "./followed-note";
import { useFollowedPublish } from "./use-followed-publish";
import { frostOut, useSheetClear } from "./sheet-in";
import { useEditLinks } from "./edit-links";
import { discardHomeDraft, publishHome, saveHomeDraft, type SitePage } from "./home";
import { photosLocked as askPhotosLocked, setLockPassword, setPhotosLocked, type LockPasswordResult } from "./lock";
import { lockSite, useSiteLocked } from "./site-lock";

/** Saves an edit into the home draft. Answers with the draft as kept (cleaned), or null when the save failed. */
type Edit = (patch: HomeChange) => Promise<HomeChange | null>;
const HomeEdit = createContext<Edit | null>(null);

/** What the home page's fields call with each edit. Outside the provider (Storybook) an edit is kept as typed and goes nowhere. */
export function useHomeEdit(): Edit {
  return use(HomeEdit) ?? (async (patch) => patch);
}

/**
 * The lock, for the index's rows (the site lane draws the icon and the password dialog). A locked study is published to
 * the private store, and its link asks visitors for the one password that opens every locked study. Listed, its row
 * shows in the public index with a lock; hidden, only its link reaches it.
 */
export type StudyLocks = {
  /** Each study by slug: locked, as the page shows it now (the site's own, with the draft's presses over it). */
  locked: Record<string, boolean>;
  /** Whether that password is set. Publish refuses to lock anything until it is. */
  passwordSet: boolean;
  /**
   * A press of a row's lock. Saves into the home draft, like the eye, and goes live on Publish. False: refused (a
   * draft that isn't ready to publish, a sample) or not saved; `locked` is back as it was and the bar says why.
   */
  toggle: (slug: string, locked: boolean) => Promise<boolean>;
  /** Sets or changes the password (8 characters at least), at once, not on Publish. A change signs every visitor out. */
  setPassword: (password: string) => Promise<LockPasswordResult>;
};
const Locks = createContext<StudyLocks | null>(null);
const NO_LOCKS: StudyLocks = { locked: {}, passwordSet: false, toggle: async () => false, setPassword: async () => ({ ok: false, error: "Not in edit mode." }) };

/** The lock's state and callbacks. Outside the provider (Storybook) nothing is locked and a press does nothing. */
export function useStudyLocks(): StudyLocks {
  return use(Locks) ?? NO_LOCKS;
}

/** Runs something that happens at once, outside the draft: true when it went through. */
type Run = (doing: string, action: () => Promise<{ ok: true } | { ok: false; error?: string }>) => Promise<boolean>;
const HomeRun = createContext<Run | null>(null);

/**
 * For what the index's rows do right away (duplicate, unpublish, delete). The bar says `doing` while it runs, and why
 * if it fails. It waits for the saves under way first, and never runs during a publish. Outside the provider
 * (Storybook) the action just runs.
 */
export function useHomeRun(): Run {
  return use(HomeRun) ?? (async (_doing, action) => (await action()).ok);
}

/**
 * Home's Publish all, as the index's rows see it. went: the studies it published and left no draft of, which now read
 * Published. busy: it is under way, and a row's link waits, since leaving would drop the news of it.
 */
type All = { went: ReadonlySet<string>; busy: () => boolean };
const NO_ALL: All = { went: new Set(), busy: () => false };
const PublishedAll = createContext<All>(NO_ALL);
export const usePublishedAll = (): All => use(PublishedAll);

/** Home's Publish while case studies wait with unpublished changes: one press sends them too. */
export const PUBLISH_ALL = "Publish all";

const said = (error: unknown) => (error instanceof Error ? error.message : String(error));
const BUILD: Record<Exclude<BuildLine, "building" | "live">, string> = {
  failed: "Published, but the site's build failed, so the site still shows the previous version. Vercel says why.",
  slow: "Published. Still building. Check back later.",
  unchecked: "Published. The build can't be checked from here. Vercel shows how it went.",
};

/**
 * Home in edit mode keeps a draft, as a case study does: every edit on the page saves into one stored draft, the bar at
 * the bottom right says where the page stands, and nothing reaches the site until Publish, which lands the whole draft
 * as one commit. Discard deletes the draft and loads the page again as the site has it.
 */
type Props = {
  initial: HomeChange;
  drafted: boolean;
  /** Whose draft this is. Each page keeps its own. */
  page?: SitePage;
  /** The public page this one edits: where Exit edit mode and the edit key go. */
  back?: string;
  /** The page's name, as the Page menu's discard question says it. */
  title?: string;
  /** Each study's lock by slug as the page opens, home only, and whether the password for hidden pages is set (home and Photography). */
  locked?: Record<string, boolean>;
  passwordSet?: boolean;
  /** This deployment can stop a build: while a publish builds, the bar offers Stop. */
  canStop?: boolean;
  /** Home only: the case studies that are on the site and have unpublished changes, by slug. Publish sends them too. */
  waiting?: string[];
  children: ReactNode;
};

export function HomeEditing({ initial, drafted: loaded, page = "home", back = "/", title = "Home", locked: lockedAtLoad, passwordSet: passwordAtLoad = false, canStop = false, waiting: waitingAtLoad, children }: Props) {
  // The studies Publish all has sent and left no draft of. What still waits is the rest.
  const [went, setWent] = useState<ReadonlySet<string>>(NO_ALL.went);
  const [passed, setPassed] = useState<ReadonlySet<string>>(NO_ALL.went);
  // What Publish all left out and why, kept apart from trouble so the build's own news still shows beside it.
  const [skipped, setSkipped] = useState("");
  const studiesWaiting = useMemo(() => (page === "home" ? (waitingAtLoad ?? []).filter((slug) => !went.has(slug) && !passed.has(slug)) : []), [page, waitingAtLoad, went, passed]);
  // The draft as the page has it, and as the store last kept it.
  const change = useRef(initial);
  const kept = useRef(initial);
  const [saving, setSaving] = useState(false);
  const [drafted, setDrafted] = useState(loaded);
  const [publishing, setPublishing] = useState(false);
  const publishingNow = useRef(false);
  // A publish this tab made, and how its build went. null: none yet, or an edit since.
  const [build, setBuild] = useState<BuildLine | null>(null);
  const [trouble, setTrouble] = useState("");
  // A publish that didn't go through: the button says Retry publish until the next try.
  const [publishFailed, setPublishFailed] = useState(false);
  // A save that didn't go through: the button says Not saved · Retry, and a press sends the edit again.
  const [unsaved, setUnsaved] = useState<HomeChange | null>(null);
  // What is being done right now outside the draft, in the bar's words: "Discarding…", or a row's own action.
  const [doing, setDoing] = useState("");
  const [pageOpen, setPageOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  // The whole site's lock: as the store has it, and what the bar says once a lock or an unlock went through.
  const siteLocked = useSiteLocked();
  const [siteSaid, setSiteSaid] = useState("");
  // The photography page's own lock, asked once as its editor opens. False until the store says otherwise.
  const [photosLocked, setPhotosLockedNow] = useState(false);
  useEffect(() => {
    if (page !== "photography") return;
    let live = true;
    void askPhotosLocked().then((locked) => live && locked !== null && setPhotosLockedNow(locked), () => {});
    return () => void (live = false);
  }, [page]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const stopBuild = useRef(() => {});
  useEffect(() => () => stopBuild.current(), []);
  // Stop, for the publish on its way: a stopped build is no longer followed.
  const stop = useStop(() => (stopBuild.current(), endWatch()));
  // A publish made on another editor page, or this page's own once an edit stopped it being followed here.
  const followed = useFollowedPublish(build !== null);

  /**
   * One save at a time, in the order the edits were made. Each sends the whole draft as it stands when its turn comes.
   * A save that fails takes the draft back to the last one kept and says why; the field that asked puts its words back.
   */
  const send = useCallback(() => {
    waiting.current += 1;
    setSaving(true);
    const run = queue.current.then(async () => {
      const sent = change.current;
      const result = await saveHomeDraft(sent, page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
      waiting.current -= 1;
      if (result.ok) {
        kept.current = result.change;
        setDrafted(true);
        setUnsaved(null);
      } else {
        // A later save still waiting carries the same edit, and fails the same way: it does the going back.
        if (waiting.current === 0) change.current = kept.current;
        setUnsaved(sent);
        setTrouble(result.error.startsWith("Couldn't save") ? result.error : `Couldn't save: ${result.error}`);
      }
      if (waiting.current === 0) setSaving(false);
      return result.ok ? result.change : null;
    });
    queue.current = run;
    return run;
  }, [page]);

  const edit = useCallback<Edit>(
    (patch) => {
      const hidden = patch.hidden ? { ...change.current.hidden, ...patch.hidden } : change.current.hidden;
      const locked = patch.locked ? { ...change.current.locked, ...patch.locked } : change.current.locked;
      const photography = patch.photography ? { ...change.current.photography, ...patch.photography } : change.current.photography;
      change.current = { ...change.current, ...patch, ...(hidden ? { hidden } : {}), ...(locked ? { locked } : {}), ...(photography ? { photography } : {}) };
      setUnsaved(null);
      // An edit after a publish starts a new draft: the last build's news no longer describes the page.
      stopBuild.current();
      stop.reset();
      setBuild(null);
      setTrouble("");
      setSkipped("");
      // The build goes on all the same: it is followed from the record now, which says this edit came after.
      markLater(pageOf(location.pathname));
      return send();
    },
    [send],
  );

  const [locked, setLocked] = useState(lockedAtLoad ?? {});
  const [passwordSet, setPasswordSet] = useState(passwordAtLoad);
  const locks = useMemo<StudyLocks>(
    () => ({
      locked,
      passwordSet,
      async toggle(slug, next) {
        setLocked((now) => ({ ...now, [slug]: next }));
        if (await edit({ locked: { [slug]: next } })) return true;
        setLocked((now) => ({ ...now, [slug]: !next }));
        return false;
      },
      async setPassword(password) {
        const result = await setLockPassword(password).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
        if (result.ok) setPasswordSet(true);
        return result;
      },
    }),
    [locked, passwordSet, edit],
  );
  // The password dialog, from the Page menu.
  const [passwordDialog, setPasswordDialog] = useState<"open" | "saving" | null>(null);
  const [passwordRefused, setPasswordRefused] = useState<string>();

  async function publish() {
    if (publishingNow.current) return;
    setPublishing(true);
    publishingNow.current = true;
    setPublishFailed(false);
    setTrouble("");
    setSkipped("");
    stopBuild.current();
    stop.reset();
    // The last build's line goes with it: a press that then publishes nothing must not read as still publishing.
    setBuild(null);
    await queue.current;
    // With case studies waiting, home's Publish sends them too (docs/specs/publish-all-from-home.md).
    const all = studiesWaiting.length > 0;
    // The draft as it stood when it was sent: an edit made while the publish runs starts a new one, and stays.
    const sent = change.current;
    let commit: string | null;
    let spare: Promise<StopAnswer> | undefined;
    let homeWent = true;
    let nothing = false;
    if (all) {
      const result = await publishAll().catch(() => null);
      // No answer: some of it may be on the site and some not. The page as the stores now have it says which.
      // An edit made during the press is saved first, so the load keeps it.
      if (!result) return (await queue.current, window.location.reload());
      setPublishing(false);
      publishingNow.current = false;
      if (!result.ok) {
        stop.reset();
        setPublishFailed(true);
        return setTrouble(result.error);
      }
      homeWent = result.home;
      nothing = !result.home && result.went.length === 0;
      // Passed over in silence: published, discarded or taken off the site from another tab since this page loaded.
      // It no longer waits here; when nothing else went either, the page loads again and shows what is true.
      const answered = new Set([...result.went.map((study) => study.slug), ...result.skipped.map((study) => study.slug)]);
      const passed = studiesWaiting.filter((slug) => !answered.has(slug));
      if (nothing && passed.length && !result.skipped.length) return (await queue.current, window.location.reload());
      if (passed.length) setPassed((now) => new Set([...now, ...passed]));
      const gone = result.went.filter((study) => !study.stays).map((study) => study.slug);
      if (gone.length) setWent((now) => new Set([...now, ...gone]));
      setSkipped(result.skipped.map((study) => study.words).join(" "));
      commit = result.commits.at(-1) ?? null;
      // One build to wait for and to pay for: every commit before the last is spare, where a stop is set up. Stop then
      // means none of them goes live, and the first that couldn't be stopped is the answer.
      const spares = canStop ? result.commits.slice(0, -1).map((sha) => stopSpare(sha).catch(() => "error" as const)) : [];
      if (spares.length) spare = Promise.all(spares).then((answers) => answers.find((answer) => answer !== "stopped") ?? "stopped");
    } else {
      const result = await publishHome(page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
      setPublishing(false);
      publishingNow.current = false;
      if (!result.ok) {
        stop.reset();
        setPublishFailed(true);
        return setTrouble(result.error);
      }
      commit = result.commit;
    }
    if (homeWent && change.current === sent) {
      change.current = {};
      kept.current = {};
      setDrafted(false);
    }
    // Every study was skipped and home had nothing: nothing was published, and the bar has said why.
    if (nothing) return stop.reset();
    // Nothing builds: an earlier publish of this page is no longer the one to follow.
    if (!commit) return (endWatchAt(pageOf(location.pathname)), stop.landed(null), setBuild("live"));
    const followed = commit;
    setBuild("building");
    // Written down for the other editor pages; this page says how it went itself, and the record ends with that.
    watchPublish({ to: pageOf(location.pathname), name: title, commit: followed });
    stopBuild.current = pollBuild(() => buildStatus(followed), (line) => (setBuild(line), endWatch(followed)));
    stop.landed(followed, spare);
  }

  async function discard() {
    setPageOpen(false);
    setDoing("Discarding…");
    await queue.current;
    const result = await discardHomeDraft(page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
    // A full load: the fields then show the site's own words and order, with no draft over them.
    // The edit made after a Publish went with the draft: the record of that publish no longer speaks of one.
    if (result.ok) return (clearLater(pageOf(location.pathname)), window.location.reload());
    setDoing("");
    setTrouble(result.error);
  }

  const running = useRef(false);
  const run = useCallback<Run>(async (words, action) => {
    if (publishingNow.current || running.current) return false;
    running.current = true;
    setPageOpen(false);
    setTrouble("");
    setSkipped("");
    setDoing(words);
    await queue.current;
    const result = await action().catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
    running.current = false;
    // Done: the caller loads a page next, and the bar keeps its words until then.
    if (result.ok) return true;
    setDoing("");
    setTrouble(result.error ?? "That didn't go through. Try again.");
    return false;
  }, []);

  /** Locks or unlocks the whole site, at once: no draft, no publish. The bar says what visitors now see. */
  async function lockTheSite(locked: boolean) {
    setSiteSaid("");
    if (!(await run(locked ? "Locking the site…" : "Unlocking the site…", () => lockSite(locked)))) return;
    setDoing("");
    setSiteSaid(locked ? "Site locked. Visitors see Under construction." : "Site unlocked. Visitors are back in.");
  }

  /** Puts the photography page behind the password, or takes it out, at once: no draft, no publish. */
  async function lockThePhotos(locked: boolean) {
    setSiteSaid("");
    if (!(await run(locked ? "Hiding the page…" : "Showing the page…", () => setPhotosLocked(locked)))) return;
    setDoing("");
    setPhotosLockedNow(locked);
    setSiteSaid(locked ? "Photography hidden. Visitors need the password." : "Photography is showing. Anyone can see it.");
  }

  /**
   * Leaves edit mode for the public home, still signed in, once what was typed is kept: a field saves when focus leaves
   * it, so focus goes first. Mid-publish the answer would be skipped, so it waits to be asked again.
   */
  const leaving = useRef(false);
  const draftedNow = useRef(drafted);
  useEffect(() => void (draftedNow.current = drafted));
  // This page is ready as it mounts: the draft sheet, if one is down, clears.
  useSheetClear(true, globalThis.window);
  const exit = useCallback(async (to: string = back, leavingNow?: () => void) => {
    if (publishingNow.current || leaving.current) return;
    leaving.current = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((resolve) => setTimeout(resolve, 50));
    // A save that failed answers null and stays here: the bar says why. A full load on purpose: the public home is then
    // drawn without any of the editor.
    if ((await queue.current) !== null && waiting.current === 0) {
      // To a public page the draft sheet frosts over first, and says whether a draft waits.
      await frostOut(to, draftedNow.current, window);
      leavingNow?.();
      return location.assign(to);
    }
    leaving.current = false;
  }, [back]);
  // The site's own links (the bar, the footer, an index row) open the editor's side of where they lead, once the edit is kept.
  const go = useCallback((to: string) => void exit(to), [exit]);
  useEditLinks(typeof document === "undefined" ? undefined : document, go);
  // Cmd+Shift+E (Ctrl+Shift+E off a Mac) leaves, as it does in a case study: the public pages' listener stands down under /edit.
  useEffect(() => {
    const mac = isMac();
    const onKey = (event: KeyboardEvent) => {
      if (!isEditKey(event, mac)) return;
      event.preventDefault();
      void exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit]);

  // A stopped build is over: the page then holds changes the site doesn't show, until the next publish.
  const waitingOnBuild = build === "building" && stop.line !== "stopped";
  const stopNews = stop.line && stop.line !== "stopping" ? STOP_WORDS[stop.line] : "";
  // Case studies waiting are unpublished changes as home sees them: the dot and the words say so, and Publish is lit.
  const status: SaveStatus = saving ? "saving" : unsaved ? "error" : drafted ? "saved" : (build && build !== "live") || studiesWaiting.length ? "unpublished" : "live";
  const all = useMemo<All>(() => ({ went, busy: () => publishingNow.current }), [went]);
  // A skipped study's sentence never hides how the stop or the build ended: both are said.
  const ended = stopNews || (build && build !== "building" && build !== "live" ? BUILD[build] : "");
  const news = trouble || [ended, skipped].filter(Boolean).join(" ");

  return (
    <HomeEdit value={edit}>
      <Locks value={locks}>
        <HomeRun value={run}>
          <PublishedAll value={all}>{children}</PublishedAll>
        </HomeRun>
      </Locks>
      <StatusChip
        status={status}
        statusText={waitingOnBuild && status === "unpublished" ? "Publishing" : undefined}
        publishing={stop.line === "stopping" || publishing || (waitingOnBuild && !drafted && !saving)}
        following={followed.ring ? followed.status : undefined}
        // Stop is offered once per publish, until it is pressed.
        onStop={canStop && stop.line === null ? stop.press : undefined}
        stopping={stop.line === "stopping"}
        failed={saving ? undefined : unsaved ? "save" : publishFailed && (drafted || studiesWaiting.length > 0) ? "publish" : undefined}
        canPublish={(drafted || studiesWaiting.length > 0) && !saving}
        publishLabel={studiesWaiting.length ? PUBLISH_ALL : undefined}
        toolsOpen={toolsOpen}
        onAction={(action) => {
          if (action === "tools") return setToolsOpen((open) => !open);
          if (action === "page") return (setSiteSaid(""), setPageOpen((open) => !open));
          if (action === "publish") return void publish();
          // The edit that wasn't kept, sent again as it was.
          // A full load after: a field that put its old words back then shows what was kept.
          if (action === "retry" && unsaved) return void edit(unsaved).then((kept) => kept && window.location.reload());
        }}
        pageOnly
        pageOpen={pageOpen}
        siteLocked={siteLocked}
      >
        {/* The same Page menu as a case study's, with the two items every page has (docs/specs/same-edit-mode.md), on home and Photography the password for hidden pages, and on home the whole site's lock. */}
        {pageOpen ? (
          <PageMenu
            only={page === "home" ? ["password", "site", "exit", "discard"] : page === "photography" ? ["password", "photos", "copy", "exit", "discard"] : ["exit", "discard"]}
            onPhotosLock={page === "photography" ? (locked) => void lockThePhotos(locked) : undefined}
            photosLocked={photosLocked}
            // A hidden page is sent by its link.
            copyLink={page === "photography" && photosLocked}
            onSiteLock={page === "home" ? (locked) => void lockTheSite(locked) : undefined}
            siteLocked={siteLocked}
            title={title}
            // The one password for hidden pages, set from home or from Photography in the same words.
            onPassword={
              page === "home" || page === "photography"
                ? () => {
                    // The menu goes first, in a render of its own: focus is back on Page before the dialog mounts, so
                    // that is where it returns when the dialog closes.
                    flushSync(() => setPageOpen(false));
                    setPasswordRefused(undefined);
                    setPasswordDialog("open");
                  }
                : undefined
            }
            onAction={(item) => {
              setPageOpen(false);
              if (item === "copy") return void copyLink(back).then(({ ok, link }) => setSiteSaid(ok ? COPY_LINK.said : COPY_LINK.failed(link)));
              if (item === "exit") void exit();
            }}
            onDiscard={() => void discard()}
            canDiscard={drafted && !publishing}
            onClose={() => setPageOpen(false)}
            exitHint={exitKeys()}
          />
        ) : doing ? (
          <div className="editor-layer editor-surface" role="status">
            {doing}
          </div>
        ) : news ? (
          <div className="editor-layer editor-surface" role="alert">
            {news}
          </div>
        ) : followed.note && !publishing ? (
          // How a publish made on another editor page ended, until it is read: below this page's own trouble. The same
          // note as a case study's. Open it ends the record only as the page leaves: a save that failed keeps both here.
          <FollowedNote words={followed.note.words} alert={followed.note.alert} done={followed.done} open={followed.note.open ? () => void exit(followed.note?.open, followed.done) : undefined} />
        ) : siteSaid ? (
          <div className="editor-layer editor-surface" role="status">
            {siteSaid}
          </div>
        ) : null}
        {/* Inside the chip, so a press in the dialog doesn't fold the bar that Page, where focus returns, sits on. Esc
            closes the dialog alone: it stops here, or the chip would fold the bar with it. No box of its own. */}
        {passwordDialog ? (
          <div style={{ display: "contents" }} onKeyDown={(event) => event.key === "Escape" && event.stopPropagation()}>
            <LockPasswordDialog
              replacing={passwordSet}
              waiting={passwordDialog === "saving"}
              error={passwordRefused}
              onClose={() => setPasswordDialog(null)}
              onSubmit={async (password) => {
                setPasswordDialog("saving");
                const result = await locks.setPassword(password);
                setPasswordRefused(result.ok ? undefined : result.error);
                setPasswordDialog(result.ok ? null : "open");
              }}
            />
          </div>
        ) : null}
      </StatusChip>
    </HomeEdit>
  );
}
