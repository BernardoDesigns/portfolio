import { describe, expect, it, vi } from "vitest";
import { browserSignals, createLoop, type LoopSignals } from "../../../components/blocks/loop-playback";

/** Hand-driven signals: the test says when the video is in view and when the person first scrolls, points or types. */
function setup() {
  let setInView: (inView: boolean) => void = () => {};
  let input: () => void = () => {};
  const signals: LoopSignals = {
    observe: (_el, onChange) => ((setInView = onChange), () => {}),
    onFirstInput: (onInput) => ((input = onInput), () => {}),
  };
  const player = { play: vi.fn(), pause: vi.fn() };
  const loop = createLoop(player, signals);
  const stop = loop.start({} as Element);
  return { loop, player, stop, inView: (v: boolean) => setInView(v), input: () => input() };
}

describe("when a loop video plays", () => {
  it("never calls play() before an intersection, whatever the input", () => {
    const { player, input, inView, loop } = setup();
    input();
    inView(false);
    expect(player.play).not.toHaveBeenCalled();
    expect(loop.getState().playing).toBe(false);
  });

  it("in view on load: waits for the first input, then plays", () => {
    const { player, input, inView } = setup();
    inView(true);
    expect(player.play).not.toHaveBeenCalled();
    input();
    expect(player.play).toHaveBeenCalledTimes(1);
  });

  it("below the fold: plays once half of it scrolls in, pauses when it leaves, plays again on the way back", () => {
    const { player, input, inView, loop } = setup();
    input(); // the scroll that brings it in
    inView(true);
    expect(player.play).toHaveBeenCalledTimes(1);
    inView(false);
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(loop.getState()).toEqual({ playing: false, pausedByPerson: false });
    inView(true);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it("paused by the person stays paused on scroll back in, until they press Play", () => {
    const { player, input, inView, loop } = setup();
    input();
    inView(true);
    loop.toggle();
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(loop.getState()).toEqual({ playing: false, pausedByPerson: true });
    inView(false);
    inView(true);
    expect(player.play).toHaveBeenCalledTimes(1);
    loop.toggle();
    expect(player.play).toHaveBeenCalledTimes(2);
    expect(loop.getState()).toEqual({ playing: true, pausedByPerson: false });
  });

  it("a Play press counts as input and plays even under half in view, until the video leaves", () => {
    const { player, inView, loop } = setup();
    loop.toggle();
    expect(player.play).toHaveBeenCalledTimes(1);
    inView(false);
    expect(player.pause).toHaveBeenCalledTimes(1);
    inView(true);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it("stopping (unmount, or reduced motion switching on) pauses a playing loop", () => {
    const { player, input, inView, stop } = setup();
    input();
    inView(true);
    stop();
    expect(player.pause).toHaveBeenCalledTimes(1);
  });
});

describe("the browser signals", () => {
  it("observe at half: in view only when at least half of it intersects", () => {
    const seen: boolean[] = [];
    let fire: (entry: Partial<IntersectionObserverEntry>) => void = () => {};
    let options: IntersectionObserverInit | undefined;
    const disconnect = vi.fn();
    class FakeIO {
      constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void, init?: IntersectionObserverInit) {
        fire = (entry) => cb([entry]);
        options = init;
      }
      observe() {}
      disconnect = disconnect;
    }
    const win = { IntersectionObserver: FakeIO } as unknown as typeof globalThis;
    const stop = browserSignals(win).observe({} as Element, (v) => seen.push(v));
    fire({ isIntersecting: true, intersectionRatio: 0.3 });
    fire({ isIntersecting: true, intersectionRatio: 0.5 });
    fire({ isIntersecting: false, intersectionRatio: 0 });
    expect(options?.threshold).toBe(0.5);
    expect(seen).toEqual([false, true, false]);
    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it.each(["scroll", "wheel", "touchstart", "pointerdown", "keydown"])("the first %s counts as input, once", (type) => {
    const win = new EventTarget() as unknown as typeof globalThis;
    const onInput = vi.fn();
    browserSignals(win).onFirstInput(onInput);
    win.dispatchEvent(new Event(type));
    win.dispatchEvent(new Event("keydown"));
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it("a mouse move alone doesn't count", () => {
    const win = new EventTarget() as unknown as typeof globalThis;
    const onInput = vi.fn();
    browserSignals(win).onFirstInput(onInput);
    win.dispatchEvent(new Event("pointermove"));
    expect(onInput).not.toHaveBeenCalled();
  });
});
