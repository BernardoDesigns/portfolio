"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { HandleGlyph } from "../icons";
import { snapHeight, type Height } from "./heights";
import { onEscape } from "./keys";
import { ProgressLine, type Progress } from "./ProgressLine";

export type Columns = { start: number; span: number; edge?: true };

// The grid has 12 columns, and a block is never narrower than 2 of them.
const COLUMNS = 12;
const MIN_SPAN = 2;
// Under this viewport width the block is full width and the frame draws no handle, and points for the height alone.
const STACKED_BELOW_PX = 768;
// The parts the stylesheet draws at another size on a phone held upright (a slide show of tall images, an embedded page),
// and the stylesheet's own words for that phone.
const PHONE_SIZED = "[data-phone-shape], [data-phone-tall]";
const PHONE_UPRIGHT = "(width < 700px) and (orientation: portrait)";
// The corners, left side then right, top then bottom. All four are Tab stops, in this order, and a bottom point moves the
// same edge as the top point on its side.
const CORNERS = ["tl", "bl", "tr", "br"] as const;
// How far a press on a point travels up or down before it sets a height, so a sideways drag never nudges one.
const HEIGHT_FROM_PX = 8;
// How far a point's hit area reaches into the block, at most half of it, so a top and a bottom point never share a press.
const POINT_IN_PX = 16;
// An alt text longer than this is cut in a block's name.
const ALT_MAX = 60;

/**
 * A block's name for its frame: with alt text, "Image: " and the alt (cut to 60 characters with "…" when longer); with none,
 * "Image 2 of 3" when the page holds more than one block of that type, and the bare name when it holds one. `index` is the
 * block's 1-based place among the blocks of its own type, and `total` how many of that type there are.
 */
export function blockLabel(name: string, { alt, index, total }: { alt?: string; index: number; total: number }) {
  const text = [...(alt?.trim() ?? "")];
  if (text.length) return `${name}: ${text.slice(0, ALT_MAX).join("")}${text.length > ALT_MAX ? "…" : ""}`;
  return total > 1 ? `${name} ${index} of ${total}` : name;
}
// How far a top point's focus ring reaches above the block's top edge. A block nearer the page top than this tucks its top points in.
const POINT_REACH_PX = 28;

type Callbacks = {
  onMove: (direction: "up" | "down") => void;
  onDragStart: () => void;
  // Both distances are pixels from the press, down and to the right as they grow. A caller that takes one argument keeps working.
  onDrag: (y: number, x: number) => void;
  onDragEnd: () => void;
};

