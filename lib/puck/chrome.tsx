"use client";

import { Puck, usePuck, type Data } from "@puckeditor/core";
import type { EditorData } from "./editor-data";
import type { Editor } from "@tiptap/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { BarAction, Mark, SaveStatus } from "../../components/editor/types";
import { onEscape } from "../../components/editor/keys";
import { endTouchTyping, heightNow, selectionAnchor, sizeChanged, spanNow, TOUCH, touchAnchor } from "../../components/editor/viewport";
import { wheelScroll } from "./wheel-scroll";
import { PointerDot, pointFromEvent, type Point } from "../../components/editor/PointerDot";
import { PointerMenu, StatusChip, type Box, type ElementMode } from "../../components/editor/PointerMenu";
import { deviceOf, VIEWPORTS } from "../edit/bar-state";
import { editedAt, FIELD, PARKED, wearsDot } from "../edit/pointer-yields";
import { OpenLayer } from "./frames";
import { editStart, ImageEditLayer, useEditedImage, type EditTarget } from "./image-edit";
import { EmojiLayer } from "./emoji-layer";
import { LinkLayer, setHref } from "./link-layer";
import { BlockSettings, StudySettings, type FieldAsked } from "./settings";
import { useMarkdownPaste } from "./markdown-paste";
import { activeMarks, applyMark, marksFor, RICH_MARKS, useCaretField, useFieldEditor } from "./text-mode";
import { picks, usePicked, withCopies, withMoved } from "./picked";
import { trueCase } from "./true-case";
import { useSiteLocked } from "../edit/site-lock";
import { useSessionHistory, type HistoryWiring } from "./history";

type Props = {
  /** The document the canvas lives in: Puck's iframe, or this page when the iframe is off (walks). */
  canvas: Document | undefined;
  status: SaveStatus;
  publishing: boolean;
  /** A publish made on another editor page is still building: the dot's words for it, and its ring. */
  following?: string;
  /** While the publish can still be stopped: the bar's button says Stop. stopping: the stop is on its way. */
  onStop?: () => void;
  stopping?: boolean;
  /** "publish" after a publish that didn't go through: the button says Retry publish, and pressing it publishes again. */
  failed?: "publish";
  /** False with nothing drafted: Publish reads disabled. */
  canPublish: boolean;
  /** The Publish button's words when home's waiting changes go along with this study's. */
  publishLabel?: string;
  /** The eye a publish took along from home's draft, for the page to take: a new object each time. */
  eye?: { hidden: boolean; begin: () => void; end: () => void };
  /**
   * Handed a way to set the page's data as one recorded step (one Undo), and null as the chrome goes: the proofread's
   * ticked fixes land through it (docs/specs/proofread-at-publish.md).
   */
  onSetPage?: (set: ((next: EditorData) => void) | null) => void;
  onPublish: () => void;
  onRetry: () => void;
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
  /** Page > History: the session's steps, kept through a refresh, and the look at one of them. */
  history: HistoryWiring;
  /** A press in the canvas that landed on no element. */
  onGround?: () => void;
  /**
   * The one layer above the status chip, if any (the page menu, a message), given the title as it stands and a way to
   * put an element in front of the person (the publish walk).
   */
  layer: (title: string, go: GoTo, hidden?: boolean, show?: () => void) => ReactNode;
};

const ROOT_ZONE = "root:default-zone";

/** Shows an element as chosen and scrolls it to the middle: a block by id, or the header's title. */
export type GoTo = (block: string, settings?: boolean) => void;

/**
 * Everything inside <Puck>: the pointer menu, the status chip, the edit dot and the canvas. The chrome sits outside the
 * iframe; its wrapper cancels mousedown, so a press on a control leaves the canvas selection (and text mode) where it was.
 */
/** The image-mode control that asks for each field, by its text. */
const OPENERS = { replace: "Replace image", alt: "Alt text" } as const;
/** The file tool on an image with no picture yet (components/editor/tools.tsx). */
const UPLOAD = "Upload image";

const EDITABLE = '[contenteditable]:not([contenteditable="false"])';
/** The menu's height with its gap and the room it keeps from the window's edge. */
const MENU_ROOM = 64;
/** The air between the docked tools and the line the caret is on. */
const CARET_CLEAR = 8;

/** The top of the words selected in `field`, in the canvas's window, or null with only a caret there. */
function pickedTop(canvas: Document, field: Element): number | null {
  const selection = canvas.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed || !field.contains(selection.anchorNode)) return null;
  const box = selection.getRangeAt(0).getBoundingClientRect();
  return box.width || box.height ? box.top : null;
}

