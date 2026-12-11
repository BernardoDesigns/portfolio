"use client";

import { Puck, usePuck } from "@puckeditor/core";
import type { ReactNode } from "react";
import { FloatingBar, type BarAction, type BarMode, type SaveStatus } from "../../components/editor/FloatingBar";
import { deviceOf, VIEWPORTS } from "../edit/bar-state";

type Props = {
  status: SaveStatus;
  publishing: boolean;
  onPublish: () => void;
  onRetry: () => void;
  /** Esc in page mode: leave edit mode, the way Cmd/Ctrl+Shift+E does. */
  onExit: () => void;
  /** The Page button's layer. */
  pageOpen: boolean;
  onPage: () => void;
  /** The one layer under the bar, if any, given whether the bar is in page mode. */
  layer: (pageMode: boolean) => ReactNode;
};

const ROOT_ZONE = "root:default-zone";

/**
 * Everything inside <Puck>: the one bar and the canvas. The bar sits outside the iframe, so its state comes from
 * Puck's store (usePuck), which both sides share. Its wrapper cancels mousedown, so a press on a control leaves the
 * canvas selection where it was.
 */
export function Chrome({ status, publishing, onPublish, onRetry, onExit, pageOpen, onPage, layer }: Props) {
  const { appState, dispatch, history, selectedItem, getSelectorForId } = usePuck();
  const width = appState.ui.viewports.current.width;
  const selector = selectedItem ? getSelectorForId(selectedItem.props.id) : undefined;
  const last = selector?.zone === ROOT_ZONE ? appState.data.content.length - 1 : Infinity;
  const mode: BarMode = selector ? (selectedItem?.type === "Image" ? "image" : "block") : "page";

  /** As Puck's own canvas does it: a deselect is not a step in history. */
  const deselect = () => dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });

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
    if (!selector) return;
    const { index, zone } = selector;
    if (action === "up" && index > 0) dispatch({ type: "move", sourceIndex: index, sourceZone: zone, destinationIndex: index - 1, destinationZone: zone });
    if (action === "down" && index < last) dispatch({ type: "move", sourceIndex: index, sourceZone: zone, destinationIndex: index + 1, destinationZone: zone });
    if (action === "duplicate") dispatch({ type: "duplicate", sourceIndex: index, sourceZone: zone });
    if (action === "delete") dispatch({ type: "remove", index, zone });
    // Replace, alt text, caption, settings and the size presets wait for part 2: a press does nothing yet.
  };

  return (
    <>
      <div onMouseDown={(event) => event.preventDefault()}>
        <FloatingBar
          mode={mode}
          onAction={onAction}
          onDone={deselect}
          onExit={onExit}
          status={status}
          publishing={publishing}
          device={deviceOf(width)}
          canUndo={history.hasPast}
          canRedo={history.hasFuture}
          canMoveUp={(selector?.index ?? 0) > 0}
          canMoveDown={(selector?.index ?? 0) < last}
          pageOpen={mode === "page" && pageOpen}
        >
          {layer(mode === "page")}
        </FloatingBar>
      </div>
      {/* Puck's own canvas applies the viewport; composed, the preview takes the width from here. */}
      <div style={{ width, maxWidth: "100%", marginInline: "auto", height: "100dvh" }}>
        <Puck.Preview />
      </div>
    </>
  );
}
