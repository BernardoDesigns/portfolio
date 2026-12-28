import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { HomePage } from "@/components/home/HomePage";
import { IndexList } from "@/components/IndexRow";
import { FALLBACK } from "@/lib/github/activity";
import { manyRows } from "./fixtures";

// Home in edit mode (/edit): the sentence is typed in place, as lib/edit/sentence-field.tsx renders it. Empty, it keeps one
// line and a faint stand-in, and the mast never sits over it.
function HomeEditing({ sentence }: { sentence: string }) {
  return (
    <HomePage
      editing
      activity={FALLBACK}
      index={<IndexList rows={manyRows.slice(0, 3)} />}
      sentence={
        <div className="editor-block">
          <div className="rich-text home-bio">
            <div className="ProseMirror" role="textbox" aria-multiline="true" aria-label="Home sentence" contentEditable suppressContentEditableWarning>
              <p>{sentence || <br className="ProseMirror-trailingBreak" />}</p>
            </div>
          </div>
        </div>
      }
    />
  );
}

const meta = {
  title: "Editor/HomeEditing",
  component: HomeEditing,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof HomeEditing>;

export default meta;
type Story = StoryObj<typeof meta>;

const rect = (element: Element) => element.getBoundingClientRect();

// Empty: one line tall, the stand-in shown at 40 percent, and a click at the field's middle lands in the field, not the mast.
export const EmptySentence: Story = {
  args: { sentence: "" },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Home sentence" });
    await waitFor(() => expect(rect(field).height).toBeGreaterThan(10));
    const stand = getComputedStyle(field.querySelector("p")!, "::before");
    await expect(stand.content).toBe('"One line about what you do"');
    await expect(stand.opacity).toBe("0.4");
    const box = rect(field);
    for (const y of [box.top + 1, box.top + box.height / 2]) {
      const hit = document.elementFromPoint(box.left + 20, y);
      await expect(field.contains(hit)).toBe(true);
    }
  },
};

// Filled: the bio reads as on the public page, and is typed in place as a case study's text is.
export const FilledSentence: Story = {
  args: { sentence: "I design and build products people come back to." },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Home sentence" });
    await expect(getComputedStyle(field.querySelector("p")!, "::before").content).toBe("none");
    await userEvent.click(field);
    await expect(field).toHaveFocus();
    // Its own focus ring is off: the block's frame says it is open (lib/edit/bio-field.tsx).
    await expect(getComputedStyle(field).outlineStyle).toBe("none");
    const box = rect(field);
    await expect(field.contains(document.elementFromPoint(box.left + 20, box.top + 1))).toBe(true);
  },
};
