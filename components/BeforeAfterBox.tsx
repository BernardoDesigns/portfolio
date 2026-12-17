"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { shapeProps } from "./blocks/Picture";
import { GripGlyph } from "./icons";

/** Left and Right move 5, Page Up and Page Down 25. Home and End go to the ends. */
const STEP: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5, PageDown: -25, PageUp: 25 };

const spoken = (value: number) =>
  value === 0 ? "After only" : value === 100 ? "Before only" : `Before ${value} percent, after ${100 - value} percent`;

/**
 * The box and its slider. The server render opens at `start` through a class. Once the slider moves, the position is
 * carried by one custom property on the box, set here. A box given a shape carries that as another.
 */
export function BeforeAfterBox({ start, shape, children }: { start: number; shape?: number; children: ReactNode }) {
  const [value, setValue] = useState(start);
  const box = useRef<HTMLDivElement>(null);

  const move = (next: number) => {
    setValue(next);
    box.current?.style.setProperty("--ba-pos", String(next));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const target = event.key === "Home" ? 0 : event.key === "End" ? 100 : event.key in STEP ? value + STEP[event.key] : null;
    if (target === null) return;
    event.preventDefault();
    move(Math.min(100, Math.max(0, target)));
  };

  // Capture keeps the grabbing cursor and the drag going when the pointer leaves the box, until release.
  const onPointerDown = (event: PointerEvent<HTMLInputElement>) => event.currentTarget.setPointerCapture(event.pointerId);

  return (
    <div ref={box} className={`ba-box ba-p${start}`} data-resize-height="" {...shapeProps(shape)}>
      {children}
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        aria-label="Before and after"
        aria-valuetext={spoken(value)}
        onChange={(event) => move(Number(event.target.value))}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
      />
      <span className="ba-handle" aria-hidden="true">
        <span className="ba-line" />
        <span className="ba-grip">
          <GripGlyph />
        </span>
      </span>
    </div>
  );
}
