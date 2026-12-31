# Portfolio

Bernardo Garcia's portfolio: a two-tone site set in poster capitals, with a content editor built into the pages themselves. Press a shortcut on any page, sign in, and the page you were reading becomes the page you are editing.

This README covers two things: the visual and UX decisions behind the site, and how the on-page CMS was built and works. The short version of each is here. The long version lives in [`docs/direction.md`](docs/direction.md) (the design direction, kept as the source of truth) and [`docs/specs/`](docs/specs) (one spec per feature, written before it was built).

## Contents

- [Design direction: Board-formed](#design-direction-board-formed)
- [Pages](#pages)
- [The on-page CMS](#the-on-page-cms)
- [Stack](#stack)
- [Running it locally](#running-it-locally)
- [Checks](#checks)
- [Repo map](#repo-map)
- [How it was built](#how-it-was-built)

## Design direction: Board-formed

The direction is called Board-formed, after concrete that keeps the grain of the wooden boards it was poured against. The mood line in the direction file:

> A concrete elevation poured at poster scale, where block capitals carry the load, mono lettering sits on them like the stamp a formwork board left behind, and a sketchbook grain shows through the grey.

Every decision below follows from treating the page as a poured wall: one material, visible seams, and nothing floating in front of it.

### Two colors, and one signal

| Token | Hex | Job |
| --- | --- | --- |
| Poured grey | `#D8D7D1` | The page ground |
| Ink | `#111110` | All type, rules and icons |
| Marking pink | `#FF2E88` | Editor only: the Publish button and the Live dot |

- **The public site is two-tone.** There is no link blue, no error red and no GitHub green. An error is said in words next to an Ink icon, never by color alone.
- **Dark mode is a trade.** The dark theme swaps Poured grey and Ink in every place the palette names them, and changes nothing else.
- **Emphasis is a trade too.** Something comes forward by swapping the two colors (an Ink fill with grey type), never by a shadow, a glow or a blur.
- **Marking pink never appears on a public page.** It exists so that the one action with consequences, Publish, cannot be mistaken for anything else. It is the same pink in both themes.

### Three typefaces, one job each

| Typeface | Job | Limits |
| --- | --- | --- |
| Anton | The name on home, headings, index rows, metric values, the case study headline | Capitals only, 36px or larger, never a sentence |
| Archivo | Sentences: the home line and case study reading text | Weight 400, 600 for emphasis, a real italic file for titles and terms |
| JetBrains Mono | Labels, dates, captions, navigation, and every word of the editor | 12px to 16px |

All three are self-hosted from `app/fonts/` under the Open Font License.

The case study headline is fitted to its longest word. Anton's letter widths are stored as a small table in `components/headline-fit.ts`, so the page can work out on the server how large the headline can be without breaking a word, and the text never jumps after load.

### Motifs

- **The seam.** Thirteen 1px vertical lines divide the content into 12 columns, and the same lines continue at that pitch out to both window edges. Every line of type and every image starts on a seam. Think of them as the joints between formwork boards: they are the grid, drawn.
- **The slab.** A 6px Ink rule sits above every index row, page heading, section title and the footer.
- **The content frame.** Content is at most 1280px wide, with `clamp(20px, 6vw, 96px)` between it and each window edge.
- **The window.** On home, Bernardo's GitHub contributions are drawn as a building facade: one column per week, one square window per day, lit in four strengths of Ink. The data is real. A daily read of GitHub's contribution calendar fills it, with a committed snapshot as the fallback.
- **The grain.** One noise tile sits on a fixed layer over the ground, at 14 percent in light and 10 percent in dark.
- **The header anchor.** Straight lines laid across each case study's header, heavier and lighter down the stack. A slab and a ground line cross the window, and five lines float between them, each with a length and a place of its own. Each study has its own wave and its own lines, seeded from its slug. It took the place of the cover image.

### Motion

The rule that shapes all of it: **nothing moves on its own.** Everything that moves is moved by a scroll, a pointer, a key or a navigation.

- One curve does most of the work: `cubic-bezier(0.7, 0, 0.2, 1)` over 320ms, called the pour.
- An index row's slab fill rises from the bottom of the row on hover and on keyboard focus.
- Opening a case study from the index drains the list, then the headline slides in and the rest of the header fades in after it. This uses React's `ViewTransition`, and only a navigation tagged `case-open` animates.
- A loop video plays only while at least half of it is in view, and only after the visitor's first input.
- The motion stack is CSS transitions, CSS animations and the View Transition API. There is no smooth-scroll library and no animation library.
- Under `prefers-reduced-motion` nothing travels. Fills trade instantly, the case study opens with its header in place, and the home story shows whole.

### Theme

Light is the default look. With no saved choice the theme follows the operating system. The switch is a small pill with one moon that slides to the other end, and once pressed, the saved choice wins on every visit. The theme is set before first paint, so the moon never moves on load.

### What the site never does

From the direction file's Never list:

- A hue anywhere on the public site.
- An index row, heading or footer without a slab rule above it.
- An activity window that is not a real day from GitHub. No placeholder pattern and no sample data.
- Motion that starts on its own.
- An image whose edges do not sit on a seam.

## Pages

### Home

Top to bottom:

1. **The name**, in Anton on two lines, with one sentence under it.
2. **The story.** The name and sentence stay pinned while the page scrolls a little over two screens, and four lines rise in one after another: Understand it, Sketch it, Build it, Ship it.
3. **The GitHub facade**, then **Selected work** (the case study index) and the footer with social links, each wiping in from the left as it comes into view.

With a mouse, a scroll dot takes the place of the cursor. It carries a ring that fills with the story's progress, shrinks once the story ends, and stretches into "Click to open" over an index row. Rest there a fifth of a second and a window unrolls from behind it with the study's client, role, title and summary. With the keyboard, or with reduced motion, the window sits at the right of the row and nothing travels. On touch screens it stays parked and fades on the first scroll. It is decoration: the page reads the same without it.

A finger cannot hover, so on touch the first tap on an index row opens the same preview docked to the bottom edge, and "Tap to open" goes to the study (`components/home/IndexDock.tsx`). The page behind holds still while it is open, and a swipe down or a tap on its handle closes it. It goes by what touched the row, not by the width of the screen.

The two rows at the end of a case study open the same previews (`components/case/RowPreviews.tsx`). There the dot shows on the rows only.

### Work index

`/work` lists the case studies as rows: a title under a slab rule. Order comes from one list in `content/site.json`, and hidden studies are left out. A hidden study still opens at its own address, `/work/<slug>`, so it can be linked or sent, and it asks search engines not to list it. Unpublish takes the page down as well.

### Case study

`/work/[slug]` opens with a fixed header called Poster bleeds:

- its labels, if it has any: up to 3 kind-of-work words on their own line, picked on the canvas
- a mono eyebrow: client and role
- the headline, set straight on the ground
- the summary
- the header anchor, straight lines of their own lengths between a slab and a ground line
- up to three metrics standing on one shared slab rule

Below the header the page is a stack of blocks. Reading text and section headings sit on columns 2 to 9, or 2 to 11 on a tablet held upright, where the page is centered. The header's eyebrow, headline and summary are centered at every width. Any block can be given a start column and a width, so two blocks can sit side by side from 768px up. On phones everything stacks.

The nine blocks (`lib/content/schema.ts` holds their shapes, `components/blocks/` draws them):

| Block | What it is | What it can do |
| --- | --- | --- |
| Section heading | A title under a slab rule, with an optional eyebrow | Sits on its own columns. Its height can be set |
| Text | Rich text: paragraphs, two sizes of heading, lists and quotes | Bold, italic, underline and links. Its width and height can be set |
| Image | One image: a photo, a screenshot, or an animated GIF or WebP | Optional caption and link. Crop, turn and light in the editor. Opens larger with zoom, unless it is a link |
| Video | A Vimeo video | Plays as a player or as a silent loop. Optional caption |
| Before / after | Two images under a draggable divider | A label on each side, and where the divider starts |
| Slide show | 2 to 12 images shown one at a time | Each slide has its own caption. Opens larger with zoom |
| Embed | A live frame: a Figma prototype, file, board, deck or Make file, a published Figma site, a trusted widget, or any https page | Optional caption and a name for screen readers. A Make link can show a still until its button is pressed |
| Divider | A rule | The room above and below it can be set |
| Spacer | Room | Its height can be set |

What the blocks share:

- **Columns.** Every block has a start column and a width on the 12 columns. A block that carries pictures (Image, Video, Before / after, Slide show, Embed) can also run edge to edge, past the content frame to both window edges.
- **Shape.** Image, Video, Before / after and Slide show can be given a frame shape. The picture fills the frame, cropped from its center and never stretched.
- **Captions.** Image, Video, Embed and every slide take a caption, centered under the block. It is plain words, or words with bold, italic, underline and links. A link in a caption opens in another tab. An empty caption is not on the page.
- **The enlarged view.** On the public page an Image or a Slide show opens over the page and zooms in steps up to the file's own pixels. Edit mode has none: a click there selects the block.

## The on-page CMS

### The idea

Most CMSs are a back office: a separate place with its own look, where you fill in forms and hope the page comes out right. This one has no back office. The editor is the site with the lights on. The canvas is drawn with the same components and the same stylesheet as the public page, so what you edit is what ships.

Two words in "on-page headless CMS" deserve a line each:

- **On-page:** editing happens in place, on a page that looks like the real one. There are no side panels.
- **Headless:** the content is plain JSON in this repo, in a shape the site owns. The editor library never touches storage, and the public pages never load the editor.

### How editing feels

**Getting in.** `Cmd+Shift+E` (`Ctrl+Shift+E` off a Mac) on any public page opens edit mode for that page. Signed out, a password dialog opens over the page first. There are no accounts: the site has one editor. On the way in the draft sheet comes down and says the rules (changes save as you type, nothing is public until Publish), and Exit edit mode frosts it back over the editor before the public page loads (`components/sheet/draft-sheet.ts`, wired in `lib/edit/sheet-in.tsx` and `lib/shortcut/edit-shortcut.tsx`).

**Editing a case study** (`/edit/work/[slug]`):

- The mouse wears a small Ink dot with a pencil in it, and whatever a click would grab wears a dashed outline.
- Click text and type. The headline, eyebrow and metrics are typed in place. Rich text gets a small menu of marks (headings, bold, italic, underline, link, list, quote).
- Click a block and its tools unfold just under it (or above, if there is no room). There is no Done button: a click on empty page folds them away and keeps every edit.
- A selected block wears a frame with corner points and a handle. Drag a corner to change its width on the 12 columns. Drag the handle to move it, including beside another block. A drop strip shows where it will land.
- A "+" line between blocks opens a picker to add one.
- Images are replaced by choosing a file. Videos are added by pasting a Vimeo link, and an Embed by pasting its link.
- A caption is typed in place under its block, once the block has its file or link. It gets its own small menu: bold, italic, underline and link.
- Shift click picks several blocks. Their menu moves them up or down together, or duplicates them.

**Editing home** (`/edit`): the same home page, at rest. The sentence is typed in place. Each index row sits between a grip and an eye: drag the grip to reorder, press the eye to hide or show a study. The last row is a dashed "+ New case study".

**The status chip.** One pill parked at the bottom right is the only fixed piece of editor UI. Its dot tells each state by shape, not color: a ring while saving, solid when saved, dashed while publishing, and Marking pink when live. A press opens the page tools: device previews, undo, redo, the page menu (preview, duplicate, settings, delete) and Publish.

**The editor's look.** The editor's surfaces are Ink pills with 2px corners and mono type, to set them apart from the square, two-tone site. They carry the one drop shadow in the whole project, because they are the only things that float over the wall.

### How it works

```mermaid
flowchart LR
  A[Type on the page] -->|autosave, 2s after the last change| B[(Draft<br/>private Vercel Blob)]
  U[Upload an image] -->|re-encoded by sharp| M[(Media<br/>private Vercel Blob)]
  B -->|Publish: checks, then one commit| G[(content/*.json + public/media<br/>this repo, main)]
  M --> G
  G -->|push to main| V[Vercel production build]
  V -->|commit status| C[Status chip says Live]
```

#### Content is JSON in this repo

- Each case study is one file, `content/case-studies/<slug>.json`. Site-wide settings (the index order, the home sentence) are in `content/site.json`.
- `lib/content/schema.ts` is the single definition of that shape, written with Zod. It has two bars: **draft** (forgiving, so half-written work always saves) and **publish** (a title, no empty links, every media slot filled).
- Rich text is stored as Tiptap JSON, never HTML. Media is referenced by URL and never embedded.
- Every URL field passes one rule: http, https, mailto or a path on this site. A link can never carry a script.
- Files carry a `schemaVersion`. `lib/content/migrations.ts` upgrades older files on read.

Public pages read these files at build time and are prerendered. They make no CMS calls at runtime.

#### The editor is Puck, kept at arm's length

The editing surface is [Puck](https://puckeditor.com), with [Tiptap](https://tiptap.dev) for rich text. Puck provides the canvas, selection, history and drag plumbing. Everything a person sees is this repo's own.

- **One doorway.** `lib/puck/adapter.ts` is the only file that imports Puck, and a test fails if another one does. The content JSON is mapped to Puck's data shape at that edge, so the stored format stays ours.
- **One config, two uses.** `lib/puck/config.tsx` describes the blocks once. The public page renders through Puck's server renderer. The editor uses the same config with fields typed on the canvas.
- **No Puck UI.** Puck's side panels, block toolbar and inline text menu are all switched off. The dot, the pointer menu, the frames, the picker and the status chip come from `components/editor/`, a kit developed in Storybook, and are wired to Puck in `lib/puck/`.
- **An iframe canvas.** The canvas runs in an iframe so viewport previews are true widths. The site's fonts and styles are passed into it.

#### Drafts and autosave

- A change saves two seconds after the last edit, or at once with `Cmd/Ctrl+S`. One save runs at a time.
- Drafts live in a private Vercel Blob store. They never touch git, so there is no commit noise while writing.
- A preview deployment keeps its own drafts, so trying a change on a preview never touches a draft on the live site.
- **Conflict guard.** Every save carries the etag of the draft it started from. If another tab saved in between, the save is refused and the editor asks: reload, or keep mine. Nothing is overwritten silently.
- **Preview.** The page menu's Preview turns on Next.js Draft Mode and opens the public URL showing the draft. The page checks both Draft Mode and a live editor session, so a copied preview cookie alone shows nothing.

#### Media

- An animated GIF or WebP is kept moving: it is stored as one animated WebP, with every frame, its timing and its loop.
- An uploaded image is identified by its bytes (JPEG, PNG, WebP or AVIF), turned upright, capped at 3840px on its long edge (pages draw nothing wider than a 2560px copy; the rest is for the enlarged view), stripped of metadata such as GPS, and re-encoded as WebP. A flat PNG, such as a UI screenshot, stays PNG. Uploads are capped at 8 MB.
- The file's name is a hash of its content, so the same image uploaded twice is stored once.
- **One address for life.** An image is `/media/<slug>/<name>` from the moment it is uploaded. While it is a draft, that path is answered by a signed-in-only route reading the private store. Once published, the file is in `public/media/` and the CDN serves it. The content never has to be rewritten.
- Video is Vimeo. Pasting a link looks the video up through Vimeo's public oEmbed and stores its id, poster and aspect ratio. Public pages read those stored values and never call Vimeo to render.

#### Publish

Publish is a git commit, made for you.

1. The stored draft is checked at the publish bar, and every Vimeo video must still resolve. Problems come back as plain lines, each naming its block.
2. A GitHub App, installed on this repo alone, creates **one commit** on `main` holding the case study's JSON and any new media. Its tokens are minted fresh for each publish and narrowed to the one permission needed.
3. **Conflict guard.** The draft remembers the git sha of the published file it began from. If that file has changed since, publish stops and says so, with the choice to overwrite.
4. The push triggers Vercel's production build. The editor asks GitHub for that commit's Vercel status every five seconds, and the chip moves from Publishing to Live when the build is done.
   While it builds, the button says Stop first (the pointer is still on it), then Publishing once the pointer leaves or, on a touch screen, after 3 seconds or a tap outside. Stop cancels that Vercel build (`lib/stores/vercel.ts`, needs `BUILD_STOP_TOKEN`), so the publish never reaches visitors: the site keeps the version before, the commit stays in the repo, and the next publish's build has it. Without the token there is no Stop.
5. The draft is deleted.

A few actions skip the draft and commit straight away, because they are about the index and not a page: reordering studies, hiding or showing one, and changing the home sentence. Delete removes a study's JSON and its media in one commit, and asks in words first.

Since content is git, every publish is a commit you can read, diff and revert.

#### The gate

- `/edit` and `/api/edit/*` sit behind a password gate of the site's own. There is no OAuth and no user table.
- The password is stored only as a scrypt hash in an environment variable. A correct password sets a signed, http-only session cookie that lasts 12 hours.
- `proxy.ts` (Next.js 16's name for middleware) is the first check. Every Server Action and every edit route checks the session again on its own, because an action is a POST anyone can send.
- Wrong tries are slowed by a growing delay.
- The whole site can be locked from home's Page menu ("Lock whole site…"). It needs no publish: a mark goes into the private store, and `proxy.ts` then answers every public address, private study links too, with the Under construction page and a 503, until "Unlock site". A signed-in editor still sees the site, and `/edit/sign-in` stays open. Each server believes the store's last answer for 15 seconds, so a lock or an unlock reaches every visitor within that time. Previews and production share the store, so locking on a preview locks production.
- A missing or short signing secret keeps the gate shut. It fails closed.

#### Public pages ship no editor code

The promise: a visitor downloads none of the editor.

- The shortcut listener that every page mounts imports nothing but React.
- After every build, `lib/checks/check-public-bundles.ts` reads the build's manifests and source maps for the public routes, and fails the build if Puck, Tiptap or any of the repo's editor code appears in them.

#### Storage adapters

Storage sits behind three small interfaces in `lib/stores/`: drafts, media and published content.

| Mode | Drafts and media | Published content | Used |
| --- | --- | --- | --- |
| `fs` | Local folders under `.data/` | `content/` and `public/media/` in the working tree | Local development, tests, CI |
| `remote` | Private Vercel Blob | This repo, through the GitHub API | Vercel previews and production |

A preview keeps its drafts and draft images in a folder of its own in that Blob store (`preview/`), so saving or discarding on a preview never touches a draft on the live site. All previews share that one folder. Publishing is not a draft: a publish from a preview goes to the same content branch, and locked studies and the site lock are shared.

Both modes answer to one set of contract tests, and local work needs no network and no credentials.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Styling | Tailwind CSS 4, with tokens in `app/globals.css` |
| Editor | Puck 0.24.2 (pinned), Tiptap 3 |
| Validation | Zod 4 |
| Images | sharp |
| Drafts and uploads | Vercel Blob (private) |
| Published content | JSON in this repo, committed by a GitHub App |
| Video | Vimeo |
| Hosting | Vercel |
| Component workshop | Storybook 11 |
| Tests | Vitest, Playwright |

## Running it locally

Node 24 (see `.nvmrc`).

```bash
npm ci
npm run dev
```

The public site runs with no environment variables. It reads `content/` from disk and draws the GitHub facade from a committed snapshot.

To use the editor locally, add two lines to `.env.local`:

```bash
EDIT_SESSION_SECRET=   # at least 32 characters: openssl rand -base64 32
EDIT_TEST_PASSWORD=    # any password, for local use only
```

Then press `Cmd+Shift+E` on any page. Locally, drafts and uploads go to `.data/` (gitignored), and Publish writes `content/` and `public/media/` in your working tree for you to commit by hand.

`EDIT_TEST_PASSWORD` is ignored on Vercel previews and production. A deployed site takes only `EDIT_PASSWORD_HASH`, made with `npm run hash-password`. Every variable the app reads is documented in [`.env.example`](.env.example).

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run storybook` | The component workshop on port 6006 |
| `npm test` | Unit tests |
| `npm run typecheck` | Types |
| `npm run lint` | ESLint |
| `npm run build` | Production build, then the public bundle check |
| `npm run e2e:gate` | Editor end-to-end tests |

## Checks

Two workflows run on every pull request and on `main`:

- **checks ok:** typecheck, lint, unit tests, build (with the public bundle check), the Storybook build, and a replay of a recorded walk through the public site.
- **gate e2e:** Playwright drives the real editor: sign-in, typing, uploads, drag and resize, settings, creating and publishing a study.

Three more run on every pull request and read its paperwork, not its code:

- **pr body:** the description must carry a `Lane:` line, what is owed and to whom, what was run, and a `Findings:` and a `Reversals:` line. A hand check owed to Bernardo must also be on [`docs/eyeball-list.md`](docs/eyeball-list.md), the one list of things only real eyes, phones and accounts can check. A named finding or reversal must be written into a file of the pull request's own in [`docs/atelier-findings/`](docs/atelier-findings/), so two open ones never clash. All in the same pull request.
- **shared files:** one open pull request per file. If an earlier open pull request changes a file this one changes, this one waits. Run it before starting a build with `node lib/checks/check-shared-files.ts <files>`.
- **pr steps:** a build that isn't a quick fix says that its gap test and its Critic ran, and who read the last fix. It comes from Atelier; try a draft with `bash .github/atelier/pr-steps.sh body.md`.

Code reaches `main` by pull request, and only green ones merge. Publish is the one exception: it commits content to `main` directly.

The whole set also runs in a cloud container, where the pinned browser can't be downloaded: `PLAYWRIGHT_BROWSERS_PATH="$(bash tools/cloud-browsers.sh)" npm run e2e:gate` borrows the browser the container has.

The rules behind these checks are in [`AGENTS.md`](AGENTS.md).

## Repo map

```
app/(site)/        Public pages: home, /work, /work/[slug]
app/edit/          The editor's routes
app/api/edit/      Editor-only routes: media upload, preview, Vimeo lookup
components/        Site components
components/blocks/ The case study blocks
components/editor/ The editor kit: dot, pointer menu, frames, picker, page menu
components/home/   The home story, scroll dot, facade
content/           Case studies and site settings, as JSON
lib/auth/          The password gate
lib/content/       Schema, migrations, publish checks
lib/edit/          Server Actions: save, publish, create, duplicate, delete
lib/media/         Image processing and Vimeo lookup
lib/puck/          Puck wiring and the adapter
lib/stores/        Storage adapters: local files, Vercel Blob, GitHub
proxy.ts           The edit gate, the whole site's lock, and real 404s for unpublished studies
stories/           Storybook stories
tests/, e2e/       Site tests and end-to-end tests
docs/direction.md  The design direction
docs/eyeball-list.md  Checks that need real eyes, phones and accounts
lib/checks/        What CI asks of a pull request's description and files
tools/             Small scripts, such as borrowing a cloud container's browser
docs/specs/        One spec per feature
```

## How it was built

The site was built with [Atelier](https://github.com/BernardoDesigns/Atelier), Bernardo's roster of design agents for Claude Code, and doubles as its proving ground. A few habits from that process are visible in the repo:

- **Direction before pixels.** `docs/direction.md` came first and names every place each color and typeface may appear. Tests in `tests/site/` scan the styles against it, so a stray hex value fails CI.
- **A spec for each feature.** Each file in `docs/specs/` lists numbered acceptance criteria that were agreed before the build started.
- **Small pull requests.** Work lands in slices of about 400 lines.
- **Rules a machine checks.** A habit kept in a chat lasted about a day. So each one that matters became a check on the pull request: its paperwork, its findings, the hand checks it owes, and the files it shares with other open work.
- **Two lanes.** One Claude Code window owned the site (components, styles, Storybook), and another owned the CMS (content, storage, auth, tests). Since cloud threads build whole features, the lanes are labels and the rule is one open pull request per shared file, in [`AGENTS.md`](AGENTS.md).

The research behind the CMS choices (why Puck, why JSON in git, why Blob for drafts) is in [`docs/cms/`](docs/cms).