type Props = {
  // The block, one element. The frame's Tab stop is drawn before it, so Tab reads the page in order: the frame, what is
  // inside the block, then (selected) the handle and points.
  children: ReactNode;
  // What sits under the block and follows it in Tab order, after the handle and points: pass the add line here, not as a
  // child, or Tab drops to the "+" before the block's own handle and points.
  after?: ReactNode;
  selected?: boolean;
  // The columns the block was set to. Left out, the block keeps the public layout and the frame reads where it sits.
  start?: number;
  span?: number;
  // A block that keeps no columns (the schema has no room for them) is not resizable: selected, it draws its outline and
  // its handle and no points, and says no columns line. Move and drag work as ever.
  resizable?: boolean;
  onResize?: (columns: Columns) => void;
  // The block is edge to edge now: as wide as the window, past the grid on both sides. And whether it can be: with `canEdge`
  // a side point dragged out past the grid, or its key at the grid's edge on a 12 column block, asks for it.
  edge?: boolean;
  canEdge?: boolean;
  // Every block passes the range of its height here (heights.ts): its four points then
  // move up and down too, under 768px as well, where they move nothing sideways. Left out, a point moves columns alone.
  height?: Height;
  // The height asked for, in px, on the range's steps (0 clears a least height: heights.ts), and the width it was asked at: of the part of the block marked
  // data-resize-height, else of the block. One move of the pointer can call onResize and then this, at once, so the parent
  // reads its block fresh in each.
  onResizeHeight?: (height: number, width: number) => void;
  // False on a block that keeps its place but not its width (Photography's photos): selected, it draws its points and no handle.
  movable?: boolean;
  // Left or Right on the handle asks to step the block one column that way. The kit reports the direction only: the parent
  // moves the start, keeps the span and does nothing at the grid's edge. Left out, or with `resizable` off, the keys do nothing.
  onShift?: (direction: "left" | "right") => void;
  // The block's name ("Image", "Case study header"): it names the frame's Tab stop and is read as "<label> selected".
  // Pass it on every block, or a screen reader hears "Block" fifteen times.
  label?: string;
  // A slow job on this block (an image on its way up): the progress line is drawn along the block's top edge, selected or
  // not, and the block's pictures dim under it until it is gone. Left out, nothing is drawn.
  progress?: Progress;
  onSelect: () => void;
  // Esc on the frame, a point or the handle. Left out, Esc does nothing here. The parent's job, because the kit holds no
  // layer state and there is no global key listener: this callback must close the open layer first (the settings popover,
  // the page menu, a picker) and return false, so the block stays selected and the frame does not take focus (the layer
  // gives it back to its opener); with no layer open it deselects and returns nothing, and focus goes to the frame.
  // The parent also puts one `onKeyDown` on its edit root that sends Esc to the open layer from any other canvas stop, made
  // with the kit's `onEscape` so the close counts as an Esc close, and passes the bar `pageOpen`, `settingsOpen` or
  // `pickerOpen` while a layer is open. The layer must close inside this callback and that handler, never after an await
  // or a transition: a parent that closes late loses the return of focus to the opener.
  onDeselect?: () => void | false;
} & (
  // A fixed block (the case study header) keeps its place: selected, it draws its outline and its Tab stop and says its name,
  // with no handle, no points and no columns line, so it has nothing to report.
  | ({ fixed: true } & Partial<Callbacks>)
  | ({ fixed?: false; movable: false } & Partial<Callbacks>)
  | ({ fixed?: false } & Callbacks)
);

// A pointer a script made is not live, and the browser refuses to capture it. The drag still follows moves over the control.
const capture = (event: PointerEvent<HTMLElement>) => {
  try {
    event.currentTarget.setPointerCapture(event.pointerId);
  } catch {}
};

