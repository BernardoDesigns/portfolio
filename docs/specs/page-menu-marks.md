# SPEC: the Page menu's marks and the password for hidden pages

Bernardo, Dec 31, 2026, 11:13 ET: "I want to add icons for lock whole site and lets's change the label to "set password for hidden pages" I'm not sure what the icon should be so have rand sketch up some options and whether I set it from the photography page or the home page I want the label to be the same and for the password to update for both pages". His pick, 11:51 ET: "let's just use the lock icon for the lock whole site then everything is approved". Sketch record: `docs/sketches/page-menu-icons/`.

## What it does

1. The password line reads "Set password for hidden pages…" (`HIDDEN_PASSWORD.item`, `components/editor/PageMenu.tsx`). Its dialog's heading is "Set password for hidden pages" (`HIDDEN_PASSWORD_HEADING`, `components/editor/LockPasswordDialog.tsx`), and its words say that one password opens every hidden page: the case studies he locks and the photography page.
2. The same line is the first line of Photography's Page menu (`lib/edit/home-editing.tsx`; `app/edit/photography/page.tsx` passes whether a password is set). It opens the same dialog and saves the same one password (`lib/edit/lock.ts`, the private store's `settings`). There is no second password.
3. Every line of the Page menu opens with a 16px mark, drawn in the line's own color, hidden from a screen reader (`ICONS` in `PageMenu.tsx`; the size is `.editor-menu [role="menuitem"] svg` in `app/globals.css`). The password line wears the key (`KeyGlyph`), "Lock whole site…" the padlock (`LockGlyph`).
4. A line that undoes draws the open mark: "Unlock site" the open padlock (`LockOpenGlyph`), "Show this page" the open eye. Every other line keeps its mark whatever it says.
5. Where the Page menu and the index row's menu do the same thing they wear the same mark.

## Acceptance

- On home, Photography and a case study, every `role="menuitem"` of the Page menu starts with an `svg` that has `aria-hidden="true"`, then its words.
- Home's and Photography's menus both hold a line with exactly the words "Set password for hidden pages…".
- A password set from Photography's dialog replaces one set from home's: afterwards a visitor opens a locked page with the new one and is refused with the old one.
- With the site locked, the site's line reads "Unlock site" and draws the open padlock; unlocked, "Lock whole site…" and the closed one.
- A disabled line ("Discard draft…" with nothing to discard) fades its mark with its words.
- Nothing in `content/` or `public/media/` changes.

## Not in this build

- The error a locked publish gives before a password is set (`lib/edit/lock-publish.ts`) keeps its older words.
- The index row's menu keeps its marks and its size (20px).
- No mark changes color: pink stays the editor's own signal for links and the hold ring.