/**
 * The top of the caret's line in the canvas's own window. Null with no caret in `field`, with words selected (a
 * selection has two ends, and the person is steering it), or where the browser gives the caret no box.
 */
function caretTop(canvas: Document, field: Element): number | null {
  const selection = canvas.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed || !field.contains(selection.anchorNode)) return null;
  const range = selection.getRangeAt(0);
  const drawn = range.getClientRects()[0];
  if (drawn) return drawn.top;
  // On an empty line the caret sits in the line's own element and has no box. Its place is the thing it stands at
  // (the break that holds an empty line open), or the line itself when the line has no words.
  const line = range.startContainer;
  if (line.nodeType !== 1 || line === field) return null;
  const at = line.childNodes[range.startOffset] ?? line.childNodes[range.startOffset - 1];
  // The last of its boxes: a thing that wraps ends on the caret's line, not where it began.
  if (at?.nodeType === 1) return [...(at as Element).getClientRects()].pop()?.top ?? null;
  return line.textContent ? null : (line as Element).getBoundingClientRect().top;
}
const CHROME = ".editor-pointer, .editor-chip-wrap";

/** The canvas iframe's own offset in the window, or none when the canvas is this page (walks). */
function offsetOf(canvas: Document) {
  const host = canvas.defaultView?.frameElement as HTMLElement | null | undefined;
  const box = host?.getBoundingClientRect();
  return { host: host ?? null, left: box ? box.left + host!.clientLeft : 0, top: box ? box.top + host!.clientTop : 0 };
}

/**
 * The edit dot on the mouse, and the dashed outline on what a click would grab: the title on the header wall, a field
 * that takes text, or else the block. The dot is the mouse all over the page (Bernardo, Dec 28, 2026), until an element
 * is open: then it is parked in that element's menu, the page is marked, and the browser's pointer shows instead. Let
 * go, it is back on the mouse where the mouse is, with no wait for a move. Its own component, so a pointer move redraws
 * the dot and nothing else.
 */
function Pointer({ canvas, parked }: { canvas: Document | undefined; parked: boolean }) {
  const [point, setPoint] = useState<Point | null>(null);
  // Where the mouse last was and what it was over, for the moment the dot is let go.
  const last = useRef<{ point: Point | null; on: Element } | null>(null);
  useEffect(() => {
    if (!canvas) return;
    const root = canvas.documentElement;
    root.setAttribute("data-edit-canvas", "");
    const untrueCase = trueCase(canvas);
    let hovered: Element | null = null;
    const mark = (next: Element | null) => {
      if (next === hovered) return;
      hovered?.removeAttribute("data-edit-hover");
      next?.setAttribute("data-edit-hover", "");
      hovered = next;
    };
    const move = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const at = pointFromEvent(event, offsetOf(canvas).host);
      last.current = target && at ? { point: at, on: target } : null;
      // The kit's stylesheet hides the cursor in the same places, by the same rule.
      setPoint(wearsDot(target) ? at : null);
      // The outline is on what is grabbed: the title on the header, a field as it is, or else the block, whose wrapper
      // carries it. The header itself never is.
      const on = editedAt(target);
      const grab = on && (on.closest(".case-header h1") ?? (on.matches(FIELD) ? on : on.parentElement));
      mark(grab === canvas.activeElement ? null : grab);
    };
    const leave = () => {
      last.current = null;
      setPoint(null);
      mark(null);
    };
    canvas.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeAttribute("data-edit-canvas");
      untrueCase();
      mark(null);
    };
  }, [canvas]);
  useEffect(() => {
    const root = canvas?.documentElement;
    if (!root) return;
    root.toggleAttribute(PARKED, parked);
    const at = last.current;
    setPoint(!parked && at?.on.isConnected && wearsDot(at.on) ? at.point : null);
    return () => root.removeAttribute(PARKED);
  }, [canvas, parked]);
  return <PointerDot point={point} />;
}

const BARE = new Set(["SectionHeading", "RichText", "Divider", "Spacer"]);

