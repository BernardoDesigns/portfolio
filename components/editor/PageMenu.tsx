"use client";

import { useId, useRef, useState, type JSX } from "react";
import { ArrowGlyph, ClockGlyph, CopyGlyph, ExitGlyph, EyeGlyph, EyeOffGlyph, KeyGlyph, LinkGlyph, ListGlyph, LockGlyph, LockOpenGlyph, OpenGlyph, SlidersGlyph, TakeDownGlyph, TrashGlyph, UndoGlyph } from "../icons";
import { arrowFocus, onEscape, onTabOut, pageButton, trapTab, useReturnFocus } from "./keys";

/**
 * The link a hidden page is sent by (Bernardo, Dec 27, 2026: "a copy url option when a page is hidden... case studies,
 * photography and any future hidden page"). A hidden page is one a visitor can't find by walking the site: off the
 * index, or behind the password. Its menu then has Copy link, which puts the page's public address on the clipboard.
 */
export const COPY_LINK = { label: "Copy link", done: "Link copied", said: "Link copied.", failed: (link: string) => `Couldn't copy the link. It is ${link}` } as const;

export type PageMenuItem = "preview" | "copy" | "duplicate" | "history" | "settings" | "all" | "exit";
// The three items that swap the menu for a question.
type Ask = "delete" | "discard" | "unpublish";

// The items with a prop of their own: the three questions, the password, and the whole site's lock. Unpublish, the
// password and the site's lock are each there only when their prop is. "home" is the signpost a page without the lock
// shows while the site is locked: it goes where All case studies goes. "photos" hides Photography and "show" puts a
// hidden study back on the index, each there only when its prop is.
type Own = Ask | "password" | "site" | "home" | "photos" | "show";

/**
 * The whole site's lock (Bernardo, Dec 24, 2026). Locking asks first, in these words, and works right away, with no
 * publish. Unlocking is one press and asks nothing.
 */
export const SITE_LOCK = {
  lock: "Lock whole site…",
  unlock: "Unlock site",
  question: 'Lock the whole site? Right away, every page shows "Under construction" to visitors. Pages you locked with the password still open with it. You still see everything while you\'re signed in.',
  keep: "Keep it open",
  yes: "Lock site",
  // On a page that cannot unlock (a case study): one line that says so and goes to home's editor, where the switch is.
  home: "Site locked. Unlock from home",
} as const;

/**
 * The photography page behind the password (Bernardo, Dec 27, 2026), in his word for it: hidden. "Lock" is kept for the
 * whole site's lock on home ("lock this site is reserved from the homepage"). Asks first and works right away, as the
 * site's does; showing it again is one press.
 */
export const PHOTOS_LOCK = {
  lock: "Hide this page…",
  unlock: "Show this page",
  question: "Hide the photography page? Right away, visitors need the password to see it or any photo on it. The same password opens your locked case studies.",
  keep: "Keep it showing",
  yes: "Hide page",
} as const;

/**
 * What the questions say, and their second button (Bernardo, Dec 24, 2026). The repo is public and git keeps whatever
 * was ever published, so neither Unpublish nor Delete can promise to wipe it, and each says what stays. `locked`: the
 * study is in the private store, so Unpublish leaves no text or images in the repo. `never`: nothing of the study was
 * ever in the repo, known for sure; only then does Delete say no copy is left. Left out, both say the cautious thing.
 */
export function askWords(ask: Ask, title: string, { locked = false, never = false }: { locked?: boolean; never?: boolean } = {}): [words: string, yes: string] {
  if (ask === "discard") return [`Discard the draft of "${title}"? Your unpublished changes will be lost.`, "Discard draft"];
  if (ask === "unpublish") {
    return [`Unpublish "${title}"? Its page goes offline and you keep it here.${locked ? "" : " Its text and images stay in the public GitHub repo."}`, "Unpublish"];
  }
  return [
    never
      ? `Delete "${title}"? It was never on GitHub, so no copy is left. This cannot be undone.`
      : `Delete "${title}"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.`,
    "Delete case study",
  ];
}

/**
 * The one password that opens every hidden page: the locked case studies and the photography page once hidden. The
 * same line, in the same words, on home's menu and on photography's (Bernardo, Dec 31, 2026: "whether I set it from the
 * photography page or the home page I want the label to be the same and for the password to update for both pages").
 */
export const HIDDEN_PASSWORD = { item: "Set password for hidden pages…" } as const;

/**
 * A hidden study's own way back onto the index, from its page (Bernardo, Dec 31, 2026: "in the page menu for a hidden I
 * want the option to promote to it visble from the page menu"). The index row's menu has the same line in the same
 * words under the same eye (RowMenu).
 */
