# Sketch: page-menu-icons

Bernardo, Dec 31, 2026, 11:13 ET: "I want to add icons for lock whole site and lets's change the label to "set password for hidden pages" I'm not sure what the icon should be so have rand sketch up some options and whether I set it from the photography page or the home page I want the label to be the same and for the password to update for both pages".

His pick, Dec 31, 2026, 11:51 ET, over a screenshot of opt-2 built: "let's just use the lock icon for the lock whole site then everything is approved". Then: "you are go for build". The parser refused it (no option named), so there is no kill-lines.md and his words stand here unchanged. Read as: the key stays on the password line and the padlock goes on "Lock whole site…", which is opt-1. The mark on every other line, the build's call shown on the sheet, is approved with it.

## Inputs

- User: Bernardo, in his own editor on home, about to send someone a link to a hidden page and needing to set or change the one password that opens it
- Arrives from: home's editor at /edit, signed in, with the Page menu open
- Options: 4
- Finish: polished
- Surface: the Page menu's lines for the hidden pages password and the whole site's lock
- Real components: the Page menu
- Look: docs/direction.md
- Kind: flat
- Sheet: index.html

## Life

- Arrive: the Page menu open on home, each line led by its mark, the password line first | next: set the password, lock the site, exit | feels: plain
- Empty: no password set yet; the line reads the same and opens the same dialog | next: set one | feels: plain
- First: the password is set and the dialog closes; the menu is unchanged | next: lock a study or hide photography | feels: done
- Crowded: many = 8, a study's menu, the longest; every line wears a mark so the words stand in one column | next: any line | feels: orderly
- Broken | does not happen: a mark has no state that can fail; a failed save is the dialog's own, unchanged
- Return: the menu opened again, on home or on Photography: the same line with the same mark | next: change the password from either | feels: one password
Hardest: Crowded, because two marked lines among unmarked ones would leave the words on two edges

## Jobs

- Key mark | job: say that this line is the password for hidden pages | also on: Photography's Page menu | never: stand for a page being locked
- Padlock on the site's line | job: say that this line locks the whole site | also on: the Page tool while the site is locked, the index row's lock line | never: stand for the password itself
- Marks on the other lines | job: keep the words in one column | also on: the index row's menu, where the two menus do the same thing | never: change with what a line says, but for the open mark on a line that undoes

## Options

- opt-1 | structure: a key on the password line, the padlock on the site's lock | assumes: the padlock can mean both a locked page and a locked site; the words tell them apart
- opt-2 | structure: a key on the password line, a site barrier on the site's lock | assumes: a barrier reads as closed for works; the padlock is kept for a page behind the password
- opt-3 | structure: a field of password dots on the password line, a door on the site's lock | assumes: dots read as a password at 16px; a door reads as a way in that can be shut
- opt-4 | structure: a star on the password line, a no entry sign on the site's lock | assumes: a star reads as a masked character; no entry is not too loud for a menu

Shared: every option changes the words to "Set password for hidden pages…" and puts a 16px mark on every line of the menu.

## Existing UI

- the Page menu | from: components/editor/PageMenu.tsx | states: open on home, dark and light, captured from the running build on Dec 31, 2026 (now-dark.png, now-light.png); each option is that capture with the marks put in

## Pick

- Pick: opt-1
- Shot: opt-1-dark.png | stop: Arrive
- Shot: opt-1-light.png | stop: Arrive
- Faked: Empty | same picture as Arrive; the line does not change
- Faked: First | words only; the dialog was not redrawn
- Faked: Crowded | words only on the sheet; the study's menu was built and captured after
- Faked: Return | words only; Photography's menu was built and captured after
- Source: index.html
- Settings: none
