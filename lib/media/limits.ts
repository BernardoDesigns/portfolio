/** The upload cap, on what the person picks. Decimal MB, as Finder and Explorer show file sizes. Shared with the editor. */
export const MAX_UPLOAD_BYTES = 8_000_000;
export const tooBigMessage = (bytes: number) => `That file is ${(bytes / 1e6).toFixed(1)} MB. Images can be up to 8 MB.`;
