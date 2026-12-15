# Image edit: crop and light, in place

Bernardo, Dec 15 2026. Sketch: board 36 on the editor sketches canvas ("Image edit: crop and light, in place").

## The idea

A darkroom. The negative (the original upload, kept in the private store since PR 146) never changes. The image keeps a
**recipe** beside it: crop, turn, flip and six light sliders. Done sends the recipe to the server, which prints a new base
image and its AVIF/WebP copies from the source. Public pages get the baked pixels and no editing code.

## Decided

- Built on our own panel + [react-easy-crop](https://github.com/ValentinH/react-easy-crop) (MIT). No full editor package.
- Six sliders, all kept: Brightness, Contrast, Black level, Saturation, Warmth, Exposure. Each -100 to 100, 0 = untouched.
- Crop ratios: Free (default), 16:9, 4:3, 1:1. Free covers everything in between.
- Rotate 90° and flip left to right.
- The hero cover gets Edit too, with the same tools.
- Edit is the second item of the image menu, after Replace.

## Content (cms)

`ImageRef` gains two optional, never-rendered fields:

- `original`: the private upload the image was made from (`originals/<slug>/<uuid>.<ext>`). Set by the upload route on
  Vercel; absent for local uploads and older imports.
- `edit`: `{ source, crop?, rotate?, flip?, adjust? }` (lib/media/recipe.ts). `source` is the file the recipe applies to:
  `original` when there is one, otherwise the image's base name at its first edit. Every later edit starts from the same
  source, so nothing compounds and Reset all goes back to it.

A new upload clears `edit` and sets its own `original`.

## Pixels (cms)

`POST /api/edit/media/edit` with `{ slug, source, recipe }`, editor only. Reads the source (an original of this study, or a
base from the draft's media, then the published media), applies the recipe with sharp, and stores the result as an
upload: a base under its hash plus its copies. Answers `{ src, width, height }`. An empty recipe on a base answers the
base itself.

Order: upright (EXIF), turn, flip, crop (fractions of the turned image), then light: exposure (±1 stop) and black level
(±50 levels) and contrast (×0.5 to ×2 round mid grey) as one per-channel slope and offset; warmth as a red/blue recomb
(±12%); brightness and saturation as a modulate. `lightOf()` gives those numbers to the editor too, so the live preview
(an SVG filter: feComponentTransfer linear + feColorMatrix) draws the same slope and offset the server bakes.

## Editor (site + cms)

- Edit opens the edit layer on the image where it sits. The pointer menu morphs into: Crop | Light, then ratios, ↻ 90°,
  Flip, Reset (all), Cancel, Done (inner pills: Cancel secondary, Done primary).
- Crop: the box with corner and edge handles; drag the photo under it to pan; pinch or scroll to zoom. Outside dims to
  55% Ink. Thirds grid only while dragging. Esc = Cancel, Enter = Done.
- Light: the six sliders dock beside the image on the side with room. Centre tick = untouched; double-click zeroes one.
  Hold B to see the image without the light.
- Phone: the layer takes the bottom of the screen; a chip row picks Crop or one slider; one slider shows at a time.
- Done: the menu says Saving while the server bakes (a second or two), then the image swaps to the baked one and the
  draft saves. A failure leaves the old image and says why in the bar's layer.
- An edited image shows a small mono EDITED tag in its menu.
- react-easy-crop loads only when Edit is pressed (dynamic import inside /edit).

## Slices

1. **E1, cms:** recipe schema, `applyRecipe`, the route, `original` from uploads, tests. (This PR.)
2. **E2, site:** `components/editor/ImageEditor` (crop with react-easy-crop, ratio row, turn, flip, the slider panel with
   the SVG-filter preview, phone layout) + stories. Props in, recipe out; no fetch.
3. **E3, cms:** Edit in the image menu and on the hero cover (lib/puck), the call to the route, Saving and failure states,
   e2e: crop an image, publish a throwaway study, see the cropped copies.

## Done when

- An image cropped to 16:9 and warmed in /edit shows cropped and warmed on the published page, in AVIF and WebP at every
  width, and the page ships no editing code.
- Opening Edit again shows the same crop and sliders, and Reset all brings the source back.
- Replacing the image drops the old recipe.
