# C2 slice 4: Video, the /work list, proof

cms lane, last C2 slice. Light ceremony: Vitest tests and a build check as proof, a code-only Critic, and one frozen walk.

## Scope

1. **Video block.** `components/blocks/Video.tsx`, registered in `lib/puck/config.tsx`. The config passes only content props, because Puck's `puck` prop holds functions that can't cross to a client component.
   - `mode: "player"`: a facade inside a `figure`. The poster `img` has its real `width` and `height`, `alt=""` (the button names it), and is lazy and async like every block image. A `button` reads "Play video". Pressing it swaps in the Vimeo iframe (`player.vimeo.com/video/<id>`, `dnt=1`, `autoplay=1`, `h=<hash>` when unlisted) and moves focus to it once.
   - `mode: "loop"`: no facade. The iframe uses Vimeo's `background=1` (muted, looped, no controls) and `tabIndex=-1`, since it has nothing to operate. Under `prefers-reduced-motion: reduce` it shows the poster instead. The server render and the first client render assume reduced motion, so nothing autoplays before the media query is read.
   - The iframe carries a `title` (the caption, else "Video"), the poster's `width` and `height`, and `allow="autoplay; fullscreen; picture-in-picture"`.
   - A `figcaption` follows when there's a caption.
2. **/work list.** `app/(site)/work/page.tsx` renders `listPublicCaseStudies()` as an `ol` of links to `/work/<slug>`, each with the title and year, in `order`. Hidden studies are left out by the repo.
3. **Titles.** `/work` is "Work". `/work/[slug]` uses `seo.title`, falling back to the study title.
4. **No editor JS on public pages.** `lib/checks/check-public-bundles.ts` runs as `postbuild`, so CI's build row and Vercel's build both run it. For each /work route it reads the client reference manifest, takes every client boundary and the SSR chunks built from that boundary's own import graph, and reads those chunks' source maps. Any source from `@puckeditor` or `@tiptap` fails the build, including one pulled in below a local boundary. It also fails if the Video block's source isn't found, so a format change can't make it pass empty. Negative control, run once by hand: importing `@tiptap/react` into Video failed the build with 261 Tiptap sources listed.
5. **Proof run.** `next build` and `next start -p 3100`, a blind walk from /work to the field notes study and Play, frozen into `e2e/frozen/` with `--serve start`. The CI installer added the `e2e` row, and `@playwright/test` is a dev dependency.
   - The walk harness blocks other origins, so the Vimeo frame stays blank in a walk and in the replay. The done-when is the player iframe swapping in, not playback. Playback is a manual check in a real browser.

## Deviation from slice 3

Slice 3 said no client components. Video is the one exception: a facade needs a click handler, and the reduced-motion check needs the browser. It still has no `class` or `style`.

## Follow-up: loop behaviour (decided Dec 10, cms lane)

`components/blocks/loop-playback.ts` decides when a loop plays. It has no DOM, so it's tested in plain Node. `Video.tsx` wires it to the browser.

- **When it plays:** only while at least half of it is in view (IntersectionObserver at 0.5), and only after the person's first scroll, wheel, touch, pointer-down or key. So a loop already in view on load waits for that first input. It pauses on leaving view and plays again on the way back. Nothing calls `play()` before an intersection.
- **Toggle:** a bare `button` reading "Pause video" while playing and "Play video" otherwise. No `aria-pressed`: the changing label carries the state, and both together would announce "Play video, pressed" (decided Dec 10). Paused by the person stays paused on scroll back in. A Play press counts as input and plays even under half in view, until the video leaves view.
- **Player:** the poster stays until the first `play()`, which mounts the background iframe (it starts by itself). After that, pause and play go through Vimeo's postMessage API. If a pause arrives while the player is still loading, it's sent once the iframe loads.
- **Reduced motion:** poster only, no toggle. The loop isn't even created, so nothing can call `play()`. Server and first client render also show the poster alone.
- **Not covered:** a real Vimeo pause. The walk harness blocks Vimeo, so pause and play by postMessage need a check in a real browser.

## Size

The estimate was about 140 counted lines × 1.0 ≈ 140. Tests, stories, CSS, e2e and this spec don't count. Hard stop 350.
