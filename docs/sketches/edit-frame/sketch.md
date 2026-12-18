# Sketch: edit-frame

## Inputs

- Options: 2
- Finish: polished
- Surface: a page in edit mode, with the site's bar, footer and frame
- Real components: SiteNav, SiteFooter, Grain, Seams, HomePage, EditPage story, CaseStudy story
- Look: docs/direction.md
- Kind: flat
- Sheet: sheet.png

## Options

- opt-1 | structure: the site bar first and the footer last, both part of the page in the canvas, scrolling with it, then the editor's own bar over the page as today; home in edit mode gets the site layout's frame, seams and grain back (sheet-home.png) | assumes: scrolling to the top to reach the nav is fine, as it is for a visitor; device previews include the bar and footer; the bar's name and Work links stay in edit mode
- opt-2 | structure: the site bar held in a strip at the top of the window, over the page at every scroll position, the footer still last in the page; home as in opt-1 | assumes: reach matters more than matching the public page; two bars on a phone are acceptable; the bar's name and Work links stay in edit mode

## Existing UI

- SiteNav | from: components/SiteNav.tsx | states: default at 1440 and 390, in its edit-mode form
- SiteFooter | from: components/SiteFooter.tsx | states: default at 1440
- Grain | from: components/Grain.tsx | states: default
- Seams | from: components/Seams.tsx | states: default
- HomePage | from: components/home/HomePage.tsx | states: editing at 1440 and 390
- EditPage story | from: stories/EditPage.stories.tsx | states: nothing selected, folded status dot
- CaseStudy story | from: stories/CaseStudy.stories.tsx | states: default, as the public twin

## Pick

- Pick: opt-1
- Shot: pick-case-top.png
- Shot: pick-case-scrolled.png
- Shot: pick-case-end.png
- Shot: pick-case-phone.png
- Shot: pick-home.png
- Shot: pick-home-phone.png
- Source: sheet.png
- Settings: none