export const INDEX_SHOW = { item: "Show in the index" } as const;

/**
 * Every line opens with its mark, the index row menu's where the two menus do the same thing. Bernardo asked for marks
 * on the password and the site's lock (Dec 31, 2026); one on every other line, so the words stand in one column, is the
 * build's call. A key is the password and a padlock the whole site's lock: his pick, the key from four pairs sketched
 * and the padlock in his own words (docs/sketches/page-menu-icons/).
 */
const ICONS: Record<PageMenuItem | Own, () => JSX.Element> = {
  preview: OpenGlyph,
  duplicate: CopyGlyph,
  history: ClockGlyph,
  settings: SlidersGlyph,
  password: KeyGlyph,
  site: LockGlyph,
  photos: EyeOffGlyph,
  show: EyeGlyph,
  copy: LinkGlyph,
  home: LockGlyph,
  all: ListGlyph,
  exit: ExitGlyph,
  discard: UndoGlyph,
  unpublish: TakeDownGlyph,
  delete: TrashGlyph,
};

// The items in three groups, a 1px divider between each.
const GROUPS: [PageMenuItem | Own, string][][] = [
  [["preview", "Preview"], ["duplicate", "Duplicate case study"], ["history", "History"], ["settings", "Settings (slug, hidden, order)"]],
  [["show", INDEX_SHOW.item], ["password", HIDDEN_PASSWORD.item], ["site", SITE_LOCK.lock], ["photos", PHOTOS_LOCK.lock], ["copy", COPY_LINK.label], ["home", SITE_LOCK.home]],
  [["all", "All case studies"], ["exit", "Exit edit mode"]],
  [["discard", "Discard draft…"], ["unpublish", "Unpublish…"], ["delete", "Delete case study…"]],
];

type Props = {
  title: string;
  onAction: (item: PageMenuItem) => void;
  // Not needed on a page that doesn't show Delete (`only`).
  onDelete?: () => void;
  // Fired from the discard question's second button only.
  onDiscard?: () => void;
  // False when there is no draft to discard: the item is disabled and does not open the question.
  // Default: whether `onDiscard` is passed, so Discard draft… reads disabled until it is.
  canDiscard?: boolean;
  // Takes the study off the site and back to a draft. The item shows only when this is passed (a study that is live and
  // shown). Fired from the unpublish question's second button only.
  onUnpublish?: () => void;
  // What the unpublish and delete questions may truthfully say (askWords). Left out, the cautious words.
  locked?: boolean;
  never?: boolean;
  // Opens the dialog that sets the password for hidden pages. The item shows only when this is passed (home and Photography).
  onPassword?: () => void;
  // Locks (true) or unlocks (false) the whole site. The item shows only when this is passed, under the password. Locking
  // is fired from its question's second button only; unlocking from the item itself.
  onSiteLock?: (locked: boolean) => void;
  // Whether the whole site is locked now: the item then reads Unlock site. Without `onSiteLock`, the menu shows the
  // signpost instead, which fires `onAction("all")`.
  siteLocked?: boolean;
  // Locks (true) or unlocks (false) this page behind the password. The item shows only when this is passed (Photography).
  onPhotosLock?: (locked: boolean) => void;
  photosLocked?: boolean;
  // Puts a hidden study back on the index. The item shows only when this is passed (a study that is hidden).
  onShow?: () => void;
  // Whether the menu has Copy link, which fires `onAction("copy")`: a page on the site that is hidden (off the index or
  // behind the password). Any page that can be hidden passes it.
  copyLink?: boolean;
  // Items that are disabled: aria-disabled, still reached by the arrow keys, and pressing one fires nothing.
  disabledItems?: PageMenuItem[];
  // The items this page has, in the menu's own order: home and Photography have Exit and Discard alone. Left out, all of them.
  // A group with nothing left draws no divider.
  only?: (PageMenuItem | Own)[];
  onClose: () => void;
  // The key that leaves edit mode, said after Exit edit mode. Empty says none.
  exitHint?: string;
  // Opens on the delete question, or on the discard or unpublish question when it names one.
  startConfirming?: boolean | "discard" | "unpublish";
};

