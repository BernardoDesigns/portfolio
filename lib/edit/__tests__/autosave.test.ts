import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveResult } from "../actions";
import { createAutosave, type Status } from "../autosave";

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
    expect(statuses.map((s) => s.kind)).toEqual(["saving", "saved"]);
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
    expect(statuses.map((s) => s.kind)).toEqual(["saving", "conflict", "saving", "saved"]);
  });

  it("says so in words when the server fails, and keeps the changes for the next try", async () => {
    send.mockRejectedValueOnce(new Error("offline"));
    const a = make();
    a.change({ v: 1 });
    await a.save();
    expect(statuses.at(-1)).toMatchObject({ kind: "error", message: expect.stringContaining("try again") });
    await a.save();
    expect(send).toHaveBeenLastCalledWith({ v: 1 }, null, false);
  });

  it("a change made during a save gets its own save after it", async () => {
    let finish: (r: SaveResult) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const a = make();
    a.change({ v: 1 });
    const first = a.save();
    a.change({ v: 2 });
    finish({ ok: true, etag: "e1", savedAt: "2026-12-10T12:00:00Z" });
    await first;
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenLastCalledWith({ v: 2 }, "e1", false);
  });
});
