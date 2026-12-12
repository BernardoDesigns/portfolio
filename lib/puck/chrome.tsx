"use client";

import { Puck, usePuck } from "@puckeditor/core";
import type { Editor } from "@tiptap/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FloatingBar, type BarAction, type BarMode, type Mark, type SaveStatus } from "../../components/editor/FloatingBar";
import { onEscape } from "../../components/editor/keys";
import { PRESETS, presetOf } from "../content/layout";
import type { BlockProps } from "../content/schema";
import { isSafeHref } from "../content/urls";
import { deviceOf, VIEWPORTS } from "../edit/bar-state";
import { HeaderState, OpenLayer } from "./frames";
import { BlockSettings, StudySettings, type FieldAsked } from "./settings";
import { activeMarks, applyMark, RICH_MARKS, useCaretField, useFieldEditor } from "./text-mode";

type Props = {
  /** The document the canvas lives in: Puck's iframe, or this page when the iframe is off (walks). */
  canvas: Document | undefined;
  status: SaveStatus;
  publishing: boolean;
  /** False with nothing drafted: Publish reads disabled. */
  canPublish: boolean;
  onPublish: () => void;
  onRetry: () => void;
  /** Esc in page mode: leave edit mode, the way Cmd/Ctrl+Shift+E does. */
  onExit: () => void;
  /** The Page button's layer. */
  pageOpen: boolean;
  onPage: () => void;
  /** The block whose add line has its picker open, if any; onPicker opens one there, or with null closes it. */
  picker: string | null;
  onPicker: (id: string | null) => void;
  /** The settings popover, if open, and what it's about: a block's id, or "study" (page mode or the header). */
  settings: string | null;
  onSettings: (about: string | null) => void;
  slug: string;
  /** The one layer under the bar, if any, given whether the bar is in page mode and the title as it stands. */
  layer: (pageMode: boolean, title: string) => ReactNode;
};

const ROOT_ZONE = "root:default-zone";

/**
 * Everything inside <Puck>: the one bar and the canvas. The bar sits outside the iframe; its wrapper cancels mousedown,
 * so a press on a control leaves the canvas selection (and with it text mode) where it was.
 */
/** The image-mode control that asks for each field, by its text. */
const OPENERS = { replace: "Replace image", alt: "Alt text", caption: "Caption" } as const;

