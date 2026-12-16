/**
 * Where the edit dot makes way for the real pointer on every page in edit mode: a link or a control that a click would
 * follow or press, not edit (the nav, the footer, an index row, the theme switch). One inside a block or a field is
 * part of what is being edited, so the dot stays on it. The kit's stylesheet gives the cursor back in the same places.
 */
export const FOLLOWS = ':is(a[href], button, [role="switch"]):not(.editor-block *, [contenteditable] *)';
