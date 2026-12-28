"use client";

import { Editor } from "@tiptap/core";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { PointerMenu, type Box } from "@/components/editor/PointerMenu";
import type { BarAction, Mark } from "@/components/editor/types";
import type { RichText } from "../content/schema";
import { LinkLayer, setHref } from "../puck/link-layer";
import { useMarkdownPaste } from "../puck/markdown-paste";
import { prune, RICH_EXTENSIONS } from "../puck/rich-extensions";
import { activeMarks, applyMark, RICH_MARKS } from "../puck/text-mode";
import { useHomeEdit } from "./home-editing";
import { PARKED } from "./pointer-yields";

/** The editor's own surfaces: a press on one is not a press away from the bio. */
const CHROME = ".editor-pointer, .editor-layer, .editor-surface";
/** How long typing rests before the draft is saved. Leaving the bio saves at once. */
const SAVE_AFTER_MS = 800;

const asDoc = (sentence: string): RichText => ({ type: "doc", content: [sentence ? { type: "paragraph", content: [{ type: "text", text: sentence }] } : { type: "paragraph" }] });

/**
 * The home page's bio on /edit, typed like a case study's text block (Bernardo, Dec 28, 2026): the same rich text, the
 * same text menu under it with the dot parked at its head, and the frame's corner points to set its columns. Its place
 * on the page is fixed, so the menu has no arrows, and there is one bio, so none to copy or delete. It saves into the
 * home draft a moment after typing rests and when it is left; Esc puts back the words it had when it was entered.
 */
export function BioField({ initial, sentence, placement }: { initial?: RichText; sentence: string; placement?: Columns }) {
  const edit = useHomeEdit();
  const host = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [selected, setSelected] = useState(false);
  const [placed, setPlaced] = useState(placement);
  const [link, setLink] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  // The doc as last saved, and as it was when the bio was entered (what Esc puts back).
  const [first] = useState(() => initial ?? asDoc(sentence));
  const kept = useRef("");
  const entered = useRef("");
  const open = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = useCallback(
    (from: Editor) => {
      clearTimeout(timer.current);
      const doc = prune(from.getJSON() as Record<string, unknown>) as RichText;
      const text = JSON.stringify(doc);
      if (text === kept.current) return;
      kept.current = text;
      void edit({ bio: doc });
    },
    [edit],
  );

  useEffect(() => {
    kept.current ||= JSON.stringify(first);
    const made = new Editor({
      element: host.current!,
      extensions: RICH_EXTENSIONS,
      content: first,
      editorProps: { attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "Home sentence" } },
      onFocus: () => {
        // Only on the way in: the caret coming back from the link layer or another window is the same visit.
        if (!open.current) entered.current = kept.current;
        open.current = true;
        setSelected(true);
      },
      onUpdate: ({ editor: from }) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => save(from), SAVE_AFTER_MS);
      },
      onBlur: ({ editor: from }) => save(from),
      onTransaction: redraw,
    });
    setEditor(made);
    return () => {
      clearTimeout(timer.current);
      made.destroy();
    };
  }, [save, first]);

  useMarkdownPaste(editor ? document : undefined);

  // Let go: the words are saved, the caret leaves, the frame and the menu fold.
  const leave = useCallback(() => {
    open.current = false;
    setLink(null);
    setSelected(false);
    if (!editor || editor.isDestroyed) return;
    save(editor);
    editor.commands.blur();
    document.getSelection()?.removeAllRanges();
  }, [editor, save]);

  // A press anywhere but the bio and the editor's own surfaces lets it go. Esc in the words puts back what was there.
  useEffect(() => {
    if (!selected || !editor) return;
    const press = (event: PointerEvent) => {
      const on = event.target as Element | null;
      // The block itself, not the row it sits in: the row runs the page's whole width beside it.
      if (!on?.closest || wrap.current?.querySelector(".editor-block")?.contains(on) || on.closest(CHROME)) return;
      leave();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !editor.view.dom.contains(event.target as Node)) return;
      event.preventDefault();
      editor.commands.setContent(JSON.parse(entered.current) as RichText, { emitUpdate: false });
      leave();
    };
    // Tab to something off the bio and off the editor's own surfaces lets it go too, wherever the caret was last
    // (in the words, or in the link layer).
    const focus = (event: FocusEvent) => {
      const on = event.target as Element | null;
      if (!on?.closest || wrap.current?.contains(on) || on.closest(CHROME)) return;
      leave();
    };
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("keydown", key);
    document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("keydown", key);
      document.removeEventListener("focusin", focus);
    };
  }, [selected, editor, leave]);

  // While it is open the dot is parked in its menu, and the mouse is the browser's own pointer.
  useEffect(() => {
    if (!selected) return;
    const root = document.documentElement;
    root.setAttribute(PARKED, "");
    return () => root.removeAttribute(PARKED);
  }, [selected]);

  // The bio's box in the window, once a frame and in a scroll itself, so the menu keeps to it.
  useEffect(() => {
    if (!selected) return;
    let frame = 0;
    const read = () => {
      const box = wrap.current?.querySelector(".home-bio")?.getBoundingClientRect();
      if (!box) return;
      const next = { top: box.top, left: box.left, width: box.width, height: box.height };
      flushSync(() => setAnchor((last) => (last && last.top === next.top && last.left === next.left && last.width === next.width && last.height === next.height ? last : next)));
    };
    const measure = () => {
      read();
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    window.addEventListener("scroll", read, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", read, { capture: true });
    };
  }, [selected]);

  const onAction = (action: BarAction) => {
    if (!editor || !(RICH_MARKS as string[]).includes(action)) return;
    if (action !== "link") return applyMark(editor, action as Exclude<Mark, "link">);
    setLink(editor.isActive("link") ? String(editor.getAttributes("link").href ?? "") : "");
  };

  return (
    <div ref={wrap} className="home-bio-edit">
      <BlockFrame
        label="Bio"
        selected={selected}
        movable={false}
        start={placed?.start}
        span={placed?.span}
        onSelect={() => editor?.commands.focus()}
        onDeselect={leave}
        onResize={(columns) => {
          setPlaced(columns);
          void edit({ bioPlacement: columns });
        }}
      >
        <div className="rich-text home-bio">
          <div ref={host} />
        </div>
      </BlockFrame>
      {/* A press on the menu is held, so the caret stays in the words. */}
      <div onMouseDown={(event) => event.preventDefault()}>
        <PointerMenu
          mode="text"
          anchor={selected && editor ? anchor : null}
          // The kit tells of every press off the menu, the bio's own included: the listener above sorts them.
          onOutside={() => {}}
          onAction={onAction}
          marks={editor ? RICH_MARKS : []}
          activeMarks={editor && !editor.isDestroyed ? activeMarks(editor) : []}
          canMoveUp={false}
          canMoveDown={false}
          // Its place is fixed and there is one of it: no arrows, nothing to copy or delete.
          without={["duplicate", "delete"]}
        >
          {link !== null && editor ? (
            <LinkLayer
              initial={link}
              onRemove={link ? () => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setLink(null);
              } : undefined}
              onDone={(href) => {
                if (href) setHref(editor, href);
                else editor.commands.focus();
                setLink(null);
              }}
            />
          ) : null}
        </PointerMenu>
      </div>
    </div>
  );
}
