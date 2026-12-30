"use client";

import { useGetPuck, usePuck } from "@puckeditor/core";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { HISTORY, HistoryList, type HistoryRow } from "../../components/editor/HistoryList";
import type { CaseStudy } from "../content/schema";
import { clearSteps, newest, readSteps, STEP_CAP, tabStore, writeSteps, type Kept } from "../edit/steps-store";
import { fromEditorData, toEditorData } from "./editor-data";
import { nameStep, STEP_WORDS, stepTime, type StepData } from "./step-names";

/**
 * The session's history (docs/specs/session-history.md). Puck keeps the undo steps; this keeps them through a refresh
 * in the tab's own storage, names and times them, lists them under Page > History, and shows one on the page itself
 * (a look) until Restore or Back to now.
 */

type Entry = { id?: string; state: { data: StepData; ui: { itemSelector?: { index: number; zone?: string } | null } } };
type Note = { at: number; name: string | null };

export type HistoryWiring = {
  /** Page > History is open. */
  open: boolean;
  /** A publish or a delete is running: rows are read, not pressed. */
  busy: boolean;
  onClose: () => void;
  /**
   * A look: `begin` sends a save that was waiting and answers whether the real page is safely stored (no: no look);
   * from then until `end` what the page hands over is nobody's edit and is not saved.
   */
  look: { begin: () => Promise<boolean>; end: () => void };
  /** Steps put back after a refresh are the page as it was, not an edit: between these two nothing is saved. */
  quiet: { begin: () => void; end: () => void };
  /** The draft could not be read, or his own discard or unpublish is reloading the page: no kept steps apply. */
  unreadable: boolean;
};

type Flags = { ready: boolean; opened: number; trimmed: boolean; startedOver: boolean; notKept: boolean; restored: string | null };

/**
 * This hook's own log: each step's time and words, each page's key, and what the list says about the lot. Filled from
 * effects and handlers as steps are made; the flags tell React when they change.
 */
function createLog() {
  let flags: Flags = { ready: false, opened: 0, trimmed: false, startedOver: false, notKept: false, restored: null };
  const heard = new Set<() => void>();
  return {
    notes: new Map<string, Note>(),
    keys: new WeakMap<object, string>(),
    flags: () => flags,
    set(next: Partial<Flags>) {
      if ((Object.keys(next) as (keyof Flags)[]).every((key) => flags[key] === next[key])) return;
      flags = { ...flags, ...next };
      heard.forEach((hear) => hear());
    },
    subscribe(hear: () => void) {
      heard.add(hear);
      return () => void heard.delete(hear);
    },
  };
}

const OPENED = "opened";
const idOf = (entry: Entry | undefined, at: number) => entry?.id ?? (at === 0 ? OPENED : `step-${at}`);
const newId = () => `history-${crypto.randomUUID()}`;
const selectedIn = (entry: Entry) => {
  const at = entry.state.ui?.itemSelector;
  const blocks = entry.state.data.content;
  return at && Array.isArray(blocks) ? ((blocks[at.index] as { props?: { id?: string } } | undefined)?.props?.id ?? null) : null;
};

/** Every object's keys in one order, so two spellings of one page are one text. */
const ordered = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(ordered)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, ordered((value as Record<string, unknown>)[key])]))
      : value;

/**
 * One page, however it is spelled: through the save's own round trip, so a trimmed caption is not a difference, and
 * with its keys in one order, since the stored draft comes back in the schema's.
 */
export function pageKey(slug: string, data: StepData): string {
  try {
    return JSON.stringify(ordered(toEditorData(fromEditorData(slug, data) as CaseStudy)));
  } catch {
    return JSON.stringify(ordered(data));
  }
}

