# C2 slice 3: the remaining bare blocks

cms lane. Light ceremony: Vitest render tests as proof and a code-only Critic. There are no screenshots, because nothing is styled.

## Scope

Image, Gallery, BeforeAfter, Quote, Metrics, Divider and Spacer. Each follows the SectionHeading and RichText pattern. The component lives in `components/blocks/` and is registered in `lib/puck/config.tsx`, which `lib/puck/adapter.ts` renders for `/work/[slug]`. Video is slice 4 and keeps rendering nothing until then.

## Markup

- **Image:** a `figure` holding an `img`, plus a `figcaption` when there's a caption.
- **Gallery:** a `ul` with one `li` per image, in content order.
- **BeforeAfter:** a wrapper `div` holding two figures, before then after, each captioned with its label. An empty label leaves out the caption. There's no slider: the site lane adds the interaction later, and `startPosition` waits for it.
- **Quote:** a `figure` holding a `blockquote` with a `p`. The `figcaption` reads "attribution, role", using whichever of the two are present.
- **Metrics:** a `dl` with one `div` per item. The label is the `dt` and the value is the `dd`.
- **Divider:** an `hr`.
- **Spacer:** a `div` with `aria-hidden="true"`.
- `size`, `columns` and `layout` are styling inputs, so the bare blocks ignore them. The site lane reads them from S5 on.

## Rules

1. No `class` or `style` attribute anywhere, and no client components.
2. Every block image carries its real `width` and `height` from the content, its `alt`, `loading="lazy"` and `decoding="async"`. Blocks sit below the header, so all of them are lazy. The cover in the header stays eager.
3. Media `src` follows the existing schema rule: https or a site path only. Publish needs alt text. Bad content fails at parse, so it never reaches a render.
4. Both samples together render every block once (Video aside). No content changes were needed.

## Size

The estimate is about 135 raw lines × 1.88 ≈ 254. Tests, the lockfile and this spec don't count. The hard stop is 400 counted lines.
