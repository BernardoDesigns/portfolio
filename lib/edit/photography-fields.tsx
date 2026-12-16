"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BlockFrame } from "@/components/editor/BlockFrame";
import { FitHeadline } from "@/components/FitHeadline";
import type { Placement } from "../content/layout";
import type { PhotographyChange } from "../stores/types";
import { useHomeEdit } from "./home-editing";
import { PlainField } from "./sentence-field";

/** Saves one of the photography page's fields into its draft. */
function usePhotographyEdit() {
  const edit = useHomeEdit();
  return async (photography: PhotographyChange) =>
    (await edit({ photography })) !== null;
}

/** The page's h1 on /edit/photography, typed in place. Empty shows the page's own word on the site. */
export function PhotographyHeading({ initial }: { initial: string }) {
  const save = usePhotographyEdit();
  return (
    <FitHeadline className="slab slab-heading">
      <PlainField
        as="span"
        initial={initial}
        label="Photography heading"
        save={(heading) => save({ heading })}
      />
    </FitHeadline>
  );
}

/** The line under the heading, typed in place. Empty hides it on the site. */
export function PhotographySentence({ initial }: { initial: string }) {
  const save = usePhotographyEdit();
  return (
    <PlainField
      initial={initial}
      label="Photography sentence"
      save={(sentence) => save({ sentence })}
    />
  );
}

/**
 * The photo block in its frame: a click selects it, either edge drags it across the 12 columns, and a press anywhere
 * else lets go. Each resize saves into the draft; one that isn't kept goes back to the columns it had.
 */
export function PhotosFrame({
  initial,
  children,
}: {
  initial: Placement;
  children: ReactNode;
}) {
  const save = usePhotographyEdit();
  const [columns, setColumns] = useState(initial);
  const [selected, setSelected] = useState(false);
  useEffect(() => {
    if (!selected) return;
    const press = (event: PointerEvent) => {
      // The frame is the photo block's own child (the stylesheet places it there), so it is found, not wrapped.
      if (!(event.target as Element).closest?.(".photo-block > .editor-block"))
        setSelected(false);
    };
    document.addEventListener("pointerdown", press);
    return () => document.removeEventListener("pointerdown", press);
  }, [selected]);
  return (
    <BlockFrame
      movable={false}
      label="Photos"
      {...columns}
      selected={selected}
      onSelect={() => setSelected(true)}
      onDeselect={() => setSelected(false)}
      onResize={async (placement) => {
        const before = columns;
        setColumns(placement);
        if (!(await save({ placement }))) setColumns(before);
      }}
    >
      {children}
    </BlockFrame>
  );
}
