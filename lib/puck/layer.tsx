import { useEffect, useRef, type ReactNode } from "react";
import { PageMenu, type PageMenuItem } from "../../components/editor/PageMenu";
import type { PublishResult } from "../edit/actions";
import { NO_ANSWER, type Status } from "../edit/autosave";
import type { BuildLine } from "../edit/build-poll";
import { FollowedNote } from "../edit/followed-note";
import { STOP_WORDS, type StopLine } from "../edit/use-stop";
import { onEscape } from "../../components/editor/keys";
import { COPY_LINK } from "../edit/copy-link";
import { exitKeys } from "../shortcut/edit-shortcut";
import { useSiteLocked } from "../edit/site-lock";
import { PublishWalk } from "../../components/editor/PublishWalk";
import { SlipList, type SlipRow } from "../../components/editor/SlipList";
import type { GoTo } from "./chrome";
import { isDone, nextOpen, type Walk } from "./walk";

export type Discard = "idle" | "confirm" | "deleting" | "conflict" | "error";
/** What a Page menu item left in the slot: a plain line, work under way, a delete's question, or words on a failure. */
export type PageNote = null | "history" | "copied" | "duplicating" | "deleting" | "unpublishing" | "unpublished" | "changed" | { error: string };
export type Publish = PublishResult | { ok: false; unsaved: true } | { ok: false; error: true } | "publishing" | null;

export type LayerProps = {
  status: Status;
  publish: Publish;
  build: BuildLine;
  /** The publish's stop, if one was asked. */
  stop?: StopLine;
  discard: Discard;
  unreadable: boolean;
  /** The Page button's layer is open. */
  menu: boolean;
  drafted: boolean;
  /** The study is on the site for visitors now, so Unpublish has something to take down. */
  live: boolean;
  /** The study is on the site but hidden (off the index or behind the password): the menu has Copy link. */
  copyLink?: boolean;
  /** The study is hidden from the index: the menu has Show in the index, which fires this. */
  onShow?: () => void;
  /** The study's title as it stands, for the delete question. */
  title: string;
  /** What the unpublish and delete questions may truthfully say (PageMenu's askWords), asked afresh as the menu opens. */
  facts?: { locked: boolean; never: boolean };
  note: PageNote;
  /** How a publish made on another editor page ended (lib/edit/publish-watch.ts), until it is read. open: to that page. */
  followed?: { words: string; alert: boolean; open?: () => void; done: () => void } | null;
  /** A refused Publish's steps, walked one at a time. */
  walk: Walk | null;
  /** What the read before a Publish found, waiting for his ticks (docs/specs/proofread-at-publish.md). */
  slips?: SlipRow[] | null;
  /** The publish that went through was not read: the reader had no answer, or the study is too long for one read. */
  unread?: "failed" | "long" | null;
  goTo: GoTo;
  on: {
    reload: () => void;
    keepMine: () => void;
    overwrite: () => void;
    confirmDiscard: () => void;
    discard: () => void;
    cancelDiscard: () => void;
    dismiss: () => void;
    /** A stop that didn't stop anything was read. */
    closeStop?: () => void;
    closeMenu: () => void;
    item: (item: PageMenuItem) => void;
    deleteStudy: (anyway?: boolean) => void;
    unpublish: () => void;
    closeNote: () => void;
    /** The walk moved, or ended (null). */
    walk: (next: Walk | null) => void;
    /** The slip list: a tick, its two publishes, its way out, and the not-read note read. */
    slips?: { tick: (id: string, ticked: boolean) => void; fix: (sawAll: boolean) => void; asIs: (sawAll: boolean) => void; cancel: () => void; read: () => void };
  };
};

/**
 * autoFocus in an effect, not the attribute: a menu closing in the same render hands focus back to whatever opened it
 * (the canvas, often) in its cleanup, after the attribute has already run.
 */
function Btn({ children, onClick, id, autoFocus }: { children: ReactNode; onClick: () => void; id?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <button ref={ref} type="button" className="editor-btn" onClick={onClick} id={id}>
      {children}
    </button>
  );
}

