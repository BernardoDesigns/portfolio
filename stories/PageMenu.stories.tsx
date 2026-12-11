import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { FloatingBar } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { shortestTitle, stress } from "./fixtures";

// Stands in for the bar's parent: the menu is a child of the bar and hangs under its Page button.
const onExit = fn();

const meta = {
  title: "Editor/PageMenu",
  component: PageMenu,
  parameters: { layout: "fullscreen" },
  args: { title: shortestTitle.title, onAction: fn(), onDelete: fn(), onClose: fn() },
  render: (args) => (
    <FloatingBar mode="page" status="unpublished" pageOpen onAction={fn()} onDone={fn()} onExit={onExit}>
      <PageMenu {...args} />
    </FloatingBar>
  ),
} satisfies Meta<typeof PageMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PageMenuOpen: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Duplicate case study",
      "History",
      "Settings (slug, hidden, order)",
      "All case studies",
      "Delete case study…",
      "Exit edit mode · Esc",
    ]);
    await expect(canvas.getByRole("menuitem", { name: "Duplicate case study" })).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Page" })).toHaveAttribute("aria-expanded", "true");
  },
};

export const DeleteConfirm: Story = {
  args: { startConfirming: true },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("alertdialog", { name: `Delete "${args.title}"? This cannot be undone.` })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    await expect(args.onDelete).not.toHaveBeenCalled();
  },
};

// The 71-character title in the question, under the widest page bar ("Not saved" with its button).
export const LongestString: Story = {
  args: { startConfirming: true, title: stress.title },
  render: (args) => (
    <FloatingBar mode="page" status="error" pageOpen onAction={fn()} onDone={fn()} onExit={onExit}>
      <PageMenu {...args} />
    </FloatingBar>
  ),
};

// Up and Down wrap, Home and End jump, Enter and Space press, and Esc closes the menu only: the bar never sees it.
export const Keyboard: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const items = canvas.getAllByRole("menuitem");
    const [first, second] = items;
    const last = items[items.length - 1];
    await userEvent.keyboard("{ArrowUp}");
    await expect(last).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(first).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(last).toHaveFocus();
    await userEvent.keyboard("{Home}");
    await expect(first).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onAction).toHaveBeenLastCalledWith("duplicate");
    await userEvent.keyboard("{ArrowDown}");
    await expect(second).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onAction).toHaveBeenLastCalledWith("history");
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await expect(onExit).not.toHaveBeenCalled();
  },
};

// Tab and Shift+Tab leave the open menu, which asks its parent to close it.
export const TabLeavesMenu: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    canvas.getAllByRole("menuitem")[0].focus();
    await userEvent.tab({ shift: true });
    await expect(args.onClose).toHaveBeenCalledTimes(2);
  },
};

// The question keeps focus between its two buttons, in both directions, and deletes nothing on the way.
export const DeleteQuestionTab: Story = {
  args: { startConfirming: true },
  play: async ({ canvas, userEvent, args }) => {
    const keep = canvas.getByRole("button", { name: "Keep it" });
    const remove = canvas.getByRole("button", { name: "Delete case study" });
    await expect(keep).toHaveFocus();
    await userEvent.tab();
    await expect(remove).toHaveFocus();
    await userEvent.tab();
    await expect(keep).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(remove).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(keep).toHaveFocus();
    await expect(args.onDelete).not.toHaveBeenCalled();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

// Delete swaps the menu in place for the question. Esc and "Keep it" go back with focus on Delete.
// Only the second button deletes.
export const DeleteFlow: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const remove = () => canvas.getByRole("menuitem", { name: "Delete case study…" });
    await userEvent.click(remove());
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Delete "${args.title}"? This cannot be undone.`);
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Keep it" }));
    await expect(remove()).toHaveFocus();
    await userEvent.click(remove());
    await userEvent.keyboard("{Escape}");
    await expect(remove()).toHaveFocus();
    await expect(args.onClose).not.toHaveBeenCalled();
    await expect(args.onDelete).not.toHaveBeenCalled();
    await userEvent.click(remove());
    await userEvent.click(canvas.getByRole("button", { name: "Delete case study" }));
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
};
