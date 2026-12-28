import { afterEach, describe, expect, it, vi } from "vitest";
import { stopWithRetries } from "../build-stop";

const SHA = "b".repeat(40);
afterEach(() => vi.restoreAllMocks());

describe("stopWithRetries", () => {
  it("answers at once when Vercel does", async () => {
    const waits: number[] = [];
    expect(await stopWithRetries(async () => "stopped", SHA, async (ms) => void waits.push(ms))).toBe("stopped");
    expect(await stopWithRetries(async () => "late", SHA, async (ms) => void waits.push(ms))).toBe("late");
    expect(waits).toEqual([]);
  });

  it("asks again while the build hasn't started, 1.5 s apart", async () => {
    const answers = ["none", "none", "stopped"] as const;
    let asked = 0;
    const waits: number[] = [];
    expect(await stopWithRetries(async () => answers[asked++], SHA, async (ms) => void waits.push(ms))).toBe("stopped");
    expect(asked).toBe(3);
    expect(waits).toEqual([1500, 1500]);
  });

  it("gives up after five asks with no build in sight", async () => {
    let asked = 0;
    expect(await stopWithRetries(async () => (asked++, "none"), SHA, async () => {})).toBe("error");
    expect(asked).toBe(5);
  });

  it("turns a failure into error, and logs its message only", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await stopWithRetries(async () => Promise.reject(new Error("Vercel cancel: 500")), SHA, async () => {})).toBe("error");
    expect(log).toHaveBeenCalledWith(`stop build ${SHA}: Vercel cancel: 500`);
  });
});

describe("a publish with two builds (a study, then home)", () => {
  it("is stopped only when both are: the first build's trouble is the answer", async () => {
    const { stopOfBoth } = await import("../build-stop");
    expect(stopOfBoth("stopped", "stopped")).toBe("stopped");
    expect(stopOfBoth("late", "stopped")).toBe("late");
    expect(stopOfBoth("error", "stopped")).toBe("error");
    expect(stopOfBoth("stopped", "late")).toBe("late");
    expect(stopOfBoth("stopped", "error")).toBe("error");
  });
});
