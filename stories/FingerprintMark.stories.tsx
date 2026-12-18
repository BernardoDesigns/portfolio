import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

// The fingerprint mark: Bernardo's career-long brand mark, a faint backdrop to the home story. It has no component of
// its own; it is the `.home-mark` layer of the story's stage (components/home/HomeStory.tsx), so this story draws that
// same stage. One alpha mask painted with the theme's text color at 12 percent, never more. `at` is the story's
// --mark: 0 is centered (before the first scroll), 1 is at the right, clear of the lines (at rest).
function FingerprintMark({ at, lines }: { at: number; lines: string[] }) {
  return (
    <div className="home-stage" style={{ "--mark": at, minHeight: lines.length ? undefined : "70vh" } as CSSProperties}>
      <div className="home-mark" aria-hidden="true" />
      <ul className="home-words">
        {lines.map((line) => (
          <li key={line}>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const meta = {
  title: "Home/FingerprintMark",
  component: FingerprintMark,
  parameters: { layout: "padded" },
  args: { at: 1, lines: [] },
  argTypes: { at: { control: { type: "range", min: 0, max: 1, step: 0.05 } } },
} satisfies Meta<typeof FingerprintMark>;

export default meta;
type Story = StoryObj<typeof meta>;

const story = ["Understand it", "Sketch it", "Build it", "Ship it"];

// Before the first scroll: centered in the stage. Always faint, and it takes the theme's text color.
export const Centered: Story = {
  args: { at: 0 },
  play: async ({ canvasElement }) => {
    const mark = canvasElement.querySelector(".home-mark") as HTMLElement;
    const stage = mark.parentElement as HTMLElement;
    const style = getComputedStyle(mark);
    expect(style.opacity).toBe("0.12");
    expect(style.maskImage).toContain("fingerprint-mark.webp");
    expect(style.backgroundColor).toBe(getComputedStyle(stage).color);
    const [m, s] = [mark.getBoundingClientRect(), stage.getBoundingClientRect()];
    expect(Math.abs(m.left + m.width / 2 - (s.left + s.width / 2))).toBeLessThan(1);
  },
};

// At rest (after the first lines rise, and with no script, reduced motion or edit mode): at the stage's right edge.
export const AtRight: Story = {
  play: async ({ canvasElement }) => {
    const mark = canvasElement.querySelector(".home-mark") as HTMLElement;
    const stage = mark.parentElement as HTMLElement;
    expect(Math.abs(mark.getBoundingClientRect().right - stage.getBoundingClientRect().right)).toBeLessThan(1);
  },
};

// Behind the story's words: the lines sit over it and stay easy to read.
export const BehindTheWords: Story = { args: { lines: story } };

// Halfway through its slide, as the first lines rise.
export const MidSlide: Story = { args: { at: 0.5, lines: story } };
