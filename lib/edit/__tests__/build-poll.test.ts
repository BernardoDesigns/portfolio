import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pollBuild, type BuildLine } from "../build-poll";
import type { BuildState } from "../../stores/types";

/** A tab that can be hidden and shown. */
function tab() {
  const target = new EventTarget();
  const page = Object.assign(target, { hidden: false });
  const set = (hidden: boolean) => {
    page.hidden = hidden;
    target.dispatchEvent(new Event("visibilitychange"));
  };
  return { page: page as unknown as Document, hide: () => set(true), show: () => set(false) };
}

/** Answers in order, then keeps giving the last one. */
function answers(...states: (BuildState | Error)[]) {
  return vi.fn(async () => {
    const next = states.length > 1 ? states.shift()! : states[0];
    if (next instanceof Error) throw next;
    return next;
  });
}

describe("pollBuild", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("asks every 5 s until the build is live, then stops", async () => {
    const check = answers("building", "building", "live");
    const shown: BuildLine[] = [];
    pollBuild(check, (line) => shown.push(line), tab().page);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_001);
    expect(check).toHaveBeenCalledTimes(3);
    expect(shown).toEqual(["live"]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it("says a failed build in words", async () => {
    const shown: BuildLine[] = [];
    pollBuild(answers("failed"), (line) => shown.push(line), tab().page);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(shown).toEqual(["failed"]);
  });

  it("gives up after 5 minutes of building", async () => {
    const check = answers("building");
    const shown: BuildLine[] = [];
    pollBuild(check, (line) => shown.push(line), tab().page);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(shown).toEqual(["slow"]);
    expect(check).toHaveBeenCalledTimes(60);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(check).toHaveBeenCalledTimes(60);
  });

  it("doesn't ask while the tab is hidden, and asks at once when it's shown", async () => {
    const check = answers("building", "live");
    const shown: BuildLine[] = [];
    const { page, hide, show } = tab();
    pollBuild(check, (line) => shown.push(line), page);
    hide();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(check).not.toHaveBeenCalled();
    show();
    await vi.advanceTimersByTimeAsync(0);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(shown).toEqual(["live"]);
  });

  it("asks once more when shown after the 5 minutes, then says it's slow", async () => {
    const check = answers("building");
    const shown: BuildLine[] = [];
    const { page, hide, show } = tab();
    pollBuild(check, (line) => shown.push(line), page);
    hide();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    show();
    await vi.advanceTimersByTimeAsync(0);
    expect(check).toHaveBeenCalledTimes(1);
    expect(shown).toEqual(["slow"]);
  });

  it("stops after three asks in a row get no answer, and a good answer resets the count", async () => {
    const check = answers(new Error("1"), new Error("2"), "building", new Error("3"), new Error("4"), new Error("5"));
    const shown: BuildLine[] = [];
    pollBuild(check, (line) => shown.push(line), tab().page);
    await vi.advanceTimersByTimeAsync(25_000);
    expect(shown).toEqual([]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(shown).toEqual(["unchecked"]);
  });

  it("hidden and shown again while an ask is out: no second ask, and the next one 5 s after the answer", async () => {
    let answer: (state: BuildState) => void = () => {};
    const check = vi.fn(() => new Promise<BuildState>((resolve) => (answer = resolve)));
    const { page, hide, show } = tab();
    pollBuild(check, () => {}, page);
    await vi.advanceTimersByTimeAsync(5_000);
    hide();
    show();
    await vi.advanceTimersByTimeAsync(0);
    expect(check).toHaveBeenCalledTimes(1);
    answer("building");
    await vi.advanceTimersByTimeAsync(4_999);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("stop ends it", async () => {
    const check = answers("building");
    const stop = pollBuild(check, () => {}, tab().page);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(check).not.toHaveBeenCalled();
  });
});
