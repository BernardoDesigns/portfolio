"use client";

import type { Editor } from "@tiptap/core";
import { useEffect } from "react";
import { looksLikeMarkdown, markdownToHtml, markdownToPlain } from "./markdown";

const EDITABLE = '[contenteditable]:not([contenteditable="false"])';
/** Formatting a paste already carries as HTML: then it is the browser's and the editor's own paste, as before. */
const FORMATTED = /<(h[1-6]|strong|b|em|i|u|ul|ol|li|blockquote|a)[\s>]/i;

/**
 * Markdown pasted on the canvas lands formatted (Bernardo, Dec 28, 2026). In rich text it becomes the headings, lists,
 * quotes, bold, italic and links it spells out (in a caption, only the marks and links: a caption holds lines of text);
 * in a field that holds plain text (a title, a section's heading) it becomes its words, with the marks gone. Text that is not Markdown, and anything copied with its own
 * formatting, is pasted as it always was. Heard ahead of the field, so the field's own paste never sees the raw text.
 */
export function useMarkdownPaste(canvas: Document | undefined) {
  useEffect(() => {
    if (!canvas) return;
    const paste = (event: ClipboardEvent) => {
      const target = event.target as Node | null;
      const field = (target?.nodeType === 1 ? (target as Element) : target?.parentElement)?.closest(EDITABLE);
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!field || !text || !looksLikeMarkdown(text) || FORMATTED.test(event.clipboardData?.getData("text/html") ?? "")) return;
      const editor = (field as Element & { editor?: Editor }).editor;
      if (editor && !editor.isDestroyed) {
        const html = markdownToHtml(text);
        if (!html) return;
        event.preventDefault();
        event.stopPropagation();
        editor.view.pasteHTML(html);
        return;
      }
      // A plain field: the words go in where the caret is, as typing would put them, so the field hears it as input.
      const plain = markdownToPlain(text);
      if (!plain || plain === text) return;
      event.preventDefault();
      event.stopPropagation();
      canvas.execCommand("insertText", false, plain);
    };
    canvas.addEventListener("paste", paste, true);
    return () => canvas.removeEventListener("paste", paste, true);
  }, [canvas]);
}
