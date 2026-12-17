"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { useEffect, useRef, useState } from "react";
import { ImageEditor } from "../../components/editor/ImageEditor";
import type { CaseStudy } from "../content/schema";
import { isEmptyRecipe, type Recipe } from "../media/recipe";
import { isBaseName } from "../media/names";
import { COVER } from "./frames";
import { sameProportions } from "./proportions";

const usePuck = createUsePuck();
type RootProps = CaseStudy["root"]["props"];
type ImageRef = NonNullable<RootProps["cover"]>;
/** What Edit is about: an Image block, by its id, or the study's cover. */
export type EditTarget = { block: string } | "cover";

/**
 * Where an edit of this image starts: the unedited file the editor shows (`base`, public), the file the server bakes
 * from (`source`: the private original when there is one), and the recipe so far. Null when the image can't be edited:
 * none chosen yet, or not one of this study's own files.
 */
export function editStart(slug: string, image: ImageRef | undefined) {
  if (!image?.src) return null;
  const prefix = `/media/${slug}/`;
  const shown = image.src.startsWith(prefix) ? image.src.slice(prefix.length) : "";
  const base = image.edit?.base ?? (isBaseName(shown) ? shown : null);
  if (!base) return null;
  const { crop, rotate, flip, adjust } = image.edit ?? {};
  // Only the steps taken: one left undefined would stand over the editor's own starting value.
  const recipe = Object.fromEntries(Object.entries({ crop, rotate, flip, adjust }).filter(([, value]) => value !== undefined)) as Recipe;
  return { base, source: image.edit?.source ?? image.original ?? base, src: prefix + base, recipe };
}

/** The image Edit is about, as the editor holds it now. */
export function useEditedImage(target: EditTarget | null) {
  return usePuck((s) => {
    if (!target) return undefined;
    if (target === "cover") return (s.appState.data.root.props as RootProps).cover;
    const block = s.appState.data.content.find((item) => item.props.id === target.block);
    return block?.type === "Image" ? (block.props as { image?: ImageRef }).image : undefined;
  });
}

type Box = { top: number; left: number; width: number; height: number };

/**
 * Edit, open: the kit's ImageEditor laid over the image's own place, read once a frame from the canvas (the chrome sits
 * outside Puck's iframe). Done sends the recipe to /api/edit/media/edit; the image takes the new file and keeps the
 * recipe, so Edit opens where it was left. Cancel, or the editor closing for any other reason, drops a save still on its
 * way: its answer lands on nothing.
 */
export function ImageEditLayer({ canvas, slug, target, onClose }: { canvas: Document; slug: string; target: EditTarget; onClose: () => void }) {
  const getPuck = useGetPuck();
  const dispatch = usePuck((s) => s.dispatch);
  const image = useEditedImage(target);
  const shaped = usePuck((s) => target !== "cover" && (s.appState.data.content.find((item) => item.props.id === target.block)?.props as { shape?: number } | undefined)?.shape !== undefined);
  // Fixed when Edit opens: a save landing mid-edit doesn't move what the editor started from.
  const [start] = useState(() => editStart(slug, image));
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);

  // The unedited file's own size, which the crop is measured against.
  useEffect(() => {
    if (!start) return;
    const photo = new Image();
    photo.onload = () => setSize({ width: photo.naturalWidth, height: photo.naturalHeight });
    photo.onerror = () => setError("The image couldn't be loaded. Replace it, then edit it.");
    photo.src = start.src;
  }, [start]);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const element = target === "cover" ? canvas.querySelector(COVER) : canvas.querySelector(".editor-frame")?.parentElement?.querySelector("img");
      const host = canvas.defaultView?.frameElement as HTMLElement | null | undefined;
      const at = host?.getBoundingClientRect();
      const [left, top] = at ? [at.left + host!.clientLeft, at.top + host!.clientTop] : [0, 0];
      const rect = element?.getBoundingClientRect();
      const next = rect ? { top: rect.top + top, left: rect.left + left, width: rect.width, height: rect.height } : null;
      setBox((last) => (last && next && last.top === next.top && last.left === next.left && last.width === next.width && last.height === next.height ? last : next));
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(frame);
  }, [canvas, target]);

  if (!start) return null;

  const write = (next: ImageRef) => {
    const { appState } = getPuck();
    if (target === "cover") {
      const props: RootProps = { ...(appState.data.root.props as RootProps), cover: next };
      return dispatch({ type: "replaceRoot", root: { props } });
    }
    const at = getPuck().getSelectorForId(target.block);
    const block = appState.data.content.find((item) => item.props.id === target.block);
    if (!at || !block) return;
    // A box shape set by the corner points was cut for the old picture: a picture of other proportions (a new crop) would
    // be cropped a second time by it, as if the crop hadn't taken. It goes in the same write, so one undo brings both back.
    const props: typeof block.props = { ...block.props, image: next };
    if (!sameProportions((block.props as { image?: ImageRef }).image, next)) delete props.shape;
    dispatch({ type: "replace", destinationIndex: at.index, destinationZone: at.zone, data: { ...block, props } });
  };

  const done = async (recipe: Recipe) => {
    // Nothing changed and nothing was changed before: no file to make.
    if (isEmptyRecipe(recipe) && !image?.edit) return onClose();
    setBusy(true);
    setError(undefined);
    const response = await fetch("/api/edit/media/edit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, source: start.source, recipe }),
    }).catch(() => null);
    const made = (await response?.json().catch(() => null)) as { src?: string; width?: number; height?: number; error?: string } | null;
    if (gone.current) return;
    if (!response?.ok || !made?.src || !made.width || !made.height) {
      setBusy(false);
      return setError(made?.error ?? "The edit didn't save. Check the connection, then press Done again.");
    }
    // The image as it is now (its alt text may have changed meanwhile), with the new file and the recipe that made it.
    const now = imageNow(getPuck, target) ?? image!;
    const edit = isEmptyRecipe(recipe) ? undefined : { ...recipe, source: start.source, base: start.base };
    write({ ...now, src: made.src, width: made.width, height: made.height, edit });
    onClose();
  };

  if (!box || !size) return null;
  // In a box of another shape (the block's corner points) the whole photo would sit small between bands: the editor takes
  // the photo's own height at the box's width instead, from the same top.
  const height = shaped ? (box.width * size.height) / size.width : box.height;
  return (
    <div
      style={{ position: "fixed", zIndex: 49, top: box.top, left: box.left, width: box.width, height }}
      // A two-finger scroll over the editor scrolls the page under it, as anywhere else; the editor follows its image.
      // A pinch (ctrlKey) is the editor's zoom.
      onWheel={(event) => void (!event.ctrlKey && canvas.defaultView?.scrollBy(event.deltaX, event.deltaY))}
    >
      <ImageEditor src={start.src} width={size.width} height={size.height} recipe={start.recipe} busy={busy} error={error} onDone={done} onCancel={onClose} />
    </div>
  );
}

/** The edited image read fresh from the editor, not from this render. */
function imageNow(getPuck: ReturnType<typeof useGetPuck>, target: EditTarget): ImageRef | undefined {
  const { data } = getPuck().appState;
  if (target === "cover") return (data.root.props as RootProps).cover;
  const block = data.content.find((item) => item.props.id === target.block);
  return (block?.props as { image?: ImageRef } | undefined)?.image;
}
