export type Pen = CanvasRenderingContext2D;

export function sheet(width: number, height: number): [HTMLCanvasElement, Pen] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return [canvas, canvas.getContext("2d")!];
}

/** Device pixels per CSS pixel, 2 at most: past that the canvas costs more than the eye gets. */
export const sharpness = () => Math.min(2, window.devicePixelRatio || 1);

export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The mark in the theme's type color, at the size it is drawn. */
export function tint(mark: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  const [canvas, pen] = sheet(width, height);
  pen.drawImage(mark, 0, 0, canvas.width, canvas.height);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = getComputedStyle(document.documentElement).color;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function loadMark(): Promise<HTMLImageElement> {
  const mark = new Image();
  mark.src = "/fingerprint-mark.webp";
  await mark.decode();
  return mark;
}
