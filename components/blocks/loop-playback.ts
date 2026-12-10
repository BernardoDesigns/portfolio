/**
 * When a loop video plays. No DOM of its own, so it can be tested without a browser: the component hands it a player
 * and the two signals it watches.
 *
 * - It plays only while at least half the video is in view, and only after the person's first scroll, pointer or key
 *   input. So a loop never starts on load, even one already in view.
 * - It pauses when the video leaves view, and starts again on the way back in.
 * - Paused by the person stays paused, scroll or not, until they press Play.
 */
export interface LoopPlayer {
  play(): void;
  pause(): void;
}

export interface LoopSignals {
  /** Calls back with whether at least half of `el` is in view, now and on every change. Returns a stop function. */
  observe(el: Element, onChange: (inView: boolean) => void): () => void;
  /** Calls back once, on the first scroll, pointer or key input. Returns a stop function. */
  onFirstInput(onInput: () => void): () => void;
}

export interface LoopState {
  playing: boolean;
  pausedByPerson: boolean;
}

export function createLoop(player: LoopPlayer, signals: LoopSignals) {
  let inView = false;
  let interacted = false;
  let pausedByPerson = false;
  /** A Play press plays even under half in view, until the video leaves view. */
  let playPressed = false;
  let state: LoopState = { playing: false, pausedByPerson };
  const listeners = new Set<() => void>();

  const update = () => {
    const playing = interacted && !pausedByPerson && (inView || playPressed);
    if (playing !== state.playing) (playing ? player.play : player.pause).call(player);
    if (playing !== state.playing || pausedByPerson !== state.pausedByPerson) {
      state = { playing, pausedByPerson };
      listeners.forEach((listener) => listener());
    }
  };

  return {
    start(el: Element) {
      const stopObserving = signals.observe(el, (next) => {
        inView = next;
        if (!next) playPressed = false;
        update();
      });
      const stopInput = signals.onFirstInput(() => {
        interacted = true;
        update();
      });
      return () => {
        stopObserving();
        stopInput();
        inView = playPressed = false;
        update();
      };
    },
    /** The toggle button: Pause while playing, Play otherwise. */
    toggle() {
      if (state.playing) {
        pausedByPerson = true;
      } else {
        pausedByPerson = false;
        interacted = playPressed = true;
      }
      update();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState: () => state,
  };
}

export type Loop = ReturnType<typeof createLoop>;

/**
 * The browser's signals: an IntersectionObserver at half, and the first input on the window. `window` is read only
 * when a signal starts (in an effect), never at render, so a server render of a loop is safe.
 */
export const browserSignals = (win?: typeof globalThis): LoopSignals => ({
  observe(el, onChange) {
    const io = new (win ?? globalThis).IntersectionObserver(
      ([entry]) => onChange(entry.isIntersecting && entry.intersectionRatio >= 0.5),
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  },
  onFirstInput(onInput) {
    const listening = new AbortController();
    const handle = () => {
      listening.abort();
      onInput();
    };
    for (const type of ["scroll", "wheel", "touchstart", "pointerdown", "keydown"]) {
      (win ?? globalThis).addEventListener(type, handle, { capture: true, passive: true, signal: listening.signal });
    }
    return () => listening.abort();
  },
});