// Wraps one block. Selected, it draws a frame over the block's own box: a 2px outline outside it, a drag handle on its left
// edge and four corner points. The frame sets only width and position (the columns), and asks the parent for a height.
export function BlockFrame({ children, after, selected = false, fixed = false, movable = true, resizable = true, start, span, edge = false, canEdge = false, label = "Block", progress, onSelect, onDeselect, onResize, height: range, onResizeHeight, onShift, onMove, onDragStart, onDrag, onDragEnd }: Props) {
  // A block drawn at its phone size (PHONE_SIZED) has no height to set there: the points would read the phone's box and
  // store it as the one shape every screen draws. Its height is set on a wider canvas.
  const [phoneSized, setPhoneSized] = useState(false);
  const height = phoneSized ? undefined : range;
  const wrap = useRef<HTMLDivElement>(null);
  const stop = useRef<HTMLButtonElement>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [box, setBox] = useState({ x: 0, y: 0, width: 0, height: 0, tall: 0, from: 0, to: COLUMNS, flush: false });
  const [stacked, setStacked] = useState(false);
  // The handle is held, from the press to the release or the cancel.
  const [carried, setCarried] = useState(false);
  const held = useRef(false);
  const cancel = () => {
    if (!held.current) return;
    held.current = false;
    setCarried(false);
    onDrag?.(0, 0);
    onDragEnd?.();
  };
  // The handle going (deselected, or stacked) while it is held is a cancel too, so carried never outlives the handle and the
  // parent's drag never stays open. The cleanup runs the callbacks the last render held, not the ones of the render it was made in.
  const latest = useRef(cancel);
  useEffect(() => {
    latest.current = cancel;
  });
  useEffect(() => () => latest.current(), [selected, stacked, fixed]);

  // The block is the wrapper's second element, after the frame's Tab stop.
  const block = (): Element => wrap.current!.children[1];

  // What a height is set on: the marked part of the block, else the block.
  const sized = () => (block().querySelector("[data-resize-height]") ?? block()).getBoundingClientRect();

  // A height as the parent is to store it: on a block with a least height, 0 for one its own words already reach. They are
  // measured with the least height off, put back before anything is drawn.
  const asked = (to: number) => {
    if (!height?.least) return to;
    const el = block() as HTMLElement;
    const kept = el.style.minHeight;
    el.style.minHeight = "0";
    const own = el.getBoundingClientRect().height;
    el.style.minHeight = kept;
    return to <= own ? 0 : to;
  };

  // The grid the block's columns are counted in: the editor's drop zone when there is one (its tracks are the article's), else
  // the wrapper's parent.
  const gridOf = () => wrap.current!.closest("[data-puck-dropzone]") ?? wrap.current!.parentElement!;

  // The block's edges as seam numbers, 0 to 12, and the grid they are counted in.
  const seams = () => {
    const grid = gridOf().getBoundingClientRect();
    const inner = wrap.current!.children[1].getBoundingClientRect();
    const column = grid.width / COLUMNS;
    // An edge to edge block's box runs past the grid: its sides count as the grid's own.
    const seam = (x: number) => Math.min(COLUMNS, Math.max(0, Math.round((x - grid.left) / column)));
    return { grid, column, inner, from: seam(inner.left), to: seam(inner.right) };
  };

  // Script measures and never moves: where the block sits in its wrapper, and whether its canvas is narrow. The canvas is the
  // block's own document and window, which is an iframe's when the editor draws the page there, never the host page's.
  // The server render takes the wide case, and this settles it before paint.
  useLayoutEffect(() => {
    const watched = wrap.current!.children[1];
    const doc = wrap.current!.ownerDocument;
    const read = () => {
      const { inner, from, to } = seams();
      const outer = wrap.current!.getBoundingClientRect();
      setBox({ x: inner.left - outer.left, y: inner.top - outer.top, width: inner.width, height: inner.height, tall: sized().height, from, to, flush: inner.top + (doc.defaultView?.scrollY ?? 0) < POINT_REACH_PX });
      setStacked(doc.documentElement.clientWidth < STACKED_BELOW_PX);
      setPhoneSized(!!watched.querySelector(PHONE_SIZED) && !!doc.defaultView?.matchMedia(PHONE_UPRIGHT).matches);
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(watched);
    watch.observe(gridOf());
    // A canvas that changes width alone (the host window stays as it is) moves no box the two above watch.
    watch.observe(doc.documentElement);
    return () => watch.disconnect();
    // `seams`, `gridOf` and `sized` are left out on purpose. They close over nothing but the `wrap` ref and read the DOM when they are
    // called, the nearest drop zone included, so an older copy measures exactly what a new one would: there is no stale value
    // to write wrong columns from. Listing them would re-run this effect, and rebuild the observer, on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, start, span, edge]);

  // The selected block's two live lines mount with its frame, empty, so what arrives in them is heard: its name a frame
  // later, and its columns or its height only once a point has moved it.
  const [named, setNamed] = useState(false);
  const [stepped, setStepped] = useState<"columns" | "height" | null>(null);
  useEffect(() => {
    if (!selected) return;
    const later = requestAnimationFrame(() => setNamed(true));
    return () => {
      cancelAnimationFrame(later);
      setNamed(false);
      setStepped(null);
    };
  }, [selected]);

  // Moves one edge to a seam. Never under 2 columns, never past the grid, and says nothing when the edge is already there.
  // Gives back the block's width when it moved, which the page has not drawn yet.
  // A seam of -1 or 13 is past the grid: with `canEdge` the block goes edge to edge, both sides at once, and an edge to edge
  // block asked for any seam on the grid comes back to columns, its other side on the grid's edge.
  const setEdge = (side: "left" | "right", seam: number) => {
    const now = seams();
    if (canEdge && (seam < 0 || seam > COLUMNS)) {
      if (edge) return;
      setStepped("columns");
      onResize?.({ start: 1, span: COLUMNS, edge: true });
      return wrap.current!.ownerDocument.documentElement.clientWidth;
    }
    const edges = side === "left" ? [Math.max(0, Math.min(seam, now.to - MIN_SPAN)), now.to] : [now.from, Math.min(COLUMNS, Math.max(seam, now.from + MIN_SPAN))];
    if (edges[0] === now.from && edges[1] === now.to && !edge) return;
    setStepped("columns");
    onResize?.({ start: edges[0] + 1, span: edges[1] - edges[0] });
    return (edges[1] - edges[0]) * now.column;
  };

  // The seam under the pointer, 0 to 12, or -1 and 13 for edge to edge. A block goes edge to edge when the pointer is past the
  // grid's side by more than half the room to the window's edge (12px at least, where the gutter is thin), and comes back
  // only when the pointer is on the grid again: between the two it stays as it is. Either change takes a drag that has gone
  // further sideways than up or down, so pulling a point to set a height never flips it.
  const seamAt = (x: number, y: number) => {
    const { grid, column } = seams();
    const view = wrap.current!.ownerDocument.documentElement.clientWidth;
    const out = x < grid.left ? -1 : x > grid.right ? COLUMNS + 1 : null;
    const sideways = Math.abs(x - press.current.x) > Math.abs(y - press.current.y);
    const far = x < grid.left - Math.max(12, grid.left / 2) || x > grid.right + Math.max(12, (view - grid.right) / 2);
    if (edge ? out !== null || !sideways : far && sideways) return out ?? (x < (grid.left + grid.right) / 2 ? -1 : COLUMNS + 1);
    return Math.min(COLUMNS, Math.max(0, Math.round((x - grid.left) / column)));
  };

  // A press on a point: where it began, the height then, and the height last asked for (none until the press has travelled).
  // `on` is the point that was pressed, until it is let go. A drag that began somewhere else (words being selected to the
  // end of a text block, say) crosses a point with its button down too, and is no press on it: taken for one, the block
  // grew to wherever the pointer was (Bernardo, Dec 31, 2026).
  const press = useRef({ x: 0, y: 0, height: 0, asked: null as number | null, on: null as string | null });
  const letGo = () => {
    press.current.on = null;
  };
  const setHeight = (to: number, width = sized().width) => {
    setStepped("height");
    onResizeHeight?.(to, width);
  };
  // A bottom point follows the pointer down, a top point grows the block as it goes up. The block's top edge stays where the
  // page puts it.
  const dragHeight = (corner: string, y: number, width?: number) => {
    if (!height) return;
    const far = (y - press.current.y) * (corner[0] === "b" ? 1 : -1);
    if (press.current.asked === null && Math.abs(far) < HEIGHT_FROM_PX) return;
    const to = asked(snapHeight(height, press.current.height + far));
    if (to === press.current.asked && width === undefined) return;
    press.current.asked = to;
    setHeight(to, width);
  };

  // The handle's Left and Right. The columns line is said only when the block can go that way: at the grid's edge the parent
  // writes nothing, so nothing new would be heard.
  const shift = (side: "left" | "right") => {
    const now = seams();
    if (side === "left" ? now.from > 0 : now.to < COLUMNS) setStepped("columns");
    onShift?.(side);
  };

  const pointKeys = (side: "left" | "right", corner: string) => (event: KeyboardEvent) => {
    if (height && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      const now = sized().height;
      const grow = (event.key === "ArrowDown") === (corner[0] === "b");
      const to = snapHeight(height, snapHeight(height, now) + (grow ? height.step : -height.step));
      return Math.abs(to - now) >= 1 ? setHeight(asked(to)) : undefined;
    }
    if (!resizable || stacked) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const now = seams();
    // A key goes past the grid only from all 12 columns: a block still short of them on its other side stops at the grid.
    const at = side === "left" ? now.from : now.to;
    const whole = now.from === 0 && now.to === COLUMNS;
    const to = at + (event.key === "ArrowLeft" ? -1 : 1);
    setEdge(side, whole ? to : Math.min(COLUMNS, Math.max(0, to)));
  };

  const custom = start !== undefined && span !== undefined;
  const style = custom ? ({ "--frame-start": start, "--frame-span": span } as React.CSSProperties) : undefined;

  // Esc on the frame or anything drawn with it deselects, and focus comes back to the frame (a point may be gone by then).
  // When the parent used the key to close a layer instead, focus is the layer's to give back.
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !selected || !onDeselect || event.defaultPrevented) return;
    if (event.target !== stop.current && !(event.target as Element).closest(".editor-frame")) return;
    onEscape(() => {
      if (onDeselect() !== false) stop.current!.focus();
    })(event);
  };

  return (
    <div ref={wrap} className="editor-block" data-span={custom || undefined} data-carried={carried || undefined} data-progress={progress ? "" : undefined} style={style} onKeyDown={escape} onClick={(event) => !selected && block().contains(event.target as Node) && onSelect()}>
      <button
        ref={stop}
        type="button"
        className="editor-pick"
        aria-label={label}
        style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
        onClick={() => !selected && onSelect()}
      />
      {children}
      {/* Over the block's own box once it is measured, and over the whole row until then. */}
      {progress && <ProgressLine value={progress.value} words={progress.words} style={box.width ? { left: box.x, top: box.y, width: box.width } : undefined} />}
      {selected && (
        <div
          className="editor-frame"
          data-edge={edge || undefined}
          style={{ left: box.x, top: box.y, width: box.width, height: box.height, ...(height && { "--point-in": `${Math.min(POINT_IN_PX, box.height / 2)}px` }) } as React.CSSProperties}
        >
          {!fixed && (
            <>
              {movable && !stacked && <button
                type="button"
                className="editor-handle"
                aria-label="Move block"
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    if (!onShift || !resizable) return;
                    event.preventDefault();
                    return shift(event.key === "ArrowLeft" ? "left" : "right");
                  }
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  onMove?.(event.key === "ArrowUp" ? "up" : "down");
                }}
                onPointerDown={(event) => {
                  capture(event);
                  origin.current = { x: event.clientX, y: event.clientY };
                  held.current = true;
                  setCarried(true);
                  onDragStart?.();
                }}
                onPointerMove={(event) => event.buttons === 1 && held.current && onDrag?.(event.clientY - origin.current.y, event.clientX - origin.current.x)}
                onPointerUp={() => {
                  held.current = false;
                  setCarried(false);
                  onDragEnd?.();
                }}
                // Cancelled, or the capture lost while held: the block goes back where it was, a drag of nothing, then the
                // end. The capture the browser drops after a release finds the handle let go, and does nothing.
                onPointerCancel={cancel}
                onLostPointerCapture={cancel}
              >
                <HandleGlyph />
              </button>}
              {(height || (resizable && !stacked)) && CORNERS.map((corner) => {
                const side = corner[1] === "l" ? "left" : "right";
                return (
                  <button
                    key={corner}
                    type="button"
                    data-corner={corner}
                    data-flush={(box.flush && corner[0] === "t") || undefined}
                    className="editor-point"
                    aria-label={!height ? `Resize ${side} edge` : stacked || !resizable ? "Resize height" : `Resize ${side} edge and height`}
                    data-height={height ? (stacked || !resizable ? "only" : "both") : undefined}
                    onKeyDown={pointKeys(side, corner)}
                    onPointerDown={(event) => {
                      capture(event);
                      press.current = { x: event.clientX, y: event.clientY, height: sized().height, asked: null, on: corner };
                    }}
                    onPointerUp={letGo}
                    onPointerCancel={letGo}
                    onLostPointerCapture={letGo}
                    onPointerMove={(event) => {
                      if (event.buttons !== 1 || press.current.on !== corner) return;
                      const width = resizable && !stacked ? setEdge(side, seamAt(event.clientX, event.clientY)) : undefined;
                      dragHeight(corner, event.clientY, width);
                    }}
                  />
                );
              })}
            </>
          )}
        </div>
      )}
      {after}
      {selected && (
        <>
          <p className="sr-only" role="status">{named ? `${label} selected` : ""}</p>
          {!fixed && (resizable || height) && (
            <p className="sr-only" role="status">
              {stepped === "height" && height ? height.say(box.tall) : stepped === "columns" && !stacked ? edge ? "Edge to edge" : `Columns ${box.from + 1} to ${box.to} of ${COLUMNS}` : ""}
            </p>
          )}
        </>
      )}
    </div>
  );
}
