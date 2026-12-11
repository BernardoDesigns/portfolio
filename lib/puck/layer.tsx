import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PageMenu, type PageMenuItem } from "../../components/editor/PageMenu";
import type { PublishResult } from "../edit/actions";
import { NO_ANSWER, type Status } from "../edit/autosave";
import type { BuildLine } from "../edit/build-poll";
import { onEscape } from "../../components/editor/keys";

export type Discard = "idle" | "confirm" | "deleting" | "conflict" | "error";
/** What a Page menu item left in the slot: a plain line, work under way, a delete's question, or words on a failure. */
export type PageNote = null | "history" | "settings" | "duplicating" | "deleting" | "changed" | { error: string };
export type Publish = PublishResult | { ok: false; unsaved: true } | { ok: false; error: true } | "publishing" | null;

export type LayerProps = {
  status: Status;
  publish: Publish;
  build: BuildLine;
  discard: Discard;
  unreadable: boolean;
  liveUrl: string;
  /** The Page button's layer is open. */
  menu: boolean;
  drafted: boolean;
  slug: string;
  /** The study's title as it stands, for the delete question. */
  title: string;
  note: PageNote;
  on: {
    reload: () => void;
    keepMine: () => void;
    overwrite: () => void;
    confirmDiscard: () => void;
    discard: () => void;
    cancelDiscard: () => void;
    dismiss: () => void;
    closeMenu: () => void;
    item: (item: PageMenuItem) => void;
    deleteStudy: (anyway?: boolean) => void;
    closeNote: () => void;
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
export function EditorLayer({ status, publish, build, discard, unreadable, liveUrl, menu, drafted, slug, title, note, on }: LayerProps): ReactNode {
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

  if (menu) return <Menu title={title} drafted={drafted} slug={slug} on={on} />;
  if (note === "duplicating") return <Layer>Copying the case study…</Layer>;
  if (note === "deleting") return <Layer>Deleting the case study…</Layer>;
  if (note === "changed") {
    return (
      <Layer key="delete-changed" alert onEscape={on.closeNote}>
        The published version changed since this draft began. Delete anyway removes what&apos;s on the site now.{" "}
        <Btn onClick={() => on.deleteStudy(true)}>Delete anyway</Btn> <Btn onClick={on.closeNote} autoFocus>Cancel</Btn>
      </Layer>
    );
  }
  if (note) {
    const line =
      note === "history" ? "Undo and redo cover this session. Past versions come after launch."
      : note === "settings" ? "Slug, hidden and order move here in the next step."
      : note.error;
    return (
      <Layer key="page-note" alert={typeof note === "object"} onEscape={on.closeNote}>
        {line} <Btn onClick={on.closeNote} autoFocus>Done</Btn>
      </Layer>
    );
  }

  const saveError = status.kind === "error" ? <Layer alert>Couldn&apos;t save: {status.message}</Layer> : null;

  if (publish && publish !== "publishing") {
    if (publish.ok) {
      // A publish that went through is news, and a failed build stays until the next publish: a save error made since
      // says what to fix, so it comes first.
      if (saveError) return saveError;
      const left = publish.draftLeft ? "Published, but the draft couldn't be deleted, so it still counts as unpublished changes. " : "Published. ";
      // Building: the bar says Publishing until the poll answers.
      if (build === "building") return publish.draftLeft ? <Layer>{left}Building…</Layer> : null;
      if (build === "live") {
        return (
          <Layer onEscape={on.dismiss}>
            {left}Live. <a className="editor-btn" href={liveUrl} target="_blank" rel="noreferrer">Open the live page</a>{" "}
            <Btn onClick={on.dismiss}>Done</Btn>
          </Layer>
        );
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
 * The kit's PageMenu, then Preview and Discard draft, which it doesn't have yet (asked of the site lane). They sit in
 * their own group, outside the menu's role. The menu closes on Tab; forward Tab goes on to them instead.
 */
function Menu({ title, drafted, slug, on }: Pick<LayerProps, "title" | "drafted" | "slug" | "on">) {
  const forward = useRef(false);
  // Both hang in the slot under the bar, where the kit's CSS puts every layer: the group goes 8px below the menu,
  // which swaps in place for its delete question, so its height is followed.
  const wrap = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(0);
  useLayoutEffect(() => {
    const el = wrap.current!;
    const measure = () => setBelow((el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0);
    const sizes = new ResizeObserver(measure);
    const watch = () => {
      measure(); // before paint, so the group never draws over the menu
      sizes.disconnect();
      if (el.firstElementChild) sizes.observe(el.firstElementChild);
    };
    const swaps = new MutationObserver(watch);
    swaps.observe(el, { childList: true });
    watch();
    return () => (sizes.disconnect(), swaps.disconnect());
  }, []);
  return (
    <div
      ref={wrap}
      onKeyDownCapture={(event) => (forward.current = event.key === "Tab" && !event.shiftKey)}
      // Nothing stays open behind the person: focus leaving both closes the menu. Checked once focus has settled, since
      // the menu swapping in place for its question drops focus for a moment.
      // The kit's menu hands focus back to its opener as it closes: put it back where the person moved it.
      onBlur={() =>
        setTimeout(() => {
          const moved = document.activeElement as HTMLElement | null;
          if (!wrap.current || wrap.current.contains(moved)) return;
          on.closeMenu();
          requestAnimationFrame(() => moved?.focus());
        })
      }
    >
      <PageMenu title={title} onAction={on.item} onDelete={() => on.deleteStudy()} onClose={() => (forward.current ? undefined : on.closeMenu())} />
      <div role="group" aria-label="Draft" className="editor-layer editor-surface" style={{ top: `calc(100% + ${below + 16}px)` }} onKeyDown={onEscape(on.closeMenu)}>
        <a className="editor-btn" href={`/api/edit/preview?slug=${slug}`} target="_blank" rel="noreferrer">Preview</a> (shows the last save){" "}
        {drafted ? <Btn onClick={on.confirmDiscard}>Discard draft</Btn> : null}
      </div>
    </div>
  );
}