export function Chrome({ canvas, status, publishing, canPublish, onPublish, onRetry, onExit, pageOpen, onPage, picker, onPicker, settings, onSettings, slug, layer }: Props) {
  const { appState, dispatch, history, selectedItem, getSelectorForId } = usePuck();
  const caret = useCaretField(canvas);
  // Focus in the bar (Tab from a field, or the link layer) keeps the field it came from: the marks stay reachable.
  const [barFocused, setBarFocused] = useState(false);
  const field = caret.field ?? (barFocused ? caret.held : null);
  const fieldEditor = useFieldEditor(field);
  // While the link address is typed, the editor it's for (and the address it starts from) is held here. The caret
  // landing in another field, or the field going away, closes it: marks follow the caret.
  const [link, setLink] = useState<{ editor: Editor; href: string } | null>(null);
  if (link && (link.editor.isDestroyed || (field && field !== link.editor.view.dom))) setLink(null);
  const width = appState.ui.viewports.current.width;
  const selector = selectedItem ? getSelectorForId(selectedItem.props.id) : undefined;
  const last = selector?.zone === ROOT_ZONE ? appState.data.content.length - 1 : Infinity;

  // The header, selected, is a block to the bar with nothing to move, copy or delete. A block selected lets it go.
  const [headerSelected, setHeaderSelected] = useState(false);
  if (headerSelected && selector) setHeaderSelected(false);
  const header = useMemo(
    () => ({
      selected: headerSelected,
      select: (on: boolean) => {
        if (on) dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
        setHeaderSelected(on);
      },
    }),
    [headerSelected, dispatch],
  );

  // What the popover is about: a block's id, or the study (page mode or the header; the page menu opens it so).
  const chosen = selectedItem?.props.id as string | undefined;
  const subject = chosen ?? "study";
  const shown = settings === subject;
  // The field the bar asked for, with a count, so asking again (Alt text pressed twice) still moves focus there.
  const [asked, setAsked] = useState<{ field: FieldAsked; n: number }>({ field: undefined, n: 0 });
  // The bar control that opened the popover, by its text: none when the page menu did.
  const opener = useRef<string | null>(null);
  const openSettings = (field: FieldAsked) => {
    setAsked(({ n }) => ({ field, n: n + 1 }));
    opener.current = field ? OPENERS[field] : "Settings";
    onSettings(subject);
  };
  // Replace image's file chooser opens in the press itself (a browser may refuse one opened later). The file goes to
  // the popover's image field, which uploads it as if picked there.
  const chooser = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ file: File; n: number; block?: string }>();
  const putAway = () => {
    opener.current = null;
    onSettings(null);
  };
  // Focus goes back to what opened the popover. The kit's own return can't: the bar holds presses, so its controls
  // never take focus from a click, and the page menu's item is gone. Page stands in for the menu.
  const closeSettings = () => {
    const name = opener.current;
    putAway();
    requestAnimationFrame(() => {
      const controls = [...document.querySelectorAll<HTMLElement>(".editor-bar button")];
      const back = name ? controls.find((control) => control.textContent === name) : document.querySelector<HTMLElement>(".editor-bar [aria-haspopup=menu]");
      back?.focus();
    });
  };
  // The selection moved off what the popover is about (another block, the header, Done, a delete): it goes, drawn
  // for nothing in between, and focus stays where the person put it (the kit's return would send it to the bar).
  useEffect(() => {
    if (settings === null || shown) return;
    // A block chosen keeps focus on its frame. The popover's own return (to the canvas, in the host page) can drop the
    // canvas's focus to its body first, so the frame is found, not remembered.
    const held = canvas?.activeElement as HTMLElement | null | undefined;
    putAway();
    requestAnimationFrame(() => {
      const frame = chosen ? canvas?.querySelector(".editor-frame")?.parentElement?.querySelector<HTMLElement>(":scope > .editor-pick") : null;
      (frame ?? held)?.focus?.();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, shown]);

  const typing = field !== null || link !== null;
  const mode: BarMode = typing ? "text" : selector ? (selectedItem?.type === "Image" ? "image" : "block") : headerSelected ? "block" : "page";
  const image = selector && selectedItem?.type === "Image" ? (selectedItem.props as BlockProps<"Image">) : null;
  // Marks only in rich text. A plain inline field (a title) gets none.
  const editor = fieldEditor ?? link?.editor ?? null;

  /** As Puck's own canvas does it: a deselect is not a step in history. */
  const deselect = () => {
    setHeaderSelected(false);
    dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
  };

  const leaveText = () => {
    setLink(null);
    caret.release();
    editor?.commands.blur();
    // A plain inline field has no editor: blur whatever holds focus, or the browser puts the caret back on the next
    // click and the bar returns to text mode. Not instanceof HTMLElement: the canvas is another window.
    const focused = canvas?.activeElement as HTMLElement | null | undefined;
    if (focused && focused !== canvas?.body) focused.blur?.();
    canvas?.getSelection()?.removeAllRanges();
  };

  const onAction = (action: BarAction) => {
    if (action === "phone" || action === "tablet" || action === "desktop") {
      const current = { width: VIEWPORTS[action], height: "auto" as const };
      return dispatch({ type: "setUi", ui: { viewports: { ...appState.ui.viewports, current } } });
    }
    // A history step restores the selection it was taken with. The bar stays in page mode instead, so Undo is still
    // under the pointer for the next press.
    if (action === "undo" || action === "redo") {
      if (action === "undo") history.back();
      else history.forward();
      return deselect();
    }
    if (action === "publish") return onPublish();
    if (action === "retry") return onRetry();
    if (action === "page") return onPage();
    if (action === "picker") return onPicker(null);
    // Settings for the header (the study's); a block's own come next.
    if (action === "settings") return shown ? closeSettings() : (headerSelected || selector) && openSettings(undefined);
    // Image mode's Replace image, Alt text and Caption: the block's popover, at that field.
    if (action === "replace") chooser.current?.click();
    if (action === "replace" || action === "alt" || action === "caption") return openSettings(action);
    if (editor && (RICH_MARKS as string[]).includes(action)) {
      if (action !== "link") return applyMark(editor, action as Exclude<Mark, "link">);
      // In a link, Link opens its address to edit or remove; elsewhere it asks for a new one.
      return setLink({ editor, href: editor.isActive("link") ? String(editor.getAttributes("link").href ?? "") : "" });
    }
    if (!selector) return;
    const { index, zone } = selector;
    // An Image size is a preset: it writes its columns too, so the frame and the page show it. One step in history.
    if (image && selectedItem && (action === "inline" || action === "wide" || action === "full")) {
      const props = { ...selectedItem.props, size: action, placement: PRESETS[action] };
      return dispatch({ type: "replace", destinationIndex: index, destinationZone: zone, data: { ...selectedItem, props } });
    }
    const to = action === "up" && index > 0 ? index - 1 : action === "down" && index < last ? index + 1 : null;
    if (to !== null) {
      // Puck's selection is a place, not a block: it follows the block, and the step is recorded with it moved.
      dispatch({ type: "move", sourceIndex: index, sourceZone: zone, destinationIndex: to, destinationZone: zone, recordHistory: false });
      dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone } }, recordHistory: true });
    }
    if (action === "duplicate") dispatch({ type: "duplicate", sourceIndex: index, sourceZone: zone });
    if (action === "delete") dispatch({ type: "remove", index, zone });
  };

  // The one open layer, as the canvas's frames see it: the page menu (in page mode only, as the bar shows it) or a picker.
  const menuOpen = mode === "page" && pageOpen;
  // A picker whose block is gone (deleted, undone) draws nothing and is no layer. "header" is the header's line.
  const blocks = appState.data.content;
  const pickerOpen = picker === "header" || (picker !== null && blocks.some((block) => block.props.id === picker));
  const open = {
    open: menuOpen || pickerOpen || shown,
    close: () => (pickerOpen ? onPicker(null) : shown ? closeSettings() : onPage()),
    picker: pickerOpen ? picker : null,
    onPicker,
  };

  // The edit root: Esc from a canvas stop the bar can't hear (another block's frame, a link in a block) closes the open
  // layer. The bar, the layers and the selected frame use their own Esc and stop it before it gets here. The kit's
  // onEscape marks the close as an Esc close, so focus goes back to what opened the layer; the close is in the handler.
  return (
    <div onKeyDown={(event) => void (open.open && onEscape(open.close)(event))}>
      <div
        onMouseDown={(event) => event.preventDefault()}
        onFocus={() => setBarFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setBarFocused(false);
        }}
      >
        <FloatingBar
          mode={mode}
          onAction={onAction}
          onDone={mode === "text" ? leaveText : deselect}
          onExit={onExit}
          status={status}
          publishing={publishing}
          canPublish={canPublish}
          size={image ? presetOf(image.size, image.placement) : ""}
          device={deviceOf(width)}
          canUndo={history.hasPast}
          canRedo={history.hasFuture}
          marks={editor ? RICH_MARKS : []}
          activeMarks={editor ? activeMarks(editor) : []}
          canMoveUp={(selector?.index ?? 0) > 0}
          canMoveDown={selector !== undefined && selector.index < last}
          pageOpen={menuOpen}
          pickerOpen={pickerOpen}
          settingsOpen={shown}
        >
          {link ? (
            <LinkLayer
              initial={link.href}
              onRemove={link.href ? () => {
                link.editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setLink(null);
              } : undefined}
              onDone={(href) => {
                // Cancel too goes back to the field, so text mode holds.
                if (href) setHref(link.editor, href);
                else link.editor.commands.focus();
                setLink(null);
              }}
            />
          ) : shown && chosen ? (
            <BlockSettings key={chosen} asked={asked.field} n={asked.n} picked={picked?.block === chosen ? picked : undefined} onClose={closeSettings} />
          ) : shown ? (
            <StudySettings slug={slug} onClose={closeSettings} />
          ) : (
            layer(mode === "page", String(appState.data.root.props?.title ?? ""))
          )}
        </FloatingBar>
        <input
          ref={chooser}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ""; // the same file again still counts
            if (file) setPicked((last) => ({ file, n: (last?.n ?? 0) + 1, block: chosen }));
          }}
        />
      </div>
      {/* Puck's own canvas applies the viewport; composed, the preview takes the width from here. */}
      <div style={{ width, maxWidth: "100%", marginInline: "auto", height: "100dvh" }}>
        <OpenLayer value={open}>
          <HeaderState value={header}>
            <Puck.Preview />
          </HeaderState>
        </OpenLayer>
      </div>
    </div>
  );
}

