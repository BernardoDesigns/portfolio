import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import type { IndexEntry } from "@/components/IndexRow";
import { longestTitle, manyRows, shortestTitle } from "./fixtures";

// The /work page's own markup (app/(site)/work/page.tsx, the cms lane's): a bare list of links, each holding the title,
// a space and the year in a classless span. The page reads the content folder, so the story draws the same list from
// fixtures, which is why it is not the page itself. The separator is the stylesheet's, on that span's ::before.
function WorkList({ rows }: { rows: IndexEntry[] }) {
  return (
    <main>
      <h1>Work</h1>
      <ol>
        {rows.map(({ title, year, href }) => (
          <li key={href}>
            <a href={href}>
              {title} <span>{year}</span>
            </a>
          </li>
        ))}
      </ol>
    </main>
  );
}

const meta = {
  title: "Work list",
  component: WorkList,
  parameters: { layout: "padded" },
  args: { rows: manyRows.slice(2, 5) },
  // Criterion 27: a slash and one space, with empty alternative text, so the year reads "/ 2024" and a screen reader hears "2024".
  play: async ({ canvasElement }) => {
    const years = [...canvasElement.querySelectorAll("li a span")];
    expect(years.length).toBeGreaterThan(0);
    for (const year of years) expect(getComputedStyle(year, "::before").content).toBe('"/ " / ""');
  },
} satisfies Meta<typeof WorkList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// The 71-character title wraps to two rows, and the separator follows it.
export const LongestString: Story = { args: { rows: [longestTitle, shortestTitle] } };
