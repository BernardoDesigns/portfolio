# SPEC: the Page menu's marks and the password for hidden pages

Bernardo, Dec 31, 2026, 11:13 ET: "I want to add icons for lock whole site and lets's change the label to "set password for hidden pages" I'm not sure what the icon should be so have rand sketch up some options and whether I set it from the photography page or the home page I want the label to be the same and for the password to update for both pages". His pick, 11:51 ET: "let's just use the lock icon for the lock whole site then everything is approved". Sketch record: `docs/sketches/page-menu-icons/`.

## What it does

1. The password line reads "Set password for hidden pages…" (`HIDDEN_PASSWORD.item`, `components/editor/PageMenu.tsx`). Its dialog's heading is "Set password for hidden pages" (`HIDDEN_PASSWORD_HEADING`, `components/editor/LockPasswordDialog.tsx`), and its words say that one password opens every hidden page: the case studies he locks and the photography page.
2. The same line is the first line of Photography's Page menu (`lib/edit/home-editing.tsx`; `app/edit/photography/page.tsx` passes whether a password is set). It opens the same dialog and saves the same one password (`lib/edit/lock.ts`, the private store's `settings`). There is no second password.
3. Every line of the Page menu opens with a 16px mark, drawn in the line's own color, hidden from a screen reader (`ICONS` in `PageMenu.tsx`; the size is `.editor-menu [role="menuitem"] svg` in `app/globals.css`). The password line wears the key (`KeyGlyph`), "Lock whole site…" the padlock (`LockGlyph`).
4. A line that undoes draws the open mark: "Unlock site" the open padlock (`LockOpenGlyph`), "Show this page" the open eye. Every other line keeps its mark whatever it says.
5. Where the Page menu and the index row's menu do the same thing they wear the same mark.

## Gaps answered (gap test, Dec 31, 2026)

1. The marks the lines above don't name, from `ICONS`: Preview the up-right arrow, Duplicate the copy, History the clock, Settings the sliders, Copy link the link, All case studies the list, Exit the door, Discard the undo arrow, Take down and Delete as the index row's menu draws them.
2. Photography's "Hide this page…" wears the struck eye, though hiding it puts it behind the password. His word of Dec 27 keeps "lock" for the whole site on home and calls this line "Hide", so the mark follows the word he reads.
3. The signpost "Site locked. Unlock from home" wears the closed padlock: it tells the state and leads to home, it undoes nothing itself. Its arrow stays at the line's end.
4. The dialog has one heading whichever way it opens, from the password line or from a study's first lock. Its words are in `LockPasswordDialog.tsx`, two paragraphs chosen by whether a password is already set.
5. Other words that name the password: the refusal when Photography is hidden with no password set reads "Set the password first: Page menu, Set password for hidden pages." (`lib/edit/lock.ts`). The publish refusal keeps its older words (below).
6. "Hide this page…" with no password set is refused with those words. It does not open the dialog, as before this build.

## Acceptance

- On home, Photography and a case study, every `role="menuitem"` of the Page menu starts with an `svg` that has `aria-hidden="true"`, then its words.
- Home's and Photography's menus both hold a line with exactly the words "Set password for hidden pages…".
- A password set from Photography's dialog replaces one set from home's: afterwards a visitor opens a locked page with the new one and is refused with the old one.
- With the site locked, the site's line reads "Unlock site" and draws the open padlock; unlocked, "Lock whole site…" and the closed one.
- A disabled line ("Discard draft…" with nothing to discard) fades its mark with its words.
- Nothing in `content/` or `public/media/` changes.

## Show in the index, from a hidden study's Page menu

Bernardo, Dec 31, 2026, 13:24 ET, over a screenshot of a hidden study's Page menu: "in the page menu for a hidden I want the option to promote to it visble from the page menu".

1. While the study being edited is hidden from the index, its Page menu has the line "Show in the index" (`INDEX_SHOW.item`), under the open eye, first in the group between Settings and All case studies (above Copy link). The index row's menu has the same line in the same words under the same mark.
2. One press closes the menu and clears the study's hidden flag, the same root change Settings' "Hidden from the work page" checkbox makes (`showInIndex`, `lib/puck/chrome.tsx`): it autosaves as a draft, Command Z takes it back, and it reaches the site with the next Publish. It asks nothing.
3. A study that is shown has no such line. There is no "Hide from the index" line in the Page menu: hiding stays in Settings and in the index row's menu.
4. A study that was unpublished (hidden and off the site) loses that mark with the same press, as the checkbox does, so Publish puts its page and its row back.
5. Home's and Photography's menus never have the line.

Gaps answered (gap test, Dec 31, 2026):

1. A "Hide from the index" for this study still waiting in home's draft wins at Publish, because home's waiting changes go out with the study's and are written last. The press does not clear home's entry. Known limit, the same as Settings' checkbox.
2. "Hidden" here is the study's own flag. A row dimmed only by a press waiting in home's draft has no line in its Page menu until home is published.
3. A study behind the password has the line too, as its index row does. Showing it lists its row; the page still asks for the password.
4. A draft that was never published has the line: every new study and copy starts hidden. Publish then puts it on the site with its row.
5. The press has no busy guard of its own: the menu can't open during a publish, and Publish closes it.
6. Copy link follows the draft, so it leaves the menu with the press unless the study is behind the password.
7. With the whole site locked the line still shows, above "Site locked. Unlock from home". The note after Unpublish keeps its words.

Acceptance: in a hidden study's editor the Page menu lists "Show in the index"; after a press the menu is closed, the line is gone from the menu and Settings' checkbox is clear; hidden again in Settings, the line is back.

## Not in this build

- The error a locked publish gives before a password is set (`lib/edit/lock-publish.ts`) keeps its older words.
- The index row's menu keeps its marks and its size (20px).
- No mark changes color: pink stays the editor's own signal for links and the hold ring.
