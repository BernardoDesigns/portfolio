import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Facade } from "../../components/home/Facade";

const css = readFileSync("app/globals.css", "utf8");
const weeks = Array.from({ length: 53 }, (_, w) => ({
  days: Array.from({ length: 7 }, (_, d) => ({ date: new Date(Date.UTC(2026, 0, 4 + w * 7 + d)).toISOString().slice(0, 10), count: (w * 7 + d) % 9, level: ((w * 7 + d) % 5) as 0 | 1 | 2 | 3 | 4 })),
}));

/** The key on the graph's label line (Bernardo picked "on the label line", Dec 17, 2026). */
describe("the GitHub graph's key", () => {
  const html = renderToStaticMarkup(createElement(Facade, { activity: { weeks } }));

  it("ends the label line: Less, the five inks in order, More", () => {
    expect(html).toMatch(/<figcaption class="home-label facade-caption"><span>.*<\/span><span class="facade-key">Less<span aria-hidden="true"><i data-level="0"><\/i><i data-level="1"><\/i><i data-level="2"><\/i><i data-level="3"><\/i><i data-level="4"><\/i><\/span>More<\/span><\/figcaption>/);
  });

  it("draws each swatch as one window: the same inks, one window wide", () => {
    expect(html).toContain('style="--facade-weeks:53"');
    expect(css).toMatch(/\.facade-key i \{[^}]*width: calc\(\(100cqw - \(var\(--facade-weeks\) - 1\) \* 2px\) \/ var\(--facade-weeks\)\);[^}]*background: color-mix\(in srgb, var\(--fg\) var\(--lit, 10%\), var\(--ground\)\);/);
    expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.facade-key i \{\s*width: calc\(\(100cqw - 50px\) \/ 26\);/);
    for (const step of [1, 2, 3, 4]) expect(css).toContain(`:is(.facade, .facade-key) i[data-level="${step}"] {`);
  });

  it("inks each day in the shade GitHub gave it, not one worked out from the count (Bernardo, Dec 17, 2026)", () => {
    const busy = { weeks: [{ days: [{ date: "2026-12-14", count: 174, level: 1 }, { date: "2026-12-15", count: 2, level: 4 }, { date: "2026-12-16", count: 0, level: 0 }] }] };
    const graph = renderToStaticMarkup(createElement(Facade, { activity: busy })).split('class="facade"')[1];
    expect([...graph.matchAll(/data-level="(\d)"/g)].map((m) => m[1])).toEqual(["1", "4", "0"]);
    expect(readFileSync("components/home/Facade.tsx", "utf8")).not.toContain("function levels(");
    expect(css).toMatch(/i\[data-level="1"\] \{\s*--lit: 28%;[\s\S]*?data-level="2"\] \{\s*--lit: 50%;[\s\S]*?data-level="3"\] \{\s*--lit: 75%;[\s\S]*?data-level="4"\] \{\s*--lit: 100%;/);
  });
});
