import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Facade } from "../../components/home/Facade";
import { facadeLine, facadeLines, lineBand } from "../../components/home/facade-lines";
import fixture from "../../content/fixtures/github-activity.json";

const DAY_MS = 86_400_000;
const iso = (dayNumber: number) => new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
const start = Date.UTC(2026, 0, 1) / DAY_MS;
const year = Array.from({ length: 365 }, (_, i) => iso(start + i));

describe("facade lines: the copy", () => {
  it("has no repeated line, no dash that reads as machine-made and no line too long for its label", () => {
    expect(new Set(facadeLines).size).toBe(facadeLines.length);
    for (const line of facadeLines) {
      expect(line).not.toMatch(/[—–]/);
      expect(line.length).toBeLessThanOrEqual(44);
    }
  });
});

describe("facade lines: which day says what", () => {
  it("gives a day the same line every time", () => {
    for (const day of year) for (const level of [0, 1, 2, 3, 4]) expect(facadeLine(day, level)).toBe(facadeLine(day, level));
  });

  it("never repeats a line on the next day or on the same day a week later", () => {
    for (const level of [0, 1, 2, 3, 4]) {
      for (let i = 0; i < year.length - 7; i += 1) {
        const line = facadeLine(year[i], level);
        expect(facadeLine(year[i + 1], level), `${year[i]} level ${level}`).not.toBe(line);
        expect(facadeLine(year[i + 7], level), `${year[i]} level ${level}`).not.toBe(line);
      }
    }
  });

  it("uses every line of a level's pool within a year", () => {
    const said = new Set([0, 1, 2, 3, 4].flatMap((level) => year.map((day) => facadeLine(day, level))));
    for (const line of facadeLines) expect(said, line).toContain(line);
  });

  it("keeps the louder lines for the darker windows", () => {
    const quiet = new Set(year.map((day) => facadeLine(day, 0)));
    expect(quiet).toContain("Taking Gus to the park");
    expect(quiet).not.toContain("Super caffeinated");
    expect(new Set(year.map((day) => facadeLine(day, 3)))).toContain("Super caffeinated");
  });

  it("says the holiday's line on a holiday", () => {
    expect(facadeLine("2026-01-01", 2)).toBe("Resolution: more commits. Starting tomorrow.");
    expect(facadeLine("2026-12-25", 0)).toBe("Santa handles deploys today");
    expect(facadeLine("2026-11-26", 1)).toBe("Committed to the stuffing");
    expect(facadeLine("2026-11-19", 1)).not.toBe("Committed to the stuffing");
    expect(facadeLine("2026-10-31", 0)).toBe("Scariest thing here is the blank square");
    expect(facadeLine("2026-10-31", 4)).not.toBe("Scariest thing here is the blank square");
  });

  it("says a day-of-the-week line only on its day, and only when the day is empty or busy", () => {
    const days = (line: string, level: number) => year.filter((day) => facadeLine(day, level) === line).map((day) => new Date(day).getUTCDay());
    expect(new Set(days("Monday won this round", 0))).toEqual(new Set([1]));
    expect(new Set(days("Deployed on a Friday. Living dangerously.", 4))).toEqual(new Set([5]));
    expect(new Set(days("It's called a weekend. Look it up.", 0))).toEqual(new Set([0, 6]));
    expect(days("Monday won this round", 2)).toEqual([]);
    // About one Monday in four, so the pool still does most of the talking.
    expect(days("Monday won this round", 0).length).toBeGreaterThan(8);
    expect(days("Monday won this round", 0).length).toBeLessThan(18);
  });
});

describe("facade lines: the label", () => {
  const html = renderToStaticMarkup(createElement(Facade, { activity: fixture }));
  const tips = [...html.matchAll(/data-level="(\d)" data-tip="([^"]*)"/g)].map(([, level, tip]) => ({ level: Number(level), tip: tip.replace(/&#x27;/g, "'") }));

  it("reads date, count, then the line, on every window", () => {
    expect(tips.length).toBe(fixture.weeks.flatMap((week) => week.days).length);
    for (const { tip } of tips) expect(tip).toMatch(/^[A-Z][a-z]{2} \d{1,2}: \d+ contributions? - \S/);
    expect(tips.some(({ tip }) => /: 1 contribution - /.test(tip))).toBe(true);
    expect(tips.some(({ tip }) => /: 0 contributions - /.test(tip))).toBe(true);
  });

  it("picks the line by the day's count, not its shade, and no line wears out (Bernardo, Dec 17, 2026)", () => {
    expect([0, 1, 3, 4, 10, 11, 25, 26, 174].map(lineBand)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    // A big day at GitHub's lightest shade still gets a big day's line.
    const one = { weeks: [{ days: [{ date: "2026-12-14", count: 38, level: 1 }] }] };
    expect(renderToStaticMarkup(createElement(Facade, { activity: one }))).toContain(`data-tip="Dec 14: 38 contributions - ${facadeLine("2026-12-14", 4).replace(/'/g, "&#x27;")}"`);
    const shown = new Map<string, number>();
    for (const { tip } of tips) if (!/: 0 contributions/.test(tip)) shown.set(tip.slice(tip.indexOf(" - ") + 3), (shown.get(tip.slice(tip.indexOf(" - ") + 3)) ?? 0) + 1);
    const weekdays = ["Weekend? Never heard of it.", "Monday never saw it coming", "Deployed on a Friday. Living dangerously."];
    for (const [line, times] of shown) if (!weekdays.includes(line)) expect(times, line).toBeLessThanOrEqual(4);
  });

  it("ends each label with one of the lines", () => {
    for (const { tip } of tips) expect(facadeLines).toContain(tip.slice(tip.indexOf(" - ") + 3));
  });
});
