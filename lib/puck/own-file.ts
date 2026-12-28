/**
 * A file as this window's own File. One dropped on the canvas, or picked from an input drawn in it, belongs to the
 * canvas's window (an iframe), and to this window's code it is no File or Blob at all: `file instanceof Blob` is false.
 * The store's upload client decides by that test what to send, so for such a file it sent the words "[object File]"
 * in place of the picture, and the server then said it was no image (Bernardo, Dec 28, 2026: every PNG and GIF dropped
 * on a slide show was refused on the live site). The browser itself knows a Blob from any window, so wrapping it keeps
 * its bytes, name, type and date.
 */
export function ownFile(file: File, make: typeof File = File): File {
  const given: Blob & { name: string; lastModified: number } = file;
  if (given instanceof make) return given;
  return new make([given], given.name, { type: given.type, lastModified: given.lastModified });
}
