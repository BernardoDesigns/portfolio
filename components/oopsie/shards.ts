import { hasInk, RATIO } from "./ink";
import { isStill, sharpness, sheet, tint } from "./tint";

type Spot = { x: number; y: number };
export type Box = Spot & { width: number; height: number };
type Shard = { col: number; row: number; home: Spot; there: Spot; x: number; y: number; vx: number; vy: number; wait: number };
/** Where the print stands in the canvas, and the box the word is gathered into, in CSS pixels. */
export type Place = { print: Spot & { height: number }; word?: Box };

const FRAME_MS = 1000 / 60;
/** At most this many steps are made up after a slow frame, so a sleeping tab doesn't wake to a jump. */
const CATCH_UP = 4;
const PULL = 0.045;
const DRAG = 0.8;
const PUSH = 9;
const SMEAR = 0.35;
/** How far a press travels per frame as the word gathers, in px. */
const SPREAD = 26;
const NOWHERE = -1e4;

/** Whole steps to run for this frame: always one, and never fewer. A frame's own clock can read earlier than the press that asked for it. */
export const stepsFor = (elapsed: number) => Math.max(1, Math.min(CATCH_UP, Math.round(elapsed / FRAME_MS) || 1));

/**
 * The print cut into small squares of itself. Each has a home, flees the pointer and comes back, and left alone the
 * print is whole again, drawn as one picture. `gather` calls the same squares into a word. Nothing runs until a pointer or a press wakes it.
 */
