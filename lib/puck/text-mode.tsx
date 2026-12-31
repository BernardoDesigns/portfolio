"use client";

import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useReducer, useState } from "react";
import type { Mark } from "../../components/editor/types";

/** What the bar offers in rich text: the schema's own marks, as the kit names them. A plain inline field gets none. */
export const RICH_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "underline", "link", "list", "quote", "clear"];

/**
 * What it offers in a caption (Bernardo, Dec 30, 2026): the marks that fit on a line under a picture, and the link. No
 * heading, list or quote, which a caption cannot hold.
 */
export const CAPTION_MARKS: Mark[] = ["bold", "italic", "underline", "link", "clear"];
/** Where a caption's field sits on the canvas: under an image, a video or an embed, or under a slide show. */
export const CAPTION_FIELD = "figcaption, .slide-captions";
/** The marks for the text this editor types: a caption's, or all of them. */
export const marksFor = (editor: Editor): Mark[] => (editor.view.dom.closest(CAPTION_FIELD) ? CAPTION_MARKS : RICH_MARKS);

const EDITABLE ='[contenteditable]:not([contenteditable="false"])';

/** The element a node sits in. nodeType, not instanceof: the canvas is another window, with its own Element. */
const elementOf = (node: Node | null | undefined) => (node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : node?.parentElement);

/** Inside the bar or its layer: only ever true when walks put the canvas in the bar's own document. */
const onBar = (target: EventTarget | null) => !!elementOf(target as Node | null)?.closest(".editor-pointer, .editor-chip-wrap");

/**
 * The field typed on the canvas (inline text or rich text) that holds the caret, or null; and the last such field,
 * held until the person leaves it, so text mode survives focus moving into the bar by keyboard. A field counts while
 * it holds both the selection and focus: a selection outlives focus, so a click on an image or an overlay would
 * otherwise leave text mode aimed at the old field. A press on the bar keeps focus in the canvas, since the bar cancels
 * its mousedown. release() forgets the held field: Done calls it.
 */