/**
 * The bar's child slot. Trouble is an alert, news a status. Esc inside a layer stays in it (the kit's onEscape stops
 * it), so it never reaches the bar, where page mode's Esc leaves edit mode; a layer with a way out takes that instead.
 */
const Layer = ({ children, alert, onEscape: close = () => {} }: { children: ReactNode; alert?: boolean; onEscape?: () => void }) => (
  <div className="editor-layer editor-surface" role={alert ? "alert" : "status"} onKeyDown={onEscape(close)}>
    {children}
  </div>
);

/** The conflict layer's Keep mine: the bar's Try again moves focus here, since a plain retry can't pass a conflict. */
export const KEEP_MINE = "keep-mine";

/**
 * Everything that needs words or a choice, one at a time: a choice that could lose work, then what the person opened
 * (the discard flow, the Page menu), then what a publish said, then passive trouble the bar already flags. The wording
 * is the editor's from before the bar.
 */
/** What a publish that was not read says, once it has gone through. */
export const UNREAD_WORDS = { failed: "The words weren't checked this time.", long: "Too long to check in one go." } as const;

export function EditorLayer({ status, publish, build, stop, discard, unreadable, menu, drafted, live, copyLink, onShow, title, facts, note, followed, walk, slips, unread, goTo, on }: LayerProps): ReactNode {
  if (status.kind === "conflict" || (status.kind === "error" && status.conflict)) {
    return (
      <Layer alert>
        The stored draft changed since this page opened, maybe in another tab. Nothing was overwritten.{" "}
        <Btn onClick={on.reload}>Load the newer draft</Btn> <Btn onClick={on.keepMine} id={KEEP_MINE}>Keep mine</Btn>
      </Layer>
    );
  }

  if (discard === "confirm") {
    return (
      <Layer key="discard-confirm" onEscape={on.cancelDiscard}>
        Delete the draft? You&apos;ll be back at the published version, or at the list if this was never published.
        This can&apos;t be undone. <Btn onClick={on.discard}>Delete draft</Btn> <Btn onClick={on.cancelDiscard} autoFocus>Cancel</Btn>
      </Layer>
    );
  }
  if (discard === "deleting") return <Layer>Deleting the draft…</Layer>;
  if (discard === "conflict") {
    return (
      <Layer alert onEscape={on.cancelDiscard}>
        The draft changed since this page opened, maybe in another tab, so nothing was deleted.{" "}
        <Btn onClick={on.reload}>Load the newer draft</Btn> <Btn onClick={on.cancelDiscard}>Done</Btn>
      </Layer>
    );
  }
  if (discard === "error") {
    return (
      <Layer alert onEscape={on.cancelDiscard}>
        Couldn&apos;t delete the draft: {NO_ANSWER} <Btn onClick={on.cancelDiscard}>Done</Btn>
      </Layer>
    );
  }

  // The slips wait for his answer above everything but a choice that could lose work: nothing is sent until he presses.
  if (slips && on.slips) return <SlipList rows={slips} onTick={on.slips.tick} onFix={on.slips.fix} onAsIs={on.slips.asIs} onCancel={on.slips.cancel} />;

  if (menu) return <Menu title={title} drafted={drafted} live={live} copyLink={copyLink} onShow={onShow} facts={facts} on={on} />;
  if (note === "duplicating") return <Layer>Copying the case study…</Layer>;
  if (note === "deleting") return <Layer>Deleting the case study…</Layer>;
  if (note === "unpublishing") return <Layer>Taking it off the site…</Layer>;
  if (note === "changed") {
    return (
      <Layer key="delete-changed" alert onEscape={on.closeNote}>
        The published version changed since this draft began. Delete anyway removes what&apos;s on the site now.{" "}
        <Btn onClick={() => on.deleteStudy(true)}>Delete anyway</Btn> <Btn onClick={on.closeNote} autoFocus>Cancel</Btn>
      </Layer>
    );
  }
  // "history" is the session's list, which the chrome draws in this slot (lib/puck/history.tsx).
  if (note && note !== "history") {
    const line =
      note === "copied"
          ? COPY_LINK.said
          : note === "unpublished"
          ? "Unpublished. It's off the site and everything here is kept. The eye on its row in the index shows it again."
          : note.error;
    return (
      <Layer key="page-note" alert={typeof note === "object"} onEscape={on.closeNote}>
        {line} <Btn onClick={on.closeNote} autoFocus>Done</Btn>
      </Layer>
    );
  }

  const saveError = status.kind === "error" ? <Layer alert>Couldn&apos;t save: {status.message}</Layer> : null;

  if (walk) return <WalkLayer walk={walk} goTo={goTo} onWalk={on.walk} />;
  // Below what this page asks, what its own Publish is doing and its own trouble (a save or a publish that didn't go
  // through, a stop that was asked); above its good news: the followed build ended now, and its page is not on screen.
  const ownTrouble = saveError !== null || (publish !== null && publish !== "publishing" && (!publish.ok || (stop !== null && stop !== undefined && stop !== "stopping")));
  if (followed && publish !== "publishing" && !ownTrouble) return <FollowedNote {...followed} />;
  if (publish && publish !== "publishing") {
    if (publish.ok) {
      // A publish that went through is news, and a failed build stays until the next publish: a save error made since
      // says what to fix, so it comes first.
      if (saveError) return saveError;
      // Stopped stays until the fix is typed: the site and this page differ meanwhile. The other two are read and closed.
      if (stop === "stopped") return <Layer>{STOP_WORDS.stopped}</Layer>;
      if (stop === "late" || stop === "error") {
        return (
          <Layer alert={stop === "error"} onEscape={on.closeStop}>
            {STOP_WORDS[stop]} <Btn onClick={() => on.closeStop?.()}>Done</Btn>
          </Layer>
        );
      }
      // The study is published and home's waiting changes are not: said until read, since the index is not as the
      // editor shows it.
      if (publish.home && "error" in publish.home) {
        return (
          <Layer alert onEscape={on.dismiss}>
            Published, but home&apos;s changes didn&apos;t go with it. {publish.home.error} Publish them from the home page. <Btn onClick={on.dismiss}>Done</Btn>
          </Layer>
        );
      }
      const left = publish.draftLeft ? "Published, but the draft couldn't be deleted, so it still counts as unpublished changes. " : "Published. ";
      // It went out unread: said once, while it builds and after, until it is read. A failed build has its own words first.
      if (unread && build !== "failed") {
        return (
          <Layer onEscape={on.slips?.read}>
            {left}
            {UNREAD_WORDS[unread]} <Btn onClick={() => on.slips?.read()}>Done</Btn>
          </Layer>
        );
      }
      // Building: the bar says Publishing until the poll answers.
      if (build === "building") return publish.draftLeft ? <Layer>{left}Building…</Layer> : null;
      // Live needs no note: the button says Published, then the bar folds. Only a draft left behind is worth a word.
      if (build === "live") {
        return publish.draftLeft ? (
          <Layer onEscape={on.dismiss}>
            {left}Live. <Btn onClick={on.dismiss}>Done</Btn>
          </Layer>
        ) : null;
      }
      if (build === "failed") {
        return <Layer alert>{left}The build failed or was canceled, so the site still shows the previous version. The commit is in GitHub; Vercel says why.</Layer>;
      }
      if (build === "slow") return <Layer>{left}Still building. Check back later.</Layer>;
      return <Layer>{left}The build can&apos;t be checked from here. Vercel shows how it went.</Layer>;
    }
    if ("problems" in publish) {
      return (
        <Layer alert onEscape={on.dismiss}>
          Can&apos;t publish yet. Fix these first:
          <ul>{publish.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
          <Btn onClick={on.dismiss}>Done</Btn>
        </Layer>
      );
    }
    if ("changed" in publish) {
      return (
        <Layer alert>
          The published version changed since you started. <Btn onClick={on.overwrite}>Overwrite</Btn>{" "}
          <Btn onClick={on.confirmDiscard}>Reload</Btn>
        </Layer>
      );
    }
    if ("conflict" in publish) {
      return (
        <Layer alert>
          The draft changed since this page opened, maybe in another tab, so nothing was published.{" "}
          <Btn onClick={on.reload}>Load the newer draft</Btn>
        </Layer>
      );
    }
    if ("unsaved" in publish) return <Layer alert>The latest changes aren&apos;t saved yet, so nothing was published. Save, then publish again.</Layer>;
    return <Layer alert>Couldn&apos;t publish: {NO_ANSWER}</Layer>;
  }

  // Below what the person opened and what a publish asks of them: the bar already says Not saved, with Try again.
  if (saveError) return saveError;

  if (unreadable) {
    return (
      <Layer alert>
        The draft couldn&apos;t be read, so this is the published page. Saving will ask before replacing it.{" "}
        <Btn onClick={on.confirmDiscard}>Discard draft</Btn>
      </Layer>
    );
  }
  return null;
}

/**
 * The kit's PageMenu. It closes itself on Esc and Tab; focus leaving it any other way closes it too, so nothing stays
 * open behind the person. Checked once focus has settled, since the menu swapping in place for a question drops focus
 * for a moment.
 */
function Menu({ title, drafted, live, copyLink, onShow, facts, on }: Pick<LayerProps, "title" | "drafted" | "live" | "copyLink" | "onShow" | "facts" | "on">) {
  // Focus leaving the menu closes it. Listened for on the document, not on a wrapper: the menu has to be the chip's own
  // child to stack above it.
  const close = on.closeMenu;
  // While the whole site is locked, the menu says so and points home, where the switch is.
  const siteLocked = useSiteLocked();
  useEffect(() => {
    const left = (event: FocusEvent) => {
      if (!(event.target as Element).closest?.(".editor-menu")) return;
      setTimeout(() => {
        if (!document.activeElement?.closest(".editor-menu")) close();
      });
    };
    document.addEventListener("focusout", left);
    return () => document.removeEventListener("focusout", left);
  }, [close]);
  return <PageMenu copyLink={copyLink} onShow={onShow && (() => (close(), onShow()))} title={title} onAction={on.item} onDelete={() => on.deleteStudy()} onDiscard={on.discard} canDiscard={drafted} onUnpublish={live ? on.unpublish : undefined} locked={facts?.locked} never={facts?.never} onClose={on.closeMenu} exitHint={exitKeys()} siteLocked={siteLocked} />;
}

/** A link to paste or a picture chosen in the popover: the walk opens Settings on the way there. */
const inSettings = (fix: string) => /in Settings\.$/.test(fix);

/**
 * The publish walk (docs/specs/publish-walk.md): one problem at a time, its element chosen and scrolled into view, the
 * next one a beat after it's fixed. Show all lists them, each a jump. Esc ends it, and so does a press on the page's
 * empty ground (never one on an element: that's how a fix is made); Publish checks everything again.
 */
function WalkLayer({ walk, goTo, onWalk }: { walk: Walk; goTo: GoTo; onWalk: (next: Walk | null) => void }) {
  const { steps, at, mode } = walk;
  const step = steps[at];
  // Each new step is put in front of the person once; the walk's own re-renders (a tick, a keystroke) leave it.
  const go = useRef(goTo);
  useEffect(() => void (go.current = goTo));
  useEffect(() => {
    if (mode === "one" && step?.block) go.current(step.block, inSettings(step.fix));
  }, [at, mode, step?.block, step?.fix]);
  const move = (i: number | null) => i !== null && i >= 0 && onWalk({ ...walk, at: i, mode: "one" });
  // The kit's walk is the bar's alert line itself, so it takes the slot as it is. Its places read "Image, block 4", and
  // its fix stands as a sentence of its own.
  return (
    <PublishWalk
      problems={steps.map((s, i) => ({ id: s.key, where: s.where.replace(/ \(block (\d+)\)$/, ", block $1") || "The study", fix: s.fix.charAt(0).toUpperCase() + s.fix.slice(1), done: isDone(walk, i) }))}
      at={at}
      mode={mode}
      onGo={move}
      onNext={() => move(nextOpen(walk, at))}
      onBack={() => move(at - 1)}
      onMode={(next) => onWalk({ ...walk, mode: next })}
      onEnd={() => onWalk(null)}
    />
  );
}
