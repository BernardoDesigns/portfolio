"use client";

import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import { EmojiPicker } from "@/components/editor/EmojiPicker";
import { LATELY, withLatest, type EmojiGroup } from "@/components/editor/emoji";

// Where this browser keeps the emoji used lately. Not part of the site or of a draft.
export const LATELY_KEY = "editor-emoji-lately";

/** Lately as stored: a list of strings, or nothing when storage is refused or holds something else. */
export function readLately(): string[] {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(LATELY_KEY) ?? "[]");
    // Whatever is there: strings only, none twice, eight at most.
    return Array.isArray(kept) ? [...new Set(kept.filter((one): one is string => typeof one === "string"))].slice(0, LATELY) : [];
  } catch {
    return [];
  }
}

function noteLately(char: string) {
  try {
    window.localStorage.setItem(LATELY_KEY, JSON.stringify(withLatest(readLately(), char)));
  } catch {
    // A browser that refuses storage has no Lately row.
  }
}

/**
 * Puts an emoji at the caret, or in place of the selected words. The editor is not focused: it keeps its own selection
 * while focus is in the layer, and the caret it keeps moves on past what went in, so the next one lands after it.
 */
export function placeEmoji(editor: Editor, char: string) {
  editor.chain().insertContent(char).run();
}

// The list ships with the editor only, and is fetched the first time the layer opens.
let loaded: Promise<EmojiGroup[]> | null = null;
const load = () => (loaded ??= import("../emoji/set.json").then((set) => set.default.groups as EmojiGroup[]));

/** The emoji layer for one text: it loads the list, places each press and keeps Lately. */
export function EmojiLayer({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [groups, setGroups] = useState<EmojiGroup[] | null | "failed">(null);
  // Lately as it was when the layer opened: a row that changed under the pointer would move every cell below it.
  const [lately] = useState(readLately);
  useEffect(() => {
    let on = true;
    load().then(
      (list) => on && setGroups(list),
      () => {
        // The next open asks again.
        loaded = null;
        if (on) setGroups("failed");
      },
    );
    return () => void (on = false);
  }, []);
  return (
    <EmojiPicker
      groups={groups}
      lately={lately}
      onPick={(char) => {
        if (editor.isDestroyed) return;
        placeEmoji(editor, char);
        noteLately(char);
      }}
      onClose={onClose}
    />
  );
}
