import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { FloatingBar, type BarAction } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { sampleHeader, shortestTitle, stress } from "./fixtures";
import { expectFocusRing } from "./focus-ring";

// Stands in for the bar's parent: the menu is a child of the bar and hangs under its Page button.
const onExit = fn();
const ITEM_LABELS = [
  "Duplicate case study",
  "History",
  "Settings (slug, hidden, order)",
  "All case studies",
  "Delete case study…",
  "Exit edit mode · Esc",
];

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

// Local state, so the bar's Page button opens the menu under it and the menu's own close, delete and item calls shut it.
function Stateful({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const act = (action: BarAction) => {
    if (action === "page") setOpen((was) => !was);
  };
  return (
    <FloatingBar mode="page" status="unpublished" pageOpen={open} onAction={act} onDone={fn()} onExit={onExit}>
      {open && <PageMenu title={title} onAction={close} onDelete={close} onClose={close} />}
    </FloatingBar>
  );
}

const renderStateful = () => <Stateful title={sampleHeader.title} />;

// The walk starts here: the bar at rest, and its Page button opens the menu under it.
export const Default: Story = {
  render: renderStateful,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Page" })).toHaveAttribute("aria-expanded", "false");
  },
};

// Pressing Page opens the menu, announced as "Page menu", with focus on the first item.
export const OpenFromBar: Story = {
  render: renderStateful,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = canvas.getByRole("button", { name: "Page" });
    // Under 768 Page may rest past the strip's edge. A person reaches it by scrolling the strip or by Tab, and focus
    // brings it into view by the browser's own scroll. No script scrolls it: focus stands in for that here.
    const strip = canvasElement.querySelector(".editor-scroll")!;
    // The bar measures itself once its fonts and layout have settled; a person never presses before that.
    await waitFor(() => expect(canvasElement.querySelector<HTMLElement>(".editor-bar")!.dataset.more).toBeDefined());
    page.focus();
    await waitFor(() => {
      const [box, at] = [strip.getBoundingClientRect(), page.getBoundingClientRect()];
      expect(at.left).toBeGreaterThanOrEqual(box.left - 1);
      expect(at.right).toBeLessThanOrEqual(box.right + 1);
    });
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getByRole("menuitem", { name: ITEM_LABELS[0] })).toHaveFocus();
    await expect(page).toHaveAttribute("aria-expanded", "true");
    // Page is still whole in its strip, and the menu hangs under the bar inside the viewport.
    await waitFor(() => {
      const [box, at] = [strip.getBoundingClientRect(), page.getBoundingClientRect()];
      expect(at.left).toBeGreaterThanOrEqual(box.left - 1);
      expect(at.right).toBeLessThanOrEqual(box.right + 1);
    });
    const bar = canvasElement.querySelector(".editor-bar")!.getBoundingClientRect();
    const layer = canvas.getByRole("menu").getBoundingClientRect();
    await expect(layer.top).toBeGreaterThanOrEqual(bar.bottom);
    await expect(layer.left).toBeGreaterThanOrEqual(0);
    await expect(layer.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

export const PageMenuOpen: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(ITEM_LABELS);
    await expect(canvas.getByRole("menuitem", { name: ITEM_LABELS[0] })).toHaveFocus();
    // A 1px divider sits between "All case studies" and "Delete case study…", and nowhere else.
    const rules = canvasElement.querySelectorAll(".editor-menu hr");
    await expect(rules).toHaveLength(1);
    await expect(rules[0].previousElementSibling).toHaveTextContent("All case studies");
    await expect(rules[0].nextElementSibling).toHaveTextContent("Delete case study…");
    await expect(getComputedStyle(rules[0]).borderTopWidth).toBe("1px");
  },
};

// The harness moves a real pointer onto the item: it trades the two colors.
export const Hover: Story = { parameters: { harness: { hover: '[role="menuitem"]:nth-child(2)' } } };

// An arrow key moves focus on, and the keyboard ring shows in --ground, inside the item.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.keyboard("{ArrowDown}");
    expectFocusRing(canvas.getByRole("menuitem", { name: "History" }), undefined, "--ground");
  },
};

// The item just pressed: Delete case study… asked, Keep it answered, and the menu is back with focus on Delete.
export const Active: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete case study…" }));
    await userEvent.click(canvas.getByRole("button", { name: "Keep it" }));
    await expect(canvas.getByRole("menuitem", { name: "Delete case study…" })).toHaveFocus();
  },
};

// The question has the menu items' side padding (0.75rem, 12px) and a clear gap, 1rem, above its two buttons.
export const DeleteConfirm: Story = {
  args: { startConfirming: true },
  play: async ({ canvas, args }) => {
    const question = canvas.getByRole("alertdialog", { name: `Delete "${args.title}"? This cannot be undone.` });
    await expect(question).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    await expect(args.onDelete).not.toHaveBeenCalled();
    const words = getComputedStyle(question.querySelector("p")!);
    await expect([words.paddingLeft, words.paddingRight, words.paddingBottom]).toEqual(["12px", "12px", "16px"]);
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Keep it" })).paddingLeft).toBe("12px");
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
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Delete "${stress.title}"? This cannot be undone.`);
    // The question wraps inside the viewport and never runs off its right edge.
    const box = canvasElement.querySelector(".editor-menu")!.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(0);
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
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

// With the menu open, Esc closes it and nothing else, and focus goes back to Page. From a bar control it closes it too.
export const EscapeClosesMenu: Story = {
  render: renderStateful,
  play: async ({ canvas, userEvent }) => {
    const page = canvas.getByRole("button", { name: "Page" });
    await userEvent.click(page);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(page).toHaveFocus();
    await userEvent.click(page);
    canvas.getByRole("button", { name: "Publish" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(onExit).not.toHaveBeenCalled();
  },
};

// The menu is one Tab stop: Tab and Shift+Tab out of it close it, and focus moves on from the Page button.
export const TabClosesMenu: Story = {
  render: renderStateful,
  play: async ({ canvas, userEvent }) => {
    const page = canvas.getByRole("button", { name: "Page" });
    await userEvent.click(page);
    await userEvent.tab();
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Publish" })).toHaveFocus();
    await userEvent.click(page);
    await userEvent.tab({ shift: true });
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Redo" })).toHaveFocus();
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