export function useCaretField(doc: Document | undefined) {
  const [state, setState] = useState<{ field: Element | null; held: Element | null }>({ field: null, held: null });
  useEffect(() => {
    if (!doc) return;
    let anchor: Node | null | undefined;
    let pressed = false;
    const read = (event?: Event) => {
      const node = doc.getSelection()?.anchorNode;
      const editable = elementOf(node)?.closest(EDITABLE) ?? null;
      // Puck makes an inline field editable on the click that selects it, so that click can land the caret without
      // focus, and typing would go nowhere. A caret a press just moved into a field takes focus there; one moved by
      // code (an undo re-rendering a field) doesn't, and focus that has left the canvas (for the bar) is never pulled back.
      const unfocused = doc.hasFocus() && doc.activeElement === doc.body;
      if (pressed && editable && node !== anchor && unfocused) (editable as HTMLElement).focus();
      if (event?.type === "selectionchange") pressed = false;
      anchor = node;
      const active = doc.activeElement;
      const field = editable && active && editable.contains(active) ? editable : null;
      // Focus landing anywhere but a field (or the bar, which is this document when walks turn the iframe off) leaves
      // the held field behind, so a later trip to the bar can't bring back text mode for it.
      const elsewhere = event?.type === "focusin" && !field && !onBar(event.target);
      setState((last) => ({ field, held: field ?? (elsewhere ? null : last.held) }));
    };
    // A press on the canvas outside any field leaves the held one behind.
    let expire: ReturnType<typeof setTimeout> | undefined;
    const press = (event: PointerEvent) => {
      if (onBar(event.target)) return;
      // Only the click's own selection change may focus: the flag ends with it, or shortly after if none comes.
      pressed = true;
      clearTimeout(expire);
      expire = setTimeout(() => (pressed = false), 500);
      if (!elementOf(event.target as Node | null)?.closest(EDITABLE)) setState((last) => ({ ...last, held: null }));
    };
    // A caption is typed under a block that has tools of its own (Replace image, Settings). The block's frame keeps a
    // press from moving focus, so the caption would hold the caret, and the text menu would stay up over a press on the
    // picture. The caption is let go as a mouse or a pen presses. Not a finger: a finger that starts a scroll on the
    // picture presses too, and would lose its caret and its keyboard, so on a touch screen Done or a tap on another
    // field leaves the caption. (The end of the press and the click never reach the page: the frame keeps them.)
    const click = (event: PointerEvent) => {
      // The page's own scroll bar is a press on the root element, and no reason to leave the caption.
      if (event.pointerType === "touch" || event.target === doc.documentElement || onBar(event.target) || elementOf(event.target as Node | null)?.closest(EDITABLE)) return;
      const active = doc.activeElement as HTMLElement | null;
      if (active?.isContentEditable && active.closest(CAPTION_FIELD)) {
        active.blur();
        doc.getSelection()?.removeAllRanges();
      }
    };
    // Esc in a field leaves it, as Done does. Keys typed in the canvas never reach the bar, so it's handled here.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const active = doc.activeElement as HTMLElement | null;
      if (!active?.isContentEditable) return;
      active.blur();
      doc.getSelection()?.removeAllRanges();
      setState({ field: null, held: null });
    };
    // On focusout, read once the move is over: focus bound for the bar registers there first, so the bar never renders
    // a moment without the field, which would unmount the very control that's taking focus.
    let later: ReturnType<typeof setTimeout> | undefined;
    const leave = () => {
      clearTimeout(later);
      later = setTimeout(read);
    };
    read();
    doc.addEventListener("selectionchange", read);
    doc.addEventListener("focusin", read);
    doc.addEventListener("focusout", leave);
    doc.addEventListener("pointerdown", press, true);
    doc.addEventListener("pointerdown", click, true);
    doc.addEventListener("keydown", escape);
    return () => {
      doc.removeEventListener("selectionchange", read);
      doc.removeEventListener("focusin", read);
      doc.removeEventListener("focusout", leave);
      clearTimeout(later);
      clearTimeout(expire);
      doc.removeEventListener("pointerdown", press, true);
      doc.removeEventListener("pointerdown", click, true);
      doc.removeEventListener("keydown", escape);
    };
  }, [doc]);
  const release = useCallback(() => setState({ field: null, held: null }), []);
  return { ...state, release };
}

/**
 * The Tiptap editor of a rich text field, or null for a plain inline field. Tiptap hangs the editor on its root
 * element (`dom.editor`), and the caret's field is that root, so this works for any rich text on the canvas, the
 * header's summary included, which sits in no block and so never gets Puck's inline menu. The bar re-renders on each
 * transaction, so pressed marks follow the caret.
 */
export function useFieldEditor(field: Element | null): Editor | null {
  const editor = (field as (Element & { editor?: Editor }) | null)?.editor ?? null;
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", rerender);
    return () => void editor.off("transaction", rerender);
  }, [editor]);
  return editor && !editor.isDestroyed ? editor : null;
}

/** The marks pressed where the caret is. */
export function activeMarks(editor: Editor): Mark[] {
  const on: [Mark, boolean][] = [
    ["h2", editor.isActive("heading", { level: 2 })],
    ["h3", editor.isActive("heading", { level: 3 })],
    ["bold", editor.isActive("bold")],
    ["italic", editor.isActive("italic")],
    ["underline", editor.isActive("underline")],
    ["link", editor.isActive("link")],
    ["list", editor.isActive("bulletList")],
    ["quote", editor.isActive("blockquote")],
  ];
  return on.filter(([, active]) => active).map(([mark]) => mark);
}

/** A mark press as Tiptap commands. Link needs an address, so the bar handles it. */
export function applyMark(editor: Editor, mark: Exclude<Mark, "link">) {
  const chain = editor.chain().focus();
  if (mark === "h2" || mark === "h3") chain.toggleHeading({ level: mark === "h2" ? 2 : 3 }).run();
  else if (mark === "bold") chain.toggleBold().run();
  else if (mark === "italic") chain.toggleItalic().run();
  else if (mark === "underline") chain.toggleUnderline().run();
  else if (mark === "list") chain.toggleBulletList().run();
  else if (mark === "quote") chain.toggleBlockquote().run();
  else chain.unsetAllMarks().clearNodes().run();
}
