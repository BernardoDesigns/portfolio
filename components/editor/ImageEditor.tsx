"use client";

import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { lightOf, type Adjustment, type Recipe } from "@/lib/media/recipe";
import { ErrorGlyph, TurnGlyph } from "../icons";
import { areaOf, boundsOf, boxOf, fit, fitsIn, FULL, MAX_ZOOM, mirrored, move, photoBox, recipeOf, resize, REST, settle, snap, turned, type Box, type Size, type View } from "./crop";
import { onEscape, useReturnFocus } from "./keys";
import { LIGHTS, LightSlider } from "./LightSlider";
import { Group, Pill, Tool } from "./tools";

// Loaded when the editor opens, so no other page carries it. It gives the drag and the pinch; the crop box, its
// handles and every limit are ours.
const Cropper = lazy(() => import("react-easy-crop"));

const RATIOS: [string, number | null][] = [["Free", null], ["16:9", 16 / 9], ["4:3", 4 / 3], ["1:1", 1]];
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const KEY_PX = 8;
const EDGE_PX = 16;
const PANEL_PX = 224;

const PHONE = "(max-width: 699px)";
const watchPhone = (tell: () => void) => {
  const query = matchMedia(PHONE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

type Edit = Required<Recipe> & { ratio: number | null; view: View };
const START: Edit = { crop: FULL, rotate: 0, flip: false, adjust: {}, ratio: null, view: REST };

type Props = {
  // The photo the recipe applies to, at its own pixel size.
  src: string;
  width: number;
  height: number;
  recipe?: Recipe;
  // The server is making the image: Done says Saving, and nothing can be changed.
  busy?: boolean;
  error?: string;
  onDone: (recipe: Recipe) => void;
  onCancel: () => void;
};

/**
 * Crop, turn, flip and light for one image. It fills the positioned box it is put in, the image's own place, with its bar
 * under it and its sliders beside it; on a phone it takes the screen. Holds its own edits and saves nothing: Done hands the
 * recipe over.
 */
export function ImageEditor({ src, width, height, recipe = {}, busy = false, error, onDone, onCancel }: Props) {
  const [edit, setEdit] = useState<Edit>(() => ({ ...START, ...recipe }));
  const [tab, setTab] = useState<"crop" | "light">("crop");
  const [light, setLight] = useState<Adjustment>("brightness");
  const [before, setBefore] = useState(false);
  const [moving, setMoving] = useState(false);
  const [stage, setStage] = useState<Size | null>(null);
  const [place, setPlace] = useState<{ side: "right" | "left" | "inside"; nudge: number }>({ side: "right", nudge: 0 });
  const phone = useSyncExternalStore(watchPhone, () => matchMedia(PHONE).matches, () => false);
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const grabbed = useRef<{ box: Box; x: number; y: number } | null>(null);
  const asked = useRef<Partial<View> | null>(null);
  const filter = useId();
  useReturnFocus();
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  // Reads the stage, which side of the image has room for the sliders, and how far the bar must shift to stay in the window.
  useLayoutEffect(() => {
    const measure = () => {
      const { width: w, height: h } = frame.current!.getBoundingClientRect();
      setStage((was) => (was?.w === w && was.h === h ? was : { w, h }));
      const { left, right } = root.current!.getBoundingClientRect();
      const page = document.documentElement.clientWidth;
      const room = PANEL_PX + 2 * EDGE_PX;
      const side = page - right >= room ? "right" : left >= room ? "left" : "inside";
      const nudge = Math.max(EDGE_PX, Math.min(left, page - EDGE_PX - (bar.current?.offsetWidth ?? 0))) - left;
      setPlace((was) => (was.side === side && was.nudge === nudge ? was : { side, nudge }));
    };
    const watch = new ResizeObserver(measure);
    for (const each of [frame.current, bar.current]) if (each) watch.observe(each);
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [phone]);

  // The photo as it stands after the turn, fitted to the stage, and the box over it.
  const sideways = edit.rotate % 180 !== 0;
  const photo: Size = sideways ? { w: height, h: width } : { w: width, h: height };
  const fitted = stage?.w && stage.h ? fit(photo, stage) : null;
  const lies = stage && fitted && photoBox(stage, fitted, edit.view);
  const box = lies && boxOf(lies, edit.crop);
  const bounds = lies && boundsOf(stage, lies);
  // Drawn on whole pixels, so the dim and the box's line meet.
  const [x, y, r, b] = box ? [box.x, box.y, box.x + box.w, box.y + box.h].map(Math.round) : [];

  // A new crop goes back to the whole photo when its box would hang off the stage.
  const shape = (next: Partial<Edit>) => {
    const to = { ...edit, ...next };
    const shown = stage && fitted && boxOf(photoBox(stage, fitted, to.view), to.crop);
    setEdit(shown && !fitsIn({ x: 0, y: 0, ...stage }, shown) ? { ...to, view: REST } : to);
  };
  const setBox = (next: Box) => lies && setEdit({ ...edit, crop: areaOf(lies, next) });
  const turn = () => {
    const crop = turned(edit.crop);
    // The mirror is drawn over the turn, so a flipped photo turns the other way to go clockwise on screen.
    const rotate = ((edit.rotate + (edit.flip ? 270 : 90)) % 360) as Edit["rotate"];
    setEdit({ ...edit, rotate, view: REST, crop: edit.ratio ? snap(crop, { w: photo.h, h: photo.w }, edit.ratio) : crop });
  };

  // A zoom arrives as two calls, the place and then the zoom, and only the two together can be held to the box.
  const ask = (next: Partial<View>) => {
    if (!asked.current) {
      queueMicrotask(() => {
        const want = asked.current;
        asked.current = null;
        if (!stage || !fitted || !box) return;
        const view = settle(stage, fitted, box, { ...edit.view, ...want });
        setEdit((was) => ({ ...was, view, crop: areaOf(photoBox(stage, fitted, view), box) }));
      });
    }
    asked.current = { ...asked.current, ...next };
  };

  const out = recipeOf(edit);
  const changed = Object.keys(out).length > 0;
  const done = () => !busy && onDone(out);

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    onEscape(onCancel)(event);
    if (event.key === "Enter" && !(event.target as Element).closest("button")) {
      event.preventDefault();
      done();
    }
    if (event.key.toLowerCase() === "b" && !event.metaKey && !event.ctrlKey) setBefore(true);
  };
  // The arrows move the box, and with Shift size it from its right and bottom edges.
  const nudgeBox = (event: KeyboardEvent) => {
    const step = ARROWS[event.key];
    if (!step || !box || !bounds) return;
    event.preventDefault();
    const [dx, dy] = step.map((n) => n * KEY_PX);
    setBox(event.shiftKey ? resize(box, dx ? "e" : "s", dx, dy, bounds, edit.ratio) : move(box, dx, dy, bounds));
  };
  const grab = (event: PointerEvent) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    grabbed.current = { box: box!, x: event.clientX, y: event.clientY };
    setMoving(true);
  };
  const drag = (handle: string) => (event: PointerEvent) => {
    const from = grabbed.current;
    if (from && bounds) setBox(resize(from.box, handle, event.clientX - from.x, event.clientY - from.y, bounds, edit.ratio));
  };
  const release = () => {
    grabbed.current = null;
    setMoving(false);
  };

  const { slope, offset, warmth, brightness, saturation } = lightOf(edit.adjust);
  const channels = (gain: number, lift = 0) => (
    <feComponentTransfer>
      <feFuncR type="linear" slope={gain} intercept={lift} />
      <feFuncG type="linear" slope={gain} intercept={lift} />
      <feFuncB type="linear" slope={gain} intercept={lift} />
    </feComponentTransfer>
  );
  // The photo's own box, before the turn, about the stage's middle.
  const own = fitted && (sideways ? { w: fitted.h, h: fitted.w } : fitted);
  const transform = fitted ? `translate(${edit.view.x * fitted.w}px, ${edit.view.y * fitted.h}px) scaleX(${edit.flip ? -1 : 1}) rotate(${edit.rotate}deg) scale(${edit.view.zoom})` : "";
  const photoStyle: CSSProperties = own ? { width: own.w, height: own.h, margin: `${-own.h / 2}px 0 0 ${-own.w / 2}px`, filter: before || !out.adjust ? undefined : `url(#${filter})` } : {};

  const ratios = RATIOS.map(([name, ratio]) => (
    <Tool key={name} label={name} pressed={edit.ratio === ratio} disabled={busy} onPress={() => shape({ ratio, crop: ratio ? snap(edit.crop, photo, ratio) : edit.crop })} />
  ));
  const turns = (
    <>
      <Tool label={<><TurnGlyph />90°</>} name="Turn 90° clockwise" disabled={busy} onPress={turn} />
      <Tool label="Flip" name="Flip left to right" pressed={edit.flip} disabled={busy} onPress={() => shape({ flip: !edit.flip, crop: mirrored(edit.crop), view: { ...edit.view, x: -edit.view.x } })} />
    </>
  );
  const reset = <Tool label="Reset all" disabled={busy || !changed} onPress={() => setEdit(START)} />;
  const cancel = <Tool label="Cancel" className="editor-line" onPress={onCancel} />;
  const finish = busy ? (
    <Tool label={<><span className="editor-dot" data-shape="ring" aria-hidden="true" />Saving</>} disabled className="editor-line editor-state" onPress={() => {}} />
  ) : (
    <Tool label="Done" className="editor-fill" onPress={done} />
  );
  const slider = ([key, label]: [Adjustment, string]) => (
    <LightSlider key={key} label={label} value={edit.adjust[key] ?? 0} onChange={(value) => setEdit({ ...edit, adjust: { ...edit.adjust, [key]: value } })} />
  );
  const problem = error && <p role="alert" className={phone ? "editor-image-error" : "editor-surface editor-image-error"}><ErrorGlyph />{error}</p>;

  return (
    <div
      ref={root}
      className="editor-image"
      role="dialog"
      aria-label="Edit image"
      aria-busy={busy}
      tabIndex={-1}
      data-phone={phone || undefined}
      onKeyDown={keys}
      onKeyUp={(event) => event.key.toLowerCase() === "b" && setBefore(false)}
      onBlur={() => setBefore(false)}
    >
      <svg width="0" height="0" aria-hidden="true">
        <filter id={filter} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
          {channels(slope, offset / 255)}
          <feColorMatrix type="matrix" values={`${warmth[0]} 0 0 0 0 0 ${warmth[1]} 0 0 0 0 0 ${warmth[2]} 0 0 0 0 0 1 0`} />
          <feColorMatrix type="saturate" values={String(saturation)} />
          {channels(brightness)}
        </filter>
      </svg>
      <div className="editor-image-stage" inert={busy}>
        <div ref={frame} className="editor-image-frame">
          {fitted && (
            // eslint-disable-next-line @next/next/no-img-element
            <Suspense fallback={<div className="editor-image-host"><img className="editor-image-photo" src={src} alt="" style={{ ...photoStyle, transform }} /></div>}>
              <Cropper
                image={src}
                crop={{ x: edit.view.x * fitted.w, y: edit.view.y * fitted.h }}
                zoom={edit.view.zoom}
                onCropChange={({ x, y }) => ask({ x: x / fitted.w, y: y / fitted.h })}
                onZoomChange={(zoom) => ask({ zoom })}
                onInteractionStart={() => setMoving(true)}
                onInteractionEnd={() => setMoving(false)}
                transform={transform}
                // Its own crop box is a hidden pixel that never changes size, so it never moves the photo by itself.
                cropSize={{ width: 1, height: 1 }}
                cropperProps={{ tabIndex: -1, "aria-hidden": true }}
                restrictPosition={false}
                disableAutomaticStylesInjection
                classes={{ containerClassName: "editor-image-host", mediaClassName: "editor-image-photo", cropAreaClassName: "editor-image-unused" }}
                style={{ mediaStyle: photoStyle }}
                mediaProps={{ draggable: false }}
                rotation={0}
                aspect={1}
                cropShape="rect"
                showGrid={false}
                minZoom={1}
                maxZoom={MAX_ZOOM}
                zoomSpeed={2}
                // A pinch on a trackpad arrives as a wheel with Ctrl held. A plain scroll is the page's: it is not stopped here.
                onWheelRequest={(event) => event.ctrlKey}
                keyboardStep={1}
              />
            </Suspense>
          )}
          {stage && box && (
            <>
              <div className="editor-image-dim" style={{ clipPath: `path(evenodd, "M0 0H${stage.w}V${stage.h}H0ZM${x} ${y}H${r}V${b}H${x}Z")` }} />
              <div
                className="editor-image-box"
                role="group"
                tabIndex={0}
                aria-label={`Crop, ${Math.round(edit.crop.w * photo.w)} by ${Math.round(edit.crop.h * photo.h)} pixels`}
                data-moving={moving || undefined}
                style={{ left: x, top: y, width: r - x, height: b - y }}
                onKeyDown={nudgeBox}
              >
                {(phone || tab === "crop") &&
                  HANDLES.map((handle) => (
                    <span key={handle} className="editor-image-point" data-at={handle} onPointerDown={grab} onPointerMove={drag(handle)} onPointerUp={release} onPointerCancel={release} />
                  ))}
              </div>
            </>
          )}
        </div>
      </div>
      {phone ? (
        <div className="editor-surface editor-image-sheet">
          {problem}
          <div className="editor-image-row" inert={busy}>{tab === "crop" ? <>{ratios}{turns}</> : LIGHTS.filter(([key]) => key === light).map(slider)}</div>
          <div className="editor-image-row" role="group" aria-label="What to change">
            <Tool label="Crop" pressed={tab === "crop"} onPress={() => setTab("crop")} />
            {LIGHTS.map(([key, label]) => (
              <Tool key={key} label={label} pressed={tab === "light" && light === key} onPress={() => (setTab("light"), setLight(key))} />
            ))}
          </div>
          <div className="editor-image-ends">{cancel}{reset}{finish}</div>
        </div>
      ) : (
        <>
          {tab === "light" && (
            <div className="editor-surface editor-image-panel" role="group" aria-label="Light" data-side={place.side} inert={busy}>
              {LIGHTS.map(slider)}
              <p>Hold B to see before</p>
            </div>
          )}
          <div className="editor-image-dock">
            <div ref={bar} className="editor-image-bar" style={{ transform: `translateX(${place.nudge}px)` }}>
              {problem}
              <Pill label="Image editor" margin={EDGE_PX} end={<>{cancel}{finish}</>}>
                <Group>
                  <Tool label="Crop" pressed={tab === "crop"} onPress={() => setTab("crop")} />
                  <Tool label="Light" pressed={tab === "light"} onPress={() => setTab("light")} />
                </Group>
                {tab === "crop" && <Group>{ratios}</Group>}
                {tab === "crop" && <Group>{turns}</Group>}
                <Group>{reset}</Group>
              </Pill>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
