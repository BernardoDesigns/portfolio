"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { onEscape, useReturnFocus } from "./keys";

type Props = {
  // As in "Video block · Settings".
  title: string;
  onClose: () => void;
  // The fields. They hold their own values: the popover keeps no state.
  children: ReactNode;
};

// The settings popover, anchored under the bar. Focus lands on the first field and Esc closes it.
export function SettingsPopover({ title, onClose, children }: Props) {
  const heading = useId();
  const box = useRef<HTMLDivElement>(null);
  useReturnFocus();
  useEffect(() => box.current!.querySelector<HTMLElement>("input, select, textarea, button")?.focus(), []);

  return (
    <div ref={box} role="dialog" aria-labelledby={heading} className="editor-surface editor-layer editor-popover" tabIndex={-1} onKeyDown={onEscape(onClose)}>
      <h2 id={heading}>{title}</h2>
      {children}
    </div>
  );
}
