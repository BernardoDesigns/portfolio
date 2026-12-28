/**
 * The page's own links and controls on every page in edit mode: a link or a control that a click would follow or
 * press, not edit (the nav, the footer, an index row, the theme switch). One inside a block or a field is part of what
 * is being edited. Edit mode's links go by this (lib/edit/edit-links.ts), and the kit's stylesheet hides the dot there.
 */
export const FOLLOWS = ':is(a[href], button, [role="switch"]):not(.editor-block *, [contenteditable] *)';

/**
 * The hero numbers' own controls, "Add a highlight" and each number's ×. The header is a block, so `FOLLOWS` leaves them
 * out, but a click presses them: the real pointer shows there too (Bernardo, Dec 22, 2026). A slide show's two arrows
 * are the same case, a control inside a block that a click presses, so they ride on the same selector.
 */
export const HERO_CONTROLS = ":is(.case-add-metric, .editor-metric-remove, .slide-nav) > button";

/** A field that takes text. With focus it is open, and the text cursor has work to do in it. */
export const FIELD = 'input, textarea, [contenteditable]:not([contenteditable="false"])';

/**
 * What a click edits, and so what wears the dashed outline under the mouse: a field; a block, by its own box or the
 * band its Tab stop lends a thin one; and in a case study's header, which is a block too, only the title
 * (its fields are fields). A link inside a block or a field is edited by a click, so it counts.
 */
export const EDITS = `${FIELD}, .editor-block > .editor-pick, .editor-block > .editor-pick + :not(.case-header), .case-header h1`;

/**
 * The editor's own controls keep their own cursors wherever they sit, inside something edited or not: its menus and
 * layers, the frame's handle and points, the add line and its picker, the index's grip, eye and new row, the bar's
 * chip and the pointer menu, the photography roll's drop strip, a dialog, the draft sheet (which draws its own
 * pointer), the header's label button, the hero numbers' add and remove, and a slide show's arrows.
 */
export const KEEPS = `.editor-surface, .editor-frame, .editor-add, .index-edit-btn, .index-new, .editor-chip-wrap, .editor-pointer, .editor-roll-strip, .editor-dialog, .draft-sheet, .editor-label-btn, ${HERO_CONTROLS}`;

/**
 * The mark on the edit page's root while an element is open: a block selected or a field typed in, with its menu up.
 * The dot is parked in that menu then, and the mouse is the browser's own pointer everywhere, until a press outside
 * the element lets it go (Bernardo, Dec 28, 2026).
 */
export const PARKED = "data-edit-parked";

/** The editor's own controls and the page's own links and controls, with what is inside them: where the dot never is. */
const OWN = `${KEEPS}, :is(${KEEPS}) *, ${FOLLOWS}, :is(${FOLLOWS}) *`;

/**
 * Where the stylesheet hides the cursor, because the dot is on it: the same rule as `wearsDot`, as one selector. A test
 * holds app/globals.css to it, so there is never no pointer and never two.
 */
export const UNDER_DOT = `:is([data-edit-canvas]:not([${PARKED}]), [data-edit-canvas]:not([${PARKED}]) *):not(${OWN}, :is(${FIELD}):focus, :is(${FIELD}):focus *)`;

/**
 * Whether the mouse wears the edit dot at `target`. In edit mode it does all over the page, the ground and the gaps
 * between blocks too (Bernardo, Dec 28, 2026, which undoes his Dec 25 rule that only what a click edits wears it).
 * It makes way for the editor's own controls, for a link or a control of the page's own, which keeps its hand, and for
 * the field that has focus; and while an element is open it is parked, and not on the mouse at all.
 */
export function wearsDot(target: Element | null): boolean {
  if (!target?.closest || target.ownerDocument.documentElement.hasAttribute(PARKED)) return false;
  if (target.closest(KEEPS) || target.closest(FOLLOWS)) return false;
  const open = target.ownerDocument.activeElement;
  return !(open?.matches(FIELD) && open.contains(target));
}

/**
 * Where the dot drops its pencil and is the small plain dot the public home page has on the mouse: the GitHub strip,
 * where there is nothing to edit and each day answers the mouse with its own line (Bernardo, Dec 28, 2026).
 */
export const PLAIN = ".facade-block";

/** Whether the dot at `target` is the plain one. */
export const plainAt = (target: Element | null): boolean => !!target?.closest?.(PLAIN);

/**
 * What a click on `target` would edit, or null: nothing there to edit, one of the editor's own controls, or an open
 * field. The dashed outline on every edit page follows this one rule.
 */
export function editedAt(target: Element | null): Element | null {
  const on = target?.closest?.(EDITS);
  if (!target || !on || target.closest(KEEPS)) return null;
  const open = target.ownerDocument.activeElement;
  return open?.matches(FIELD) && open.contains(target) ? null : on;
}
