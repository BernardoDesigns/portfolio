import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveResult } from "../actions";
import { createAutosave, NO_ANSWER, type Status } from "../autosave";

let statuses: Status[];
let send: ReturnType<typeof vi.fn<(data: unknown, etag: string | null, force: boolean) => Promise<SaveResult>>>;

beforeEach(() => {
  vi.useFakeTimers();
  statuses = [];
  let n = 0;
  send = vi.fn(async () => ({ ok: true as const, etag: `e${++n}`, savedAt: "2026-12-10T12:00:00Z" }));
});
afterEach(() => vi.useRealTimers());

const make = (etag: string | null = null) => createAutosave({ v: 0 }, etag, send, (s) => statuses.push(s), 2000);

describe("autosave", () => {
  it("saves once, 2s after the last change", async () => {
    const a = make();
    a.change({ v: 1 });
    await vi.advanceTimersByTimeAsync(1500);
    a.change({ v: 2 });
    await vi.advanceTimersByTimeAsync(1999);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 2 }, null, false);
    expect(statuses.map((s) => s.kind)).toEqual(["dirty", "saving", "saved"]);
  });

  it("saves now on request, then carries the new etag into the next save", async () => {
    const a = make("e0");
    a.change({ v: 1 });
    await a.save();
    a.change({ v: 2 });
    await a.save();
    expect(send.mock.calls.map((c) => c[1])).toEqual(["e0", "e1"]);
  });

  it("doesn't save when nothing changed", async () => {
    const a = make();
    await a.save();
    a.change({ v: 0 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).not.toHaveBeenCalled();
  });

  it("restamp(): a draft a publish couldn't delete is saved again, unchanged, on the etag it has, once start() runs", async () => {
    const a = make("e0");
    a.stop();
    a.restamp();
    a.start();
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 0 }, "e0", false);
    expect(a.unsaved()).toBe(false);
  });

  it("after a conflict, stops saving until keep-mine forces it", async () => {
    send.mockResolvedValueOnce({ ok: false, conflict: true });
    const a = make("old");
    a.change({ v: 1 });
    await a.save();
    a.change({ v: 2 });
    await vi.advanceTimersByTimeAsync(10_000);
    await a.save();
    expect(send).toHaveBeenCalledTimes(1);
    await a.save(true);
    expect(send).toHaveBeenLastCalledWith({ v: 2 }, "old", true);
    expect(statuses.map((s) => s.kind)).toEqual(["dirty", "saving", "conflict", "saving", "saved"]);
  });

  it("when keep-mine fails, the conflict stays open: the error says so and the choice is still there", async () => {
    send.mockResolvedValueOnce({ ok: false, conflict: true }).mockResolvedValueOnce({ ok: false, error: "bad link" });
    const a = make("old");
    a.change({ v: 1 });
    await a.save();
    await a.save(true);
    expect(statuses.at(-1)).toEqual({ kind: "error", message: "bad link", conflict: true });
    a.change({ v: 2 });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(2);
    await a.save(true);
    expect(send).toHaveBeenLastCalledWith({ v: 2 }, "old", true);
    expect(statuses.at(-1)).toMatchObject({ kind: "saved" });
  });

  it("a rejected save names both causes, doesn't retry on a timer, and keeps the changes for the next try", async () => {
    send.mockRejectedValueOnce(new Error("offline"));
    const a = make();
    a.change({ v: 1 });
    await a.save();
    expect(statuses.at(-1)).toEqual({ kind: "error", message: NO_ANSWER, conflict: false });
    expect(NO_ANSWER).toMatch(/signed out/);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(1);
    await a.save();
    expect(send).toHaveBeenLastCalledWith({ v: 1 }, null, false);
  });

  it("a change made during a save shows as unsaved, then gets its own save, even when the save outlasts the delay", async () => {
    let finish: (r: SaveResult) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const a = make();
    a.change({ v: 1 });
    const first = a.save();
    a.change({ v: 2 });
    // The change's own timer fires while the first save is still out, and finds it busy.
    await vi.advanceTimersByTimeAsync(3000);
    expect(send).toHaveBeenCalledTimes(1);
    finish({ ok: true, etag: "e1", savedAt: "2026-12-10T12:00:00Z" });
    await first;
    expect(statuses.at(-1)).toEqual({ kind: "dirty" });
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenLastCalledWith({ v: 2 }, "e1", false);
    expect(statuses.at(-1)).toMatchObject({ kind: "saved" });
  });

  it("save() during a save waits for it instead of returning at once, and unsaved() covers the save in flight", async () => {
    let finish: (r: SaveResult) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const a = make();
    a.change({ v: 1 });
    void a.save();
    expect(a.unsaved()).toBe(true);
    let waited = false;
    const second = a.save().then(() => (waited = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(waited).toBe(false);
    finish({ ok: true, etag: "e1", savedAt: "2026-12-10T12:00:00Z" });
    await second;
    expect(a.unsaved()).toBe(false);
    expect(a.etag()).toBe("e1");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("a change made while stopped says unsaved on start(), then saves", async () => {
    const a = make();
    a.stop();
    a.change({ v: 1 });
    expect(statuses).toEqual([]);
    a.start();
    expect(statuses).toEqual([{ kind: "dirty" }]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 1 }, null, false);
  });

  it("start() leaves an open conflict on screen (a failed discard restarts autosave mid-conflict)", async () => {
    send.mockResolvedValueOnce({ ok: false, conflict: true });
    const a = make("old");
    a.change({ v: 1 });
    await a.save();
    a.stop();
    a.change({ v: 2 });
    a.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(statuses.at(-1)).toEqual({ kind: "conflict" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("says unsaved once, and goes back when the change is undone", async () => {
    const a = make();
    a.change({ v: 1 });
    a.change({ v: 2 });
    a.change({ v: 0 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).not.toHaveBeenCalled();
    expect(statuses).toEqual([{ kind: "dirty" }, { kind: "idle" }]);
  });

  it("stop() cancels a pending save and refuses later ones", async () => {
    const a = make("e0");
    a.change({ v: 1 });
    a.stop();
    await vi.advanceTimersByTimeAsync(5000);
    await a.save();
    expect(send).not.toHaveBeenCalled();
    expect(a.etag()).toBe("e0");
  });

  it("stop() waits for a save already out, so etag() then names the stored draft", async () => {
    let finish: (r: SaveResult) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const a = make("e0");
    a.change({ v: 1 });
    void a.save();
    let stopped = false;
    const done = a.stop().then(() => (stopped = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);
    finish({ ok: true, etag: "e1", savedAt: "2026-12-10T12:00:00Z" });
    await done;
    expect(a.etag()).toBe("e1");
  });

  it("start() after stop() saves the changes made meanwhile", async () => {
    const a = make("e0");
    await a.stop();
    a.change({ v: 1 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).not.toHaveBeenCalled();
    a.start();
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 1 }, "e0", false);
  });
});

describe("adopt: the page moved because the site did, not by an edit", () => {
  it("saves nothing and says nothing, and a later edit saves the page with what was adopted", async () => {
    const a = make();
    a.adopt({ v: 0, hidden: true });
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).not.toHaveBeenCalled();
    expect(statuses).toEqual([]);
    expect(a.unsaved()).toBe(false);
    a.change({ v: 1, hidden: true });
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 1, hidden: true }, null, false);
  });

  it("with an edit still unsaved, is saved as any change is", async () => {
    const a = make();
    a.change({ v: 1 });
    a.adopt({ v: 1, hidden: true });
    expect(a.unsaved()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledExactlyOnceWith({ v: 1, hidden: true }, null, false);
  });
});
