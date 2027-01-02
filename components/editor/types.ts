// The editor kit's shared types, which lib/ imports.

export type BarMode = "page" | "text" | "image" | "block";
export type SaveStatus = "saved" | "saving" | "unpublished" | "live" | "error";
// What last failed and waits for a retry: a publish, or a draft's save.
export type Failed = "publish" | "save";
export type Device = "phone" | "tablet" | "desktop";
export type Mark = "h2" | "h3" | "bold" | "italic" | "underline" | "link" | "list" | "quote" | "clear";
export type BarAction =
  | Mark
  | Device
  | "undo" | "redo" | "retry" | "publish" | "page"
  // The emoji tool beside Link: opens and closes its layer. No mark: it sets nothing on the text.
  | "emoji"
  | "replace" | "edit" | "alt" | "settings" | "up" | "down" | "duplicate" | "delete"
  // Sent by Esc while `pickerOpen` is set: close the block picker.
  | "picker";

// The props of the tools of a selected element, which the pointer menu and the shared tools use.
export type ElementToolsProps = {
  mode: Exclude<BarMode, "page">;
  onAction: (action: BarAction) => void;
  marks?: Mark[];
  activeMarks?: Mark[];
  // Whether the emoji layer is open. The emoji tool rides with Link, with a mouse only (docs/specs/emoji-picker.md).
  emojiOpen?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  // Image and block controls that are disabled: replace, edit, alt, settings.
  disabled?: BarAction[];
  // Tools this element has no use for, left out whole: a block with nothing to set passes ["settings"], and its tools then
  // open with the arrows. Read in block mode.
  without?: BarAction[];
  // An element that keeps its place (the case study cover): image tools are Replace image, Edit and Alt text, with no
  // Caption and no up, down, Duplicate or Delete.
  fixed?: boolean;
  // The image element has no picture yet (a new image block, a study with no cover): the first image tool reads "Upload
  // image". With a picture it reads "Replace image" (Bernardo, Dec 24, 2026). Read in image mode.
  noImage?: boolean;
  // Several blocks are picked (shift click), this many: the one tool is Duplicate, for all of them, in any mode.
  several?: number;
};