export function useSessionHistory({ slug, canvas, wiring }: { slug: string; canvas: Document | undefined; wiring: HistoryWiring }): { looking: boolean; layer: ReactNode; banner: ReactNode } {
  const { open, busy, onClose, look: guard, quiet, unreadable } = wiring;
  const { dispatch, history } = usePuck();
  const getPuck = useGetPuck();
  const entries = history.histories as Entry[];
  const [log] = useState(createLog);
  const kept = useSyncExternalStore(log.subscribe, log.flags, log.flags);
  // A page's key is worked out once for each page it has seen.
  const keyOf = useCallback(
    (entry: Entry) => {
      const data = entry.state.data;
      let key = log.keys.get(data);
      if (key === undefined) log.keys.set(data, (key = pageKey(slug, data)));
      return key;
    },
    [slug, log],
  );

  // Once Puck has its first step: the steps this tab kept for the study, if the draft just loaded is one of them.
  const loaded = useRef(false);
  const seeded = entries.length > 0;
  useEffect(() => {
    if (!seeded || loaded.current) return;
    loaded.current = true;
    const store = tabStore();
    const now = Date.now();
    const { appState } = getPuck();
    const was = unreadable ? null : readSteps(store, slug);
    if (unreadable) clearSteps(store, slug);
    if (was) {
      const here = pageKey(slug, appState.data as StepData);
      // The newest step that is this page: a refresh made before the last save went out stands a step or two back, and
      // Redo has the rest.
      let at = was.steps.length - 1;
      while (at >= 0 && pageKey(slug, was.steps[at].data as StepData) !== here) at--;
      if (at >= 0) {
        const fit = newest({ ...was, index: at });
        log.notes.clear();
        fit.steps.forEach((step) => log.notes.set(step.id, { at: step.at, name: step.name }));
        quiet.begin();
        history.setHistories(fit.steps.map((step) => ({ id: step.id, state: { ...appState, data: step.data } })));
        if (fit.index !== fit.steps.length - 1) history.setHistoryIndex(fit.index);
        quiet.end();
        return log.set({ ready: true, opened: fit.opened, trimmed: fit.trimmed });
      }
      clearSteps(store, slug);
    }
    log.notes.set(OPENED, { at: now, name: null });
    log.set({ ready: true, opened: now, startedOver: was !== null });
    // Once, when Puck is ready: what is read is the page as it loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seeded]);

  // Each new step gets its time and its words as it is made, and the lot is kept a moment later.
  const latest = useRef({ entries, index: history.index, kept });
  useEffect(() => void (latest.current = { entries, index: history.index, kept }));
  const keep = useCallback(() => {
    const { entries: steps, index, kept: flags } = latest.current;
    if (!flags.ready || steps.length === 0) return;
    const what: Kept = {
      opened: flags.opened,
      trimmed: flags.trimmed,
      index,
      steps: steps.map((entry, at) => {
        const note = log.notes.get(idOf(entry, at));
        return { id: idOf(entry, at), at: note?.at ?? flags.opened, name: note?.name ?? null, data: entry.state.data };
      }),
    };
    const ok = writeSteps(tabStore(), slug, what);
    log.set({ notKept: !ok });
  }, [slug]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!kept.ready) return;
    let fresh = false;
    entries.forEach((entry, at) => {
      const id = idOf(entry, at);
      if (log.notes.has(id)) return;
      fresh = true;
      log.notes.set(id, { at: Date.now(), name: at === 0 ? null : (nameStep(entries[at - 1].state.data, entry.state.data, selectedIn(entry)) ?? null) });
    });
    // The first new step after a start over: the line has been read.
    if (fresh) log.set({ startedOver: false });
    clearTimeout(timer.current);
    timer.current = setTimeout(keep, 300);
  }, [entries, history.index, kept.ready, kept.startedOver, keep]);
  useEffect(() => {
    const flush = () => {
      clearTimeout(timer.current);
      keep();
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [keep]);

  // A look: the page shows a step, and the real page waits here.
  const real = useRef<ReturnType<typeof getPuck>["appState"] | null>(null);
  const [looked, setLooked] = useState<{ id: string; at: number } | null>(null);
  const endLook = useCallback(() => {
    const now = real.current;
    if (!now) return;
    // The page is put back first, while what it hands over is still nobody's edit.
    dispatch({ type: "set", state: { ...now, ui: { ...getPuck().appState.ui, itemSelector: null } }, recordHistory: false });
    real.current = null;
    guard.end();
    setLooked(null);
  }, [dispatch, getPuck, guard]);
  // The list closing by any road (Page, a conflict, a publish's answer) ends the look.
  useLayoutEffect(() => {
    if (!open) {
      endLook();
      log.set({ restored: null });
    }
  }, [open, endLook]);

  const timeOf = (at: number) => stepTime(at === 0 && !kept.trimmed ? kept.opened : (log.notes.get(idOf(entries[at], at))?.at ?? kept.opened));

  // What the wait below reads when it is over: the list may have closed, or a publish begun, while a save went out.
  const stands = useRef({ open, busy });
  // Written before paint, as the close itself is handled: a list closed by focus leaving is known closed at once.
  useLayoutEffect(() => void (stands.current = { open, busy }));
  // The row asked for while a look is still starting. A second press only changes which row it will be: the real page
  // is stored once, by the first, and never from a page that is already a look.
  const asked = useRef<string | null>(null);
  const lookAt = async (pressed: string) => {
    if (busy) return;
    let id = pressed;
    if (!real.current) {
      if (asked.current !== null) return void (asked.current = pressed);
      asked.current = pressed;
      // The real page is stored before anything else is shown. A save that fails or meets a conflict has the floor.
      const clear = await guard.begin();
      id = asked.current ?? pressed;
      asked.current = null;
      if (!clear) return onClose();
      if (!stands.current.open || stands.current.busy) return guard.end();
      real.current = getPuck().appState;
    }
    const now = real.current;
    const steps = getPuck().history.histories as Entry[];
    const at = steps.findIndex((entry, index) => idOf(entry, index) === id);
    if (at < 0) return endLook();
    const step = steps[at];
    dispatch({ type: "set", state: { ...now, data: step.state.data as typeof now.data, ui: { ...getPuck().appState.ui, itemSelector: null } }, recordHistory: false });
    log.set({ restored: null });
    setLooked({ id, at });
  };

  const restore = () => {
    const now = real.current;
    if (!now || !looked) return;
    const time = timeOf(looked.at);
    const { histories, index } = getPuck().history;
    const steps = histories as Entry[];
    const step = steps[looked.at];
    endLook();
    if (!step) return;
    // Steps waiting under Redo stay, and the page he was on goes on top of them first, so Command Z lands on it.
    const stamp = Date.now();
    const made: Entry[] = [];
    if (index < steps.length - 1) {
      made.push({ id: newId(), state: now as Entry["state"] });
      log.notes.set(made[0].id!, { at: stamp, name: STEP_WORDS.other });
    }
    const back: Entry = { id: newId(), state: { ...now, data: step.state.data } as Entry["state"] };
    log.notes.set(back.id!, { at: stamp, name: STEP_WORDS.restored(time) });
    history.setHistories([...steps, ...made, back] as typeof histories);
    log.set({ restored: HISTORY.restored(time) });
  };

  // While looking: the study takes no press, no caret and no drop, and Command Z is nobody's.
  const lookingId = looked?.id ?? null;
  useEffect(() => {
    if (!lookingId) return;
    const main = canvas?.querySelector("main");
    main?.setAttribute("inert", "");
    const mute = (event: KeyboardEvent) => {
      // Escape is Back to now wherever focus is: on the page he pressed, on a device button, in the list. The list stays.
      const out = event.key === "Escape";
      // Puck hears undo by the key's place on the board, so both the letter and the place are muted.
      const undo = (event.metaKey || event.ctrlKey) && (["z", "y"].includes(event.key.toLowerCase()) || ["KeyZ", "KeyY"].includes(event.code));
      if (!out && !undo) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (out && !event.repeat) endLook();
    };
    const windows = [window, canvas?.defaultView].filter((view): view is Window & typeof globalThis => !!view);
    windows.forEach((view) => view.addEventListener("keydown", mute, true));
    return () => {
      main?.removeAttribute("inert");
      windows.forEach((view) => view.removeEventListener("keydown", mute, true));
    };
  }, [lookingId, canvas, endLook]);

  const index = history.index;
  const rows = useMemo(() => {
    if (!open || !kept.ready || entries.length === 0) return { rows: [] as HistoryRow[], count: 0 };
    const time = (at: number) => stepTime(at === 0 && !kept.trimmed ? kept.opened : (log.notes.get(idOf(entries[at], at))?.at ?? kept.opened));
    const base = Math.max(0, index - (STEP_CAP - 1));
    const list: HistoryRow[] = [{ id: idOf(entries[index], index), label: HISTORY.now, time: time(index) }];
    if (index > 0 && !kept.startedOver) {
      // A step that left the page as it was (a selection only) has no row of its own.
      for (let at = index - 1; at > base; at--) {
        if (keyOf(entries[at]) === keyOf(entries[at - 1])) continue;
        list.push({ id: idOf(entries[at], at), label: log.notes.get(idOf(entries[at], at))?.name ?? STEP_WORDS.other, time: time(at) });
      }
      list.push({ id: idOf(entries[base], base), label: base === 0 && !kept.trimmed ? HISTORY.opened(time(base)) : HISTORY.earliest(time(base)) });
    }
    return { rows: list, count: list.length > 1 ? list.length - 1 : 0 };
    // The notes are filled by the effect above, on the same change of steps.
  }, [open, kept.ready, kept.trimmed, kept.opened, kept.startedOver, entries, index, keyOf]);

  // "before Typed in a text block": the first step above the looked-at one that changed the page.
  let before: string | null = null;
  if (looked) {
    for (let at = looked.at + 1; at <= index && before === null; at++) {
      if (keyOf(entries[at]) !== keyOf(entries[at - 1])) before = log.notes.get(idOf(entries[at], at))?.name ?? STEP_WORDS.other;
    }
  }
  const lookingTime = looked ? timeOf(looked.at) : "";

  return {
    looking: looked !== null,
    layer: open ? (
      <HistoryList
        rows={rows.rows}
        count={rows.count}
        looking={lookingId}
        lookingTime={lookingTime}
        restored={kept.restored}
        startedOver={kept.startedOver}
        notKept={kept.notKept}
        disabled={busy}
        onLook={(id) => void lookAt(id)}
        onBack={endLook}
        onRestore={restore}
        onClose={onClose}
      />
    ) : null,
    // Always there and empty until a look: a screen reader hears words that arrive in a region, not a region that
    // arrives with its words.
    banner: (
      <div className={looked ? "editor-surface editor-looking" : undefined} role="status">
        {looked ? HISTORY.looking(lookingTime, before) : null}
      </div>
    ),
  };
}
