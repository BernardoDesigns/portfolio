import { describe, expect, it } from "vitest";
import { deviceOf, saveStatus, VIEWPORTS } from "../bar-state";

const idle = { kind: "idle" } as const;
const saved = { kind: "saved", at: "2026-12-11T10:00:00Z" } as const;

describe("saveStatus", () => {
  it("says saving while a save is due or on its way, whatever else is true", () => {
    expect(saveStatus({ kind: "dirty" }, false, "none", "building")).toBe("saving");
    expect(saveStatus({ kind: "saving" }, true, "published", "live")).toBe("saving");
  });

  it("says not saved on an error or a conflict, so Retry shows", () => {
    expect(saveStatus({ kind: "error", message: "x", conflict: false }, true, "none", "building")).toBe("error");
    expect(saveStatus({ kind: "conflict" }, true, "none", "building")).toBe("error");
  });

  it("with a draft: saved after this tab's save, unpublished when opened from one", () => {
    expect(saveStatus(saved, true, "none", "building")).toBe("saved");
    expect(saveStatus(idle, true, "none", "building")).toBe("unpublished");
  });

  it("after a publish: live only once the build poll says so", () => {
    expect(saveStatus(idle, false, "published", "building")).toBe("unpublished");
    expect(saveStatus(idle, false, "published", "failed")).toBe("unpublished");
    expect(saveStatus(idle, false, "published", "live")).toBe("live");
  });

  it("opened from the published page with nothing drafted: live", () => {
    expect(saveStatus(idle, false, "none", "building")).toBe("live");
  });
});

describe("deviceOf", () => {
  it("names each viewport width, anything else is desktop", () => {
    expect(deviceOf(VIEWPORTS.phone)).toBe("phone");
    expect(deviceOf(VIEWPORTS.tablet)).toBe("tablet");
    expect(deviceOf("100%")).toBe("desktop");
    expect(deviceOf(1024)).toBe("desktop");
  });
});

