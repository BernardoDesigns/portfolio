import { COLS, INK, INKED, ROWS } from "./ink";
import { isStill, sharpness, sheet, tint, type Pen } from "./tint";

/** This much of the ink rubbed in counts as the whole print: nobody has to hunt for the last speck. */
export const ENOUGH = 0.9;
const GHOST = 0.14;
const RISE_MS = 700;
const BANDS = 10;

/** How far along the print is, 0 to 1, from the inked cells the brush has passed. */
export const built = (cells: number) => Math.min(1, cells / INKED / ENOUGH);

/**
 * The print as a rubbing: faint at first, inked where a pointer passes over it. When enough of it is in, the rest comes
 * up by itself and `onDone` is called. Colors come from the theme; what was rubbed in is kept through a resize or a theme change.
 */
export function createRubbing(canvas: HTMLCanvasElement, mark: HTMLImageElement, { onBuilt, onDone }: { onBuilt: (part: number) => void; onDone: () => void }) {
  const pen = canvas.getContext("2d")!;
  let [powder, dust]: [HTMLCanvasElement, Pen] = sheet(1, 1);
  let [layer, coat]: [HTMLCanvasElement, Pen] = sheet(1, 1);
  const seen = new Uint8Array(COLS * ROWS);
  let cells = 0;
  let ink: HTMLCanvasElement | null = null;
  let brush: HTMLCanvasElement | null = null;
  let [scale, radius, width, height] = [1, 1, 1, 1];
  let from: { x: number; y: number } | null = null;
  let full = 0;
  let band = 0;
  let done = false;
  let frame = 0;

  /** A soft round pad with grain in it, so its edge breaks up like powder. Only its opacity counts: `draw` colors it. */
  function pad(): HTMLCanvasElement {
    const [canvas, pen] = sheet(radius * 2, radius * 2);
    const dot = (r: number, alpha: number) => {
      pen.globalAlpha = alpha;
      pen.beginPath();
      pen.arc(radius, radius, r, 0, Math.PI * 2);
      pen.fill();
    };
    for (let ring = 1; ring <= 16; ring++) dot(radius * (0.3 + (ring / 16) * 0.68), 0.045);
    for (let speck = 0; speck < radius * 6; speck++) {
      const turn = Math.random() * Math.PI * 2;
      const out = radius * (0.55 + Math.random() * 0.42);
      const size = (0.5 + Math.random() * 1.1) * scale;
      pen.globalAlpha = Math.random() * 0.5;
      pen.fillRect(radius + Math.cos(turn) * out, radius + Math.sin(turn) * out, size, size);
    }
    return canvas;
  }

  function draw() {
    if (!ink) return;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.globalAlpha = GHOST;
    pen.drawImage(ink, 0, 0);
    pen.globalAlpha = 1;
    coat.globalCompositeOperation = "copy";
    coat.drawImage(powder, 0, 0);
    coat.globalCompositeOperation = "source-in";
    coat.drawImage(ink, 0, 0);
    pen.drawImage(layer, 0, 0);
    if (full) {
      pen.globalAlpha = full;
      pen.drawImage(ink, 0, 0);
      pen.globalAlpha = 1;
    }
  }
  const drawSoon = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  };

  function dab(x: number, y: number) {
    dust.drawImage(brush!, x * scale - radius, y * scale - radius);
    // A cell counts once the solid middle of the pad has passed over it.
    const near = (radius / scale) * 0.72;
    const rows = [Math.max(0, Math.floor(((y - near) / height) * ROWS)), Math.min(ROWS - 1, Math.floor(((y + near) / height) * ROWS))];
    const cols = [Math.max(0, Math.floor(((x - near) / width) * COLS)), Math.min(COLS - 1, Math.floor(((x + near) / width) * COLS))];
    for (let row = rows[0]; row <= rows[1]; row++) {
      for (let col = cols[0]; col <= cols[1]; col++) {
        const cell = row * COLS + col;
        if (!INK[cell] || seen[cell]) continue;
        if (Math.hypot(((col + 0.5) / COLS) * width - x, ((row + 0.5) / ROWS) * height - y) >= near) continue;
        seen[cell] = 1;
        cells++;
      }
    }
  }

  function finish() {
    done = true;
    from = null;
    cancelAnimationFrame(frame);
    const began = performance.now();
    const rise = (now: number) => {
      full = isStill() ? 1 : Math.max(0, Math.min(1, (now - began) / RISE_MS));
      draw();
      if (full < 1) frame = requestAnimationFrame(rise);
      else {
        frame = 0;
        onDone();
      }
    };
    frame = requestAnimationFrame(rise);
  }

  function stroke(x: number, y: number) {
    if (done || !ink) return;
    const start = from ?? { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - start.x, y - start.y) / ((radius / scale) * 0.22)));
    for (let i = 1; i <= steps; i++) dab(start.x + ((x - start.x) * i) / steps, start.y + ((y - start.y) * i) / steps);
    from = { x, y };
    onBuilt(built(cells));
    if (built(cells) >= 1) finish();
    else drawSoon();
  }

  return {
    fit() {
      scale = sharpness();
      [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width || !height) return;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const kept = powder;
      [powder, dust] = sheet(canvas.width, canvas.height);
      dust.drawImage(kept, 0, 0, powder.width, powder.height);
      [layer, coat] = sheet(canvas.width, canvas.height);
      radius = Math.round(Math.max(34, width * 0.13) * scale);
      brush = pad();
      ink = tint(mark, canvas.width, canvas.height);
      draw();
    },
    /** The brush's width on the page, for the ring that shows it. */
    size: () => (2 * radius) / scale,
    rub(event: { clientX: number; clientY: number }) {
      const box = canvas.getBoundingClientRect();
      stroke(event.clientX - box.left, event.clientY - box.top);
    },
    /** The pointer came off: the next stroke starts where it lands. */
    lift() {
      from = null;
    },
    /** A key press inks the next band across the print, ten from top to bottom. */
    band() {
      const y = ((band++ % BANDS) + 0.5) * (height / BANDS);
      from = null;
      stroke(0, y);
      stroke(width, y);
      from = null;
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      done = true;
    },
  };
}
export type Rubbing = ReturnType<typeof createRubbing>;