/**
 * Links the selection, or the link the caret is in. With nothing selected and no link there, the address goes in as
 * its own linked text, so Set link always shows something.
 */
function setHref(editor: Editor, href: string) {
  const chain = editor.chain().focus();
  if (editor.state.selection.empty && !editor.isActive("link")) {
    chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
  } else {
    chain.extendMarkRange("link").setLink({ href }).run();
  }
}

/** The address for a link: http(s), mailto or a path on this site. Anything else is refused in words. */
function LinkLayer({ initial, onDone, onRemove }: { initial: string; onDone: (href: string | null) => void; onRemove?: () => void }) {
  const [href, setHref] = useState(initial);
  const value = href.trim();
  const bad = value !== "" && !isSafeHref(value);
  return (
    <form
      className="editor-layer editor-surface"
      // The bar's wrapper cancels mousedown to keep the canvas selection; the field needs it to take focus.
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onDone(null);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!bad) onDone(value || null);
      }}
    >
      <label>
        Link address
        <input className="editor-input" autoFocus value={href} onChange={(event) => setHref(event.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? "link-problem" : undefined} />
      </label>
      {bad ? <p id="link-problem" role="alert">Use an http or https address, a mailto: address, or a path on this site.</p> : null}
      <button type="submit" className="editor-btn">Set link</button>
      {onRemove ? (
        <button type="button" className="editor-btn" onClick={onRemove}>
          Remove link
        </button>
      ) : null}
      <button type="button" className="editor-btn" onClick={() => onDone(null)}>
        Cancel
      </button>
    </form>
  );
}