export function createShards(canvas: HTMLCanvasElement, mark: HTMLImageElement, { place, word, rest }: { place: () => Place; word?: string; rest: number }) {
  const pen = canvas.getContext("2d")!;
  const pointer = { x: NOWHERE, y: NOWHERE, vx: 0, vy: 0 };
  let shards: Shard[] = [];
  let ink: HTMLCanvasElement | null = null;
  let corner = { x: 0, y: 0 };
  let [scale, cell, reach] = [1, 1, 0];
  let gathered = false;
  let mix = 0;
  let frame = 0;
  let last = 0;

  /** The places inside the word's letters, column by column, one per square. */
  function letters(text: string, box: Box): Spot[] {
    const [page, type] = sheet(canvas.clientWidth, canvas.clientHeight);
    const face = getComputedStyle(document.documentElement).getPropertyValue("--font-anton") || "sans-serif";
    type.font = `100px ${face}`;
    const probe = type.measureText(text);
    const size = Math.min(box.width / probe.width, box.height / (probe.actualBoundingBoxAscent + probe.actualBoundingBoxDescent)) * 100;
    type.font = `${size}px ${face}`;
    const line = type.measureText(text);
    type.fillText(text, box.x + (box.width - line.width) / 2, box.y + (box.height + line.actualBoundingBoxAscent - line.actualBoundingBoxDescent) / 2);
    const { data, width, height } = type.getImageData(0, 0, page.width, page.height);
    const step = cell / scale;
    const spots: Spot[] = [];
    for (let x = 0; x + step / 2 < width; x += step) {
      for (let y = 0; y + step / 2 < height; y += step) {
        if (data[(Math.floor(y + step / 2) * width + Math.floor(x + step / 2)) * 4 + 3] > 127) spots.push({ x, y });
      }
    }
    return spots;
  }

  const goal = (shard: Shard) => (gathered ? shard.there : shard.home);
  const settle = () => {
    for (const shard of shards) Object.assign(shard, goal(shard), { vx: 0, vy: 0, wait: 0 });
    mix = gathered ? 1 : 0;
  };

  function draw(whole: boolean) {
    if (!ink) return;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    if (whole && !gathered) {
      pen.globalAlpha = rest;
      pen.drawImage(ink, corner.x, corner.y);
      return;
    }
    for (const shard of shards) {
      const away = Math.hypot(shard.x - shard.home.x, shard.y - shard.home.y);
      pen.globalAlpha = Math.min(1, rest + (1 - rest) * mix + (1 - mix) * Math.min(0.45, away / 60));
      pen.drawImage(ink, shard.col, shard.row, cell, cell, shard.x * scale, shard.y * scale, cell, cell);
    }
  }

  function step(): boolean {
    const aim = gathered ? 1 : 0;
    let moving = Math.abs(aim - mix) > 0.01;
    mix = moving ? mix + (aim - mix) * 0.12 : aim;
    for (const shard of shards) {
      if (shard.wait > 0) {
        shard.wait--;
        moving = true;
        continue;
      }
      const to = goal(shard);
      shard.vx += (to.x - shard.x) * PULL;
      shard.vy += (to.y - shard.y) * PULL;
      const [dx, dy] = [shard.x - pointer.x, shard.y - pointer.y];
      const distance = Math.hypot(dx, dy);
      if (distance < reach) {
        const force = (1 - distance / reach) ** 2;
        shard.vx += (dx / (distance || 1)) * force * PUSH + pointer.vx * force * SMEAR;
        shard.vy += (dy / (distance || 1)) * force * PUSH + pointer.vy * force * SMEAR;
      }
      shard.vx *= DRAG;
      shard.vy *= DRAG;
      shard.x += shard.vx;
      shard.y += shard.vy;
      if (Math.abs(shard.vx) + Math.abs(shard.vy) > 0.03 || Math.abs(to.x - shard.x) + Math.abs(to.y - shard.y) > 0.3) moving = true;
      else [shard.x, shard.y] = [to.x, to.y];
    }
    pointer.vx *= DRAG;
    pointer.vy *= DRAG;
    return moving;
  }

  function run(now: number) {
    let moving = true;
    for (let steps = stepsFor(now - last); steps > 0; steps--) moving = step();
    last = now;
    draw(!moving);
    frame = moving ? requestAnimationFrame(run) : 0;
  }
  const wake = () => {
    if (frame || !shards.length) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
  const at = (event: { clientX: number; clientY: number }) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  return {
    /** Cuts the print afresh for the canvas's size and the theme. */
    fit() {
      scale = sharpness();
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width || !height) return;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const { print, word: box } = place();
      const tall = Math.round(print.height * scale);
      const wide = Math.round(tall * RATIO);
      if (wide < 1) return;
      corner = { x: Math.round(print.x * scale), y: Math.round(print.y * scale) };
      ink = tint(mark, wide, tall);
      cell = Math.max(Math.round(5 * scale), Math.round(tall / 100));
      reach = Math.max(56, Math.min(110, width * 0.09));
      shards = [];
      const probes = [0.05, 0.5, 0.95];
      for (let col = 0; col < wide; col += cell) {
        for (let row = 0; row < tall; row += cell) {
          if (!probes.some((p) => probes.some((q) => hasInk((col + p * cell) / wide, (row + q * cell) / tall)))) continue;
          const home = { x: (corner.x + col) / scale, y: (corner.y + row) / scale };
          shards.push({ col, row, home, there: home, ...home, vx: 0, vy: 0, wait: 0 });
        }
      }
      if (word && box) {
        const spots = letters(word, box);
        shards.forEach((shard, i) => (shard.there = spots[Math.floor((i * spots.length) / shards.length)] ?? shard.home));
      }
      settle();
      draw(true);
    },
    move(event: { clientX: number; clientY: number }) {
      if (isStill()) return;
      const { x, y } = at(event);
      if (pointer.x !== NOWHERE) {
        pointer.vx = Math.max(-40, Math.min(40, x - pointer.x));
        pointer.vy = Math.max(-40, Math.min(40, y - pointer.y));
      }
      [pointer.x, pointer.y] = [x, y];
      wake();
    },
    leave() {
      [pointer.x, pointer.y] = [NOWHERE, NOWHERE];
      wake();
    },
    /** The word, or the print again. It spreads from the press, or from the middle for a key. */
    gather(next: boolean, press?: { clientX: number; clientY: number }) {
      gathered = next;
      if (isStill()) {
        settle();
        draw(true);
        return;
      }
      const from = press ? at(press) : { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
      for (const shard of shards) shard.wait = Math.round(Math.hypot(shard.x - from.x, shard.y - from.y) / SPREAD);
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      shards = [];
    },
  };
}
export type Shards = ReturnType<typeof createShards>;