// The page menu, anchored under the bar. Delete, Unpublish and Discard draft swap it in place for a question in words.
// "back" is the menu again after a question, with focus on the item that asked it.
export function PageMenu({ title, onAction, onDelete, onDiscard, canDiscard = onDiscard !== undefined, onUnpublish, locked, never, onPassword, onSiteLock, siteLocked = false, onPhotosLock, photosLocked = false, onShow, copyLink = false, disabledItems = [], only, onClose, exitHint = "Esc", startConfirming = false }: Props) {
  const [ask, setAsk] = useState<Ask | "site" | "photos" | null>(startConfirming === true ? "delete" : startConfirming || null);
  const [back, setBack] = useState<Ask | "site" | "photos" | null>(null);
  const question = useId();
  const box = useRef<HTMLDivElement>(null);
  // Page opened it, though a pointer press may have left focus on the body (Safari): name Page, not what was focused.
  useReturnFocus({ opener: () => pageButton(box.current) });

  if (ask) {
    const [words, yes] = ask === "site" ? [SITE_LOCK.question, SITE_LOCK.yes] : ask === "photos" ? [PHOTOS_LOCK.question, PHOTOS_LOCK.yes] : askWords(ask, title, { locked, never });
    const fire = ask === "site" ? () => onSiteLock?.(true) : ask === "photos" ? () => onPhotosLock?.(true) : ask === "delete" ? onDelete : ask === "unpublish" ? onUnpublish : onDiscard;
    const keep = () => (setBack(ask), setAsk(null));
    return (
      <div
        ref={box}
        key="confirm"
        role="alertdialog"
        aria-labelledby={question}
        className="editor-surface editor-layer editor-menu"
        onKeyDown={(event) => {
          onEscape(keep)(event);
          // A dialog waiting for an answer keeps focus between its two buttons.
          trapTab(event);
        }}
      >
        <p id={question}>{words}</p>
        <div className="editor-group">
          <button type="button" className="editor-btn" autoFocus onClick={keep}>
            {ask === "site" ? SITE_LOCK.keep : ask === "photos" ? PHOTOS_LOCK.keep : "Keep it"}
          </button>
          <button type="button" className="editor-btn" onClick={() => fire?.()}>
            {yes}
          </button>
        </div>
      </div>
    );
  }

  const groups = GROUPS.map((group) => group.filter(([id]) => (id !== "unpublish" || onUnpublish) && (id !== "password" || onPassword) && (id !== "site" || onSiteLock) && (id !== "photos" || onPhotosLock) && (id !== "show" || onShow) && (id !== "copy" || copyLink) && (id !== "home" || (siteLocked && !onSiteLock)) && (!only || only.includes(id)))).filter((group) => group.length);
  const first = groups[0]?.[0][0];

  // Focus enters on the first item (or the one that asked, coming back) and the arrows move it. Tab leaves and closes the
  // menu, so nothing is left open behind the person, and focus moves on from Page. The items are not Tab stops themselves.
  // Enter fires an item as it goes down and Space as it comes up, each once, and the key is spent here: an item that closes
  // the menu sends focus back to Page, which must not get the rest of the press.
  return (
    <div
      ref={box}
      key="menu"
      role="menu"
      aria-label="Page menu"
      className="editor-surface editor-layer editor-menu"
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        arrowFocus(event, '[role="menuitem"]');
        onTabOut(onClose)(event);
        // Space goes down natively, so the item shows its held look; its keyup is the one that fires.
        if (event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) (event.target as HTMLElement).click();
      }}
      onKeyUp={(event) => {
        if (event.key !== " ") return;
        event.preventDefault();
        (event.target as HTMLElement).click();
      }}
    >
      {groups.map((group, at) => [
        at > 0 && <hr key={`rule-${at}`} />,
        ...group.map(([id, label]) => {
          // The site's lock asks before it locks, and unlocks at a press.
          const asks = id === "delete" || id === "discard" || id === "unpublish" || (id === "site" && !siteLocked) || (id === "photos" && !photosLocked);
          const Icon = ICONS[id];
          const off = id === "discard" ? !canDiscard : !asks && id !== "password" && id !== "site" && id !== "photos" && id !== "show" && id !== "home" && disabledItems.includes(id);
          return (
            <button
              key={id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={id === "home" ? "editor-btn editor-site-home" : "editor-btn"}
              aria-disabled={off || undefined}
              autoFocus={back ? back === id : id === first}
              onClick={off ? undefined : () => (asks ? setAsk(id) : id === "password" ? onPassword?.() : id === "site" ? onSiteLock?.(false) : id === "photos" ? onPhotosLock?.(false) : id === "show" ? onShow?.() : onAction(id === "home" ? "all" : id))}
            >
              {/* A line that undoes draws the open mark: the open eye shows a hidden page, the open padlock unlocks the site. */}
              {id === "photos" && photosLocked ? <EyeGlyph /> : id === "site" && siteLocked ? <LockOpenGlyph /> : <Icon />}
              {id === "exit" && exitHint ? `${label} · ${exitHint}` : id === "site" && siteLocked ? SITE_LOCK.unlock : id === "photos" && photosLocked ? PHOTOS_LOCK.unlock : label}
              {id === "home" && <ArrowGlyph />}
            </button>
          );
        }),
      ])}
    </div>
  );
}
