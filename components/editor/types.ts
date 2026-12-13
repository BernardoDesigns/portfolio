// The editor kit's shared types. FloatingBar re-exports each one under the same name, so what lib/ imports from it still
// compiles while the old bar waits to be deleted.

export type BarMode = "page" | "text" | "image" | "block";
export type SaveStatus = "saved" | "saving" | "unpublished" | "live" | "error";
export type Device = "phone" | "tablet" | "desktop";
export type Mark = "h2" | "h3" | "bold" | "italic" | "link" | "list" | "quote" | "clear";
export type BarAction =
  | Mark
  | Device
  | "undo" | "redo" | "retry" | "publish" | "page"
  | "replace" | "alt" | "caption" | "settings" | "up" | "down" | "duplicate" | "delete"
  // Sent by Esc while `pickerOpen` is set: close the block picker.
  | "picker";

// The props of the tools of a selected element, which the bar's modes and the pointer menu share.
export type ElementToolsProps = {
  mode: Exclude<BarMode, "page">;
  onAction: (action: BarAction) => void;
  marks?: Mark[];
  activeMarks?: Mark[];
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  // Image and block controls that are disabled: replace, alt, caption, settings.
  disabled?: BarAction[];
};