export function Chrome({ canvas, status, publishing, following, onStop, stopping, failed, canPublish, publishLabel, eye, onSetPage, onPublish, onRetry, pageOpen, onPage, picker, onPicker, settings, onSettings, slug, history: wiring, onGround, layer }: Props) {
  const { appState, dispatch, history, selectedItem, getSelectorForId } = usePuck();
  useEffect(() => {
    onSetPage?.((next) => dispatch({ type: "setData", data: next as Data, recordHistory: true }));
    return () => onSetPage?.(null);
  }, [onSetPage, dispatch]);
  const session = useSessionHistory({ slug, canvas, wiring });
  const caret = useCaretField(canvas);
  useMarkdownPaste(canvas);
  // Focus in the bar (Tab from a field, or the link layer) keeps the field it came from: the marks stay reachable.
  const [barFocused, setBarFocused] = useState(false);
  const field = caret.field ?? (barFocused ? caret.held : null);
  const fieldEditor = useFieldEditor(field);
  // While the link address is typed, the editor it's for (and the address it starts from) is held here. The caret
  // landing in another field, or the field going away, closes it: marks follow the caret.
  const [link, setLink] = useState<{ editor: Editor; href: string } | null>(null);
  if (link && (link.editor.isDestroyed || (field && field !== link.editor.view.dom))) setLink(null);
  // The emoji layer holds its text's editor the same way, and closes by the same rule (docs/specs/emoji-picker.md). A
  // look at an earlier moment closes it too: nothing is typed into a look.
  const [held, setEmoji] = useState<Editor | null>(null);
  if (held && (held.isDestroyed || (field && field !== held.view.dom) || session.looking)) setEmoji(null);
  // A destroyed editor throws when its view is asked for, and the render that clears it still runs to its end: from
  // here on it is no editor at all.
  const emoji = held && !held.isDestroyed ? held : null;
  // The caret back in the layer's text. Tiptap's focus does nothing when it believes the view still has focus, which a
  // browser that keeps the frame's active element would tell it: the view is focused outright too.
  const backToText = (editor: Editor) => {
    // Gone since the last render: nothing to go back to, and its view would throw.
    if (editor.isDestroyed) return;
    editor.commands.focus();
    editor.view.focus();
  };
  // The eye a publish took from home's draft: the page's own copy follows. It is the site's, not an edit, so every
  // step Undo can go back to takes it too, or an Undo would bring the old eye back and the next Publish would send it.
  const hiddenNow = appState.data.root.props?.hidden === true;
  // Page > Show in the index: the same root change Settings' checkbox makes, so it saves and undoes like any edit and
  // goes to the site with the next Publish.
  const showInIndex = () => {
    const props: Record<string, unknown> = { ...appState.data.root.props, hidden: false };
    delete props.offSite;
    dispatch({ type: "replaceRoot", root: { props } });
  };
  useEffect(() => {
    if (!eye || eye.hidden === hiddenNow) return;
    const withEye = <S extends { data: { root: { props?: object } } }>(state: S): S => {
      const props: { hidden: boolean; offSite?: boolean } = { ...state.data.root.props, hidden: eye.hidden };
      delete props.offSite;
      return { ...state, data: { ...state.data, root: { ...state.data.root, props } } };
    };
    // Rewriting the steps puts the newest one on the page for a moment, so the page as it is now (typing not yet a
    // step, the selection, the preview's width) is put back last, with the eye, and recorded as the newest step. The
    // editor takes the whole of it as one move that is nobody's edit.
    // The place in Undo is kept too, so Redo still has what was undone. Only typing that was not yet a step becomes a
    // new one, as any edit does.
    eye.begin();
    const at = history.index;
    const steps = history.histories.map((step) => ({ ...step, state: withEye(step.state) }));
    const now = withEye(appState);
    history.setHistories(steps);
    if (at !== steps.length - 1) history.setHistoryIndex(at);
    dispatch({ type: "set", state: now, recordHistory: JSON.stringify(now.data) !== JSON.stringify(steps[at]?.state.data) });
    eye.end();
    // Only when a publish hands a new eye over: an edit of the eye afterwards is the person's and stays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eye]);
  const width = appState.ui.viewports.current.width;
  const selector = selectedItem ? getSelectorForId(selectedItem.props.id) : undefined;
  // A heading, text, a divider and a spacer have nothing to set: the bar carries no Settings for them.
  const bare = BARE.has(selectedItem?.type ?? "");
  const last = selector?.zone === ROOT_ZONE ? appState.data.content.length - 1 : Infinity;

  // What the popover is about: a block's id, or the study (the page menu opens it so).
  const chosen = selectedItem?.props.id as string | undefined;
  // Several blocks picked by shift click (./picked.ts), the ones still on the page. The picking ends when the selection
  // leaves them: a click on another block or on the ground, Esc, a delete, an undo that takes one away.
  const pickedIds = usePicked();
  const several = picks.inOrder(appState.data.content.map((block) => block.props.id as string));
  const picking = several.length > 1 && chosen !== undefined && several.includes(chosen);
  // Where the picked blocks are, top to bottom: the group stops when its first is at the top or its last at the bottom.
  const groupAt = appState.data.content.flatMap((block, index) => (several.includes(block.props.id as string) ? [index] : []));
  useEffect(() => {
    if (pickedIds.length && !picking) picks.clear();
  }, [pickedIds, picking]);
  useEffect(() => () => picks.clear(), []);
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
  // Keys and presses, here and in the canvas, counted: a focus return a frame later is dropped if one came meanwhile.
  const inputs = useRef(0);
  useEffect(() => {
    const count = () => void inputs.current++;
    const docs = canvas && canvas !== document ? [document, canvas] : [document];
    for (const doc of docs) for (const type of ["keydown", "pointerdown"]) doc.addEventListener(type, count, true);
    return () => {
      for (const doc of docs) for (const type of ["keydown", "pointerdown"]) doc.removeEventListener(type, count, true);
    };
  }, [canvas]);
  // Focus goes back to what opened the popover. The kit's own return can't: the bar holds presses, so its controls
  // never take focus from a click, and the page menu's item is gone. Page stands in for the menu.
  const closeSettings = () => {
    const name = opener.current;
    putAway();
    const before = inputs.current;
    requestAnimationFrame(() => {
      // Unless a key or a press came before this frame: a person (or a test) has moved on, and focus stays theirs.
      if (inputs.current !== before) return;
      const controls = [...document.querySelectorAll<HTMLElement>(`:is(${CHROME}) button`)];
      // The file tool is named by whether there is a picture, which an upload from the popover has just changed.
      const names = name === OPENERS.replace ? [name, UPLOAD] : [name];
      const back = name ? controls.find((control) => names.includes(control.textContent)) : document.querySelector<HTMLElement>(".editor-chip-wrap [aria-haspopup=menu]");
      back?.focus();
    });
  };
  // The selection moved off what the popover is about (another block, the header, Done, a delete): it goes, drawn
  // for nothing in between, and focus stays where the person put it (the kit's return would send it to the bar).
  // What the popover was about at the last render's end: asked for the study while an element is open, the element is
  // let go for it (further down, where letting go is defined) and the popover stays.
  const settingsWas = useRef(settings);
  useEffect(() => {
    if (settings === null || shown) return;
    if (settings === "study" && settingsWas.current !== "study") return;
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

  // Marks only in rich text. A plain inline field in a block has none, so its block's tools stay up while it is typed
  // in. One in the header (the headline, the eyebrow, a number) is typed in place with no tools at all.
  const editor = fieldEditor ?? link?.editor ?? emoji ?? null;
  const typing = editor !== null;
  // The group's tools are shown, and act, only while no text is being typed: then the menu is that text's.
  const grouped = picking && !typing;
  const mode: ElementMode | null = typing ? "text" : selector ? (selectedItem?.type === "Image" ? "image" : "block") : field && !field.closest(".case-header") ? "block" : null;
  // The menu keeps its last tools while it folds.
  const [kept, setKept] = useState<ElementMode>("block");
  if (mode && mode !== kept) setKept(mode);
  // Edit, open on the selected image. It closes with the image mode it was opened from.
  const [editing, setEditing] = useState<EditTarget | null>(null);
  if (editing && mode !== "image") setEditing(null);
  const imageTarget: EditTarget | null = mode === "image" && chosen ? { block: chosen } : null;
  const canEdit = editStart(slug, useEditedImage(imageTarget)) !== null;
  // No picture yet on the selected image block: the file tool reads "Upload image" (Bernardo, Dec 24, 2026).
  const pictured = (selectedItem?.props as { image?: { src?: string } } | undefined)?.image?.src;
  const noImage = mode === "image" && !pictured;
  // Anton has one weight: where the caret's text is set in it, Bold stays in place and does nothing.
  const caretIn = typing && canvas ? canvas.getSelection()?.anchorNode : null;
  const caretElement = caretIn?.nodeType === 1 ? (caretIn as Element) : caretIn?.parentElement;
  const slab = !!caretElement && /anton/i.test(canvas!.defaultView!.getComputedStyle(caretElement).fontFamily);

  // The selected element's box in the window, read once a frame while it is selected: the field typed in, or else the
  // block's frame, which holds the whole block (caption and attribution too). A new box only when it moved.
  const [anchor, setAnchor] = useState<Box | null>(null);
  const textField = field ?? (typing ? ((link?.editor ?? emoji)?.view.dom ?? null) : null);
  useEffect(() => {
    if (!mode || !canvas) return;
    let frame = 0;
    // The box is read and the menu placed in one go, with nothing left for a later frame: the menu hangs in this
    // window, not in the canvas, and a box handed over a frame late showed as the menu trailing its block on a scroll
    // (Bernardo, Dec 27, 2026).
    const touch = window.matchMedia?.(TOUCH).matches ?? false;
    // The height of the part in view when the tools were last placed, and whether the caret has moved since.
    let seen = NaN;
    let moved = false;
    const onCaret = () => void (moved = true);
    canvas.addEventListener("selectionchange", onCaret);
    const read = () => {
      // A field that has left the page (its block deleted, or drawn again by an undo) has no box: read as one, it put
      // the menu in the window's top corner (Bernardo, Dec 30, 2026). It is let go, and the menu with it.
      const gone = !!textField && !textField.isConnected;
      if (gone && field) return caret.release();
      const framed = canvas.querySelector(".editor-frame");
      // The block's tools act on the selected block, so with the frame on another block than the field's (a copy just
      // made) they sit under the frame. Text tools act on the text and stay with it, wherever the frame is.
      const own = textField?.closest(".editor-block");
      const element = textField && !gone && (typing || !framed || !own || own === framed.parentElement) ? textField : framed;
      if (element) {
        const box = element.getBoundingClientRect();
        const { left, top } = offsetOf(canvas);
        let [from, to] = [box.top + top, box.bottom + top];
        // An element with no room for the menu under it or over it (a tall header, a full image): the menu keeps to the
        // part in view, over the element's foot, where the kit alone would follow the box out of the window.
        // The part in view is less than the window while a phone's keyboard is up.
        const span = spanNow();
        const [roof, floor] = [Math.max(span.roof, top), span.floor];
        if (textField && touch) {
          // Text typed in by touch: its tools are never over it. With no room beside it in view they dock at the
          // top of the part in view, and the page gives way so the caret's line is clear of them.
          // Words selected: the phone hangs its own Cut, Copy, Paste bar beside them, so the tools leave their side
          // (Bernardo, Jan 2, 2027). The page is not moved for them: a finger may be dragging the selection's ends.
          const picked = pickedTop(canvas, textField);
          const at = picked === null ? touchAnchor(from, to, MENU_ROOM, { roof, floor }) : selectionAnchor(picked + top, MENU_ROOM, { roof, floor });
          [from, to] = [at.top, at.top + at.height];
          if (picked !== null) moved = false;
          // Once for each move of the caret, and when the part in view changes size (the keyboard comes up). Never on
          // a scroll, one that docks the tools again or pans the view included: the page is the person's to scroll,
          // past the caret too.
          const height = heightNow();
          const resized = sizeChanged(seen, height);
          seen = height;
          if (at.docked && (moved || resized)) {
            const caret = caretTop(canvas, textField);
            const clear = roof + MENU_ROOM + CARET_CLEAR;
            if (caret !== null && caret + top < clear) canvas.defaultView?.scrollBy({ top: caret + top - clear, behavior: "instant" });
          }
          moved = false;
        } else if (from < floor && to > roof && to + MENU_ROOM > floor && from - MENU_ROOM < roof) {
          to = floor - MENU_ROOM;
          from = Math.min(Math.max(from, roof), to);
        }
        const next = { top: from, left: box.left + left, width: box.width, height: to - from };
        flushSync(() => setAnchor((last) => (last && last.top === next.top && last.left === next.left && last.width === next.width && last.height === next.height ? last : next)));
      }
    };
    const measure = () => {
      read();
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    // A scroll, of the canvas or of this window, is answered in the scroll itself, ahead of the next frame.
    const views = [canvas.defaultView, window].filter((view, at, all): view is Window & typeof globalThis => !!view && all.indexOf(view) === at);
    for (const view of views) view.addEventListener("scroll", read, { capture: true, passive: true });
    // The menu hangs in this window and the block scrolls in the canvas's. The browser scrolls a page ahead of its
    // script, so however soon the menu was placed again it showed a frame behind its block: a flutter (Bernardo, Dec
    // 27, 2026, twice). So while the menu is up, a wheel or trackpad scroll of the canvas is made here, by hand: the
    // page moves and the menu is placed in the same step, and both are drawn together.
    const page = canvas.defaultView;
    const wheel = (event: WheelEvent) => {
      const by = wheelScroll(event, canvas);
      if (!by || !page) return;
      const from = page.scrollY;
      page.scrollBy({ top: by, behavior: "instant" });
      // At the page's top or bottom nothing moved: the browser keeps the wheel, and its bounce.
      if (page.scrollY === from) return;
      event.preventDefault();
      read();
    };
    page?.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      for (const view of views) view.removeEventListener("scroll", read, { capture: true });
      canvas.removeEventListener("selectionchange", onCaret);
      page?.removeEventListener("wheel", wheel);
    };
  }, [mode, canvas, textField, chosen]);

  /** As Puck's own canvas does it: a deselect is not a step in history. */
  const deselect = () => {
    dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
  };

  const leaveText = () => {
    setLink(null);
    setEmoji(null);
    caret.release();
    editor?.commands.blur();
    // A plain inline field has no editor: blur whatever holds focus, or the browser puts the caret back on the next
    // click and the bar returns to text mode. Not instanceof HTMLElement: the canvas is another window.
    const focused = canvas?.activeElement as HTMLElement | null | undefined;
    if (focused && focused !== canvas?.body) focused.blur?.();
    canvas?.getSelection()?.removeAllRanges();
    endTouchTyping(canvas);
  };

  // A press in the canvas anywhere but in the emoji layer's text closes the layer: on another text the caret's own rule
  // would, but a picture, a divider or a block's frame takes no caret, and the bar stayed the old text's with the layer
  // open. The text is let go whole, caret and all: the frame's own selection is still in it, and would hand the bar back
  // to it the moment the frame took focus again.
  const letGo = useRef(leaveText);
  useEffect(() => void (letGo.current = leaveText));
  useEffect(() => {
    if (!emoji || !canvas) return;
    // With the iframe off (walks) the canvas is this page, and the bar and the layer are in it: a press on them is theirs.
    const press = (event: PointerEvent) => {
      const target = event.target as Element;
      if (emoji.isDestroyed || target.closest?.(".editor-pointer, .editor-chip-wrap")) return;
      if (!emoji.view.dom.contains(target)) letGo.current();
    };
    canvas.addEventListener("pointerdown", press, true);
    return () => canvas.removeEventListener("pointerdown", press, true);
  }, [emoji, canvas]);

  // The study's settings asked for from the page menu while a block or a field is open: the element is let go, so the
  // popover has the page to itself. Before, it closed again at once and the press did nothing (Bernardo, Dec 28, 2026).
  useEffect(() => {
    const was = settingsWas.current;
    settingsWas.current = settings;
    if (settings !== "study" || was === "study" || shown) return;
    // Let go a frame on, as a press on the ground would: nothing is set in the effect itself.
    const later = requestAnimationFrame(() => {
      if (field || link || emoji) leaveText();
      deselect();
    });
    return () => cancelAnimationFrame(later);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, shown]);

  // A press that is on no element, or Esc on the menu with no layer open: everything is let go and the menu folds. Edits
  // are kept. Focus that was on the menu goes back to the element, which the kit can't reach inside the canvas.
  const pressed = useRef<Element | null>(null);
  useEffect(() => {
    const note = (event: PointerEvent) => void (pressed.current = event.target as Element);
    document.addEventListener("pointerdown", note, true);
    return () => document.removeEventListener("pointerdown", note, true);
  }, []);
  const fold = () => {
    const onMenu = !!document.activeElement?.closest(".editor-pointer");
    // With the iframe off (walks) the canvas is this page, and a press on it is the canvas's own to answer.
    if (!onMenu && canvas === document && pressed.current?.closest("main")) return;
    const stop = canvas?.querySelector(".editor-frame")?.parentElement?.querySelector<HTMLElement>(":scope > .editor-pick");
    if (field || link || emoji) leaveText();
    deselect();
    // Unless a key or a press came before this frame (another element chosen): focus is left where it went.
    const before = inputs.current;
    if (onMenu) requestAnimationFrame(() => inputs.current === before && stop?.focus());
  };

  /**
   * The walk's way to an element: chosen as a click would choose it, then scrolled to the middle of the canvas. Focus
   * stays in the walk, so its Next is still one key away. settings: a link to paste, so the popover opens too.
   */
  const goTo: GoTo = (block, settings = false) => {
    if (field || link || emoji) leaveText();
    const scroll = (el: Element | null | undefined) => el?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (block === "title") {
      deselect();
      return requestAnimationFrame(() => scroll(canvas?.querySelector(".case-header")));
    }
    const at = getSelectorForId(block);
    if (!at) return;
    dispatch({ type: "setUi", ui: { itemSelector: at }, recordHistory: false });
    if (settings) onSettings(block);
    // The frame is drawn on the next render: scroll to it once it's there.
    requestAnimationFrame(() => requestAnimationFrame(() => scroll(canvas?.querySelector(".editor-frame")?.parentElement)));
  };

  // The same rule inside the canvas, where the kit's listener can't hear: a press that lands on no element lets go. An
  // element is a block's own content (or the header's), its frame, a "+" and its picker, or the chrome. The strip between
  // two blocks is ground, though it lies inside a block's wrapper, which keeps the click from Puck's own deselect.
  const chose = mode !== null;
  const ground = useRef(fold);
  useEffect(() => void (ground.current = () => {
    onGround?.();
    fold();
  }));
  useEffect(() => {
    if (!chose || !canvas) return;
    const press = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!target.closest || target.closest(`${CHROME}, .editor-frame, .editor-surface, .editor-add-btn, .editor-layer`)) return;
      const block = target.closest(".editor-block");
      // The header's own ground is ground: only its fields are elements.
      if (target.closest(".case-header") && !target.closest(EDITABLE)) return ground.current();
      const onElement = !!block && !target.closest(".editor-add") && (target.matches(".editor-pick") || !!block.children[1]?.contains(target));
      if (!onElement) ground.current();
    };
    canvas.addEventListener("pointerdown", press, true);
    return () => canvas.removeEventListener("pointerdown", press, true);
  }, [chose, canvas]);

  // The page menu is the page's: an element chosen shuts it.
  useEffect(() => {
    if (chose && pageOpen) onPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chose]);

  // The page tools above the status chip. They stay as they are while elements come and go.
  const [toolsOpen, setToolsOpen] = useState(false);
  // The whole site is locked to visitors: Page wears a lock here too.
  const siteLocked = useSiteLocked();

  /**
   * A block the menu just moved or copied can land past the window's edge, and its menu with it. The page goes just far
   * enough to show it, once the frame is drawn on it.
   */
  const follow = () => {
    requestAnimationFrame(() => requestAnimationFrame(() => canvas?.querySelector(".editor-frame")?.parentElement?.scrollIntoView({ block: "nearest", behavior: "instant" })));
  };

  const onAction = (action: BarAction) => {
    // The emoji tool, or Esc on the bar while its layer is open: the layer opens on the text the bar belongs to, and
    // closes with the caret back in that text. Any other tool closes it first, so one layer hangs from the bar at a time.
    if (action === "emoji") {
      if (emoji) {
        backToText(emoji);
        return setEmoji(null);
      }
      if (!editor) return;
      setLink(null);
      if (shown) closeSettings();
      return setEmoji(editor);
    }
    if (emoji) setEmoji(null);
    if (action === "phone" || action === "tablet" || action === "desktop") {
      const current = { width: VIEWPORTS[action], height: "auto" as const };
      return dispatch({ type: "setUi", ui: { viewports: { ...appState.ui.viewports, current } } });
    }
    // A history step restores the selection it was taken with. The bar stays in page mode instead, so Undo is still
    // under the pointer for the next press.
    if (action === "undo" || action === "redo") {
      if (session.looking) return;
      if (action === "undo") history.back();
      else history.forward();
      return deselect();
    }
    // Several blocks picked: their copies go in together under the last of them, as one step, and are the picked ones now.
    if (action === "duplicate" && grouped) {
      const made = withCopies(appState.data.content, several, (type) => `${type}-${crypto.randomUUID()}`);
      if (!made) return;
      // One step in history, recorded with the selection on the last copy, as a move is.
      dispatch({ type: "setData", data: { content: made.content }, recordHistory: false });
      picks.set(made.copies);
      dispatch({ type: "setUi", ui: { itemSelector: { index: made.at, zone: ROOT_ZONE } }, recordHistory: true });
      return follow();
    }
    // Several blocks picked: each goes one place, as one step, and the frame stays on the block it was on.
    if ((action === "up" || action === "down") && grouped) {
      const moved = withMoved(appState.data.content, several, action === "up" ? -1 : 1);
      if (!moved) return;
      dispatch({ type: "setData", data: { content: moved }, recordHistory: false });
      dispatch({ type: "setUi", ui: { itemSelector: { index: moved.findIndex((block) => block.props.id === chosen), zone: ROOT_ZONE } }, recordHistory: true });
      return follow();
    }
    if (session.looking && (action === "publish" || action === "retry")) return;
    if (action === "publish") return onPublish();
    if (action === "retry") return onRetry();
    if (action === "page") return onPage();
    if (action === "picker") return onPicker(null);
    if (action === "settings") return shown ? closeSettings() : selector && openSettings(undefined);
    if (action === "edit") {
      if (shown) putAway();
      return setEditing(imageTarget);
    }
    // Image mode's Replace image and Alt text: the block's popover, at that field.
    if (action === "replace") chooser.current?.click();
    if (action === "replace" || action === "alt") return openSettings(action);
    if (editor && (RICH_MARKS as string[]).includes(action)) {
      if (action !== "link") return applyMark(editor, action as Exclude<Mark, "link">);
      // In a link, Link opens its address to edit or remove; elsewhere it asks for a new one.
      return setLink({ editor, href: editor.isActive("link") ? String(editor.getAttributes("link").href ?? "") : "" });
    }
    if (!selector) return;
    const { index, zone } = selector;
    const to = action === "up" && index > 0 ? index - 1 : action === "down" && index < last ? index + 1 : null;
    if (to !== null) {
      // Puck's selection is a place, not a block: it follows the block, and the step is recorded with it moved.
      dispatch({ type: "move", sourceIndex: index, sourceZone: zone, destinationIndex: to, destinationZone: zone, recordHistory: false });
      dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone } }, recordHistory: true });
      follow();
    }
    if (action === "duplicate") {
      // The copy is the selected block now. A caret left in the original kept the menu under the original, with the
      // frame on the copy (Bernardo, Dec 30, 2026): the text is let go, and the menu is the copy's.
      if (field || link || emoji) leaveText();
      dispatch({ type: "duplicate", sourceIndex: index, sourceZone: zone });
      follow();
    }
    if (action === "delete") dispatch({ type: "remove", index, zone });
  };

  // The one open layer, as the canvas's frames see it: the page menu (in page mode only, as the bar shows it) or a picker.
  const menuOpen = pageOpen;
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
        // Layer first: Esc on the chip or its page tools closes the study's settings hung above them, not the tools.
        onKeyDownCapture={(event) => {
          const on = event.target as Element;
          if (event.key !== "Escape" || !shown || mode || !on.closest(".editor-chip-wrap") || on.closest(".editor-layer")) return;
          event.stopPropagation();
          closeSettings();
        }}
        onFocus={() => setBarFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setBarFocused(false);
        }}
      >
        <PointerMenu
          mode={mode ?? kept}
          anchor={mode && !editing ? anchor : null}
          onOutside={fold}
          onAction={onAction}
          settingsOpen={shown && mode !== null}
          marks={editor ? marksFor(editor) : []}
          activeMarks={editor ? activeMarks(editor) : []}
          emojiOpen={emoji !== null}
          canMoveUp={grouped ? groupAt[0] > 0 : (selector?.index ?? 0) > 0}
          canMoveDown={grouped ? groupAt.at(-1)! < appState.data.content.length - 1 : selector !== undefined && selector.index < last}
          disabled={slab ? ["bold"] : canEdit ? [] : ["edit"]}
          // A block with nothing to set shows no Settings at all.
          // The header's summary is typed like a block's text but is no block: nothing there to copy or delete.
          without={mode === "text" && !selector ? ["duplicate", "delete"] : bare ? ["settings"] : []}
          noImage={noImage}
          several={grouped ? several.length : 0}
        >
          {emoji ? (
            <EmojiLayer
              editor={emoji}
              onClose={() => {
                backToText(emoji);
                setEmoji(null);
              }}
            />
          ) : link ? (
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
          ) : null}
        </PointerMenu>
        <StatusChip
          // The page is in Puck's iframe: a press there folds the page tools too.
          canvas={canvas}
          status={status}
          publishing={publishing}
          following={following}
          onStop={onStop}
          stopping={stopping}
          failed={failed}
          // A look at an earlier moment is not the page: nothing of it is published or undone.
          canPublish={canPublish && !session.looking}
          publishLabel={publishLabel}
          canUndo={history.hasPast && !session.looking}
          canRedo={history.hasFuture && !session.looking}
          pinned={session.looking}
          device={deviceOf(width)}
          toolsOpen={toolsOpen}
          pageOpen={menuOpen}
          siteLocked={siteLocked}
          onAction={(action) => (action === "tools" ? setToolsOpen((open) => !open) : onAction(action))}
        >
          {/* The study's settings, opened from the page menu with nothing selected, hang here too. */}
          {shown && !mode ? <StudySettings slug={slug} onClose={closeSettings} /> : session.layer ?? layer(String(appState.data.root.props?.title ?? ""), goTo, appState.data.root.props?.hidden === true, showInIndex)}
        </StatusChip>
        <input
          ref={chooser}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ""; // the same file again still counts
            if (file) setPicked((last) => ({ file, n: (last?.n ?? 0) + 1, block: chosen }));
          }}
        />
      </div>
      {editing && canvas ? <ImageEditLayer key={JSON.stringify(editing)} canvas={canvas} slug={slug} target={editing} onClose={() => setEditing(null)} /> : null}
      {session.banner}
      <Pointer canvas={canvas} parked={chose} />
      {/* Puck's own canvas applies the viewport; composed, the preview takes the width from here. */}
      <div style={{ width, maxWidth: "100%", marginInline: "auto", height: "100dvh" }}>
        <OpenLayer value={open}>
          <Puck.Preview />
        </OpenLayer>
      </div>
    </div>
  );
}
