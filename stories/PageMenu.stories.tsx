import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { FloatingBar, type BarAction, type SaveStatus } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { sampleHeader, shortestTitle, stress } from "./fixtures";
import { expectFocusRing } from "./focus-ring";

// Stands in for the bar's parent: the menu is a child of the bar and hangs under its Page button.
const onExit = fn();
const ITEM_LABELS = [
  "Preview",
  "Duplicate case study",
  "History",
  "Settings (slug, hidden, order)",
  "All case studies",
  "Exit edit mode · Esc",
  "Discard draft…",
  "Delete case study…",
];

const meta = {
  title: "Editor/PageMenu",
  component: PageMenu,
  parameters: { layout: "fullscreen" },
  args: { title: shortestTitle.title, onAction: fn(), onDelete: fn(), onDiscard: fn(), onClose: fn() },
  render: (args) => (
    <FloatingBar mode="page" status="unpublished" pageOpen onAction={fn()} onDone={fn()} onExit={onExit}>
      <PageMenu {...args} />
    </FloatingBar>
  ),
} satisfies Meta<typeof PageMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

// Local state, so the bar's Page button opens the menu under it and the menu's own close, delete and item calls shut it.
// The menu opens on the question when `confirm` is set, for the shots of the question.
type StatefulProps = Pick<React.ComponentProps<typeof PageMenu>, "title" | "canDiscard" | "disabledItems"> & {
  status?: SaveStatus;
  confirm?: boolean | "discard";
};
function Stateful({ title, status = "unpublished", confirm = false, canDiscard, disabledItems }: StatefulProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const act = (action: BarAction) => {
    if (action === "page") setOpen((was) => !was);
  };
  return (
    <FloatingBar mode="page" status={status} pageOpen={open} onAction={act} onDone={fn()} onExit={onExit}>
      {open && (
        <PageMenu
          title={title}
          startConfirming={confirm}
          canDiscard={canDiscard}
          disabledItems={disabledItems}
          onAction={close}
          onDelete={close}
          onDiscard={close}
          onClose={close}
        />
      )}
    </FloatingBar>
  );
}

const renderStateful = () => <Stateful title={sampleHeader.title} />;

type Play = NonNullable<Story["play"]>;
type PlayContext = Parameters<Play>[0];

// Reaches the open menu as a person does at a narrow width. Under 768 Page may rest past the strip's edge, so Tab (here
// a real focus) brings it into view by the browser's own scroll and the CSS snap, and Enter presses it. No script scrolls.
async function reachMenu({ canvas, canvasElement, userEvent }: PlayContext) {
  const page = canvas.getByRole("button", { name: "Page" });
  const strip = canvasElement.querySelector(".editor-scroll")!;
  const whole = () => {
    const [box, at] = [strip.getBoundingClientRect(), page.getBoundingClientRect()];
    expect(at.left).toBeGreaterThanOrEqual(box.left - 1);
    expect(at.right).toBeLessThanOrEqual(box.right + 1);
  };
  // The bar measures itself again once its fonts have loaded; a person never presses before it has settled, so wait
  // for the fonts and for the strip's width to read the same twice, 150ms apart.
  await document.fonts.ready;
  let width = -1;
  await waitFor(
    () => {
      const now = strip.getBoundingClientRect().width;
      const same = now === width;
      width = now;
      expect(same).toBe(true);
    },
    { interval: 150, timeout: 4000 },
  );
  page.focus();
  await waitFor(whole);
  await userEvent.keyboard("{Enter}");
  await expect(page).toHaveAttribute("aria-expanded", "true");
  await waitFor(whole);
}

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
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await reachMenu(context);
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getByRole("menuitem", { name: ITEM_LABELS[0] })).toHaveFocus();
    // Page is still whole in its strip, and the menu opens above the bar at its start spot, bottom centre, inside the viewport.
    const bar = canvasElement.querySelector(".editor-bar")!.getBoundingClientRect();
    const layer = canvas.getByRole("menu").getBoundingClientRect();
    await expect(layer.bottom).toBeLessThanOrEqual(bar.top);
    await expect(layer.top).toBeGreaterThanOrEqual(0);
    await expect(layer.left).toBeGreaterThanOrEqual(0);
    await expect(layer.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

export const PageMenuOpen: Story = {
  render: renderStateful,
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await reachMenu(context);
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(ITEM_LABELS);
    await expect(canvas.getByRole("menuitem", { name: ITEM_LABELS[0] })).toHaveFocus();
    // A 1px divider sits before "All case studies" and before "Discard draft…", and nowhere else.
    const rules = canvasElement.querySelectorAll(".editor-menu hr");
    await expect(rules).toHaveLength(2);
    await expect(rules[0].previousElementSibling).toHaveTextContent("Settings (slug, hidden, order)");
    await expect(rules[0].nextElementSibling).toHaveTextContent("All case studies");
    await expect(rules[1].previousElementSibling).toHaveTextContent("Exit edit mode · Esc");
    await expect(rules[1].nextElementSibling).toHaveTextContent("Discard draft…");
    for (const rule of rules) await expect(getComputedStyle(rule).borderTopWidth).toBe("1px");
  },
};

// Page pressed, then the harness moves a real pointer onto the item: it trades the two colors.
export const Hover: Story = {
  render: renderStateful,
  parameters: { harness: { hover: '[role="menuitem"]:nth-child(2)' } },
  play: reachMenu,
};

// Page pressed, then an arrow key moves focus on, and the keyboard ring shows in --ground, inside the item.
export const Focus: Story = {
  render: renderStateful,
  play: async (context) => {
    await reachMenu(context);
    await context.userEvent.keyboard("{ArrowDown}");
    expectFocusRing(context.canvas.getByRole("menuitem", { name: "Duplicate case study" }), undefined, "--ground");
  },
};

// An item held down. The bar's controls have no look of their own for a press, so it is the one they have under a
// pointer: the two colors traded. The harness puts a real pointer on the item (a script cannot hold a real button), and
// the play presses it without letting go, so nothing fires yet.
export const Active: Story = {
  render: renderStateful,
  parameters: { harness: { hover: '[role="menuitem"]:nth-child(10)' } },
  play: async (context) => {
    await reachMenu(context);
    const remove = context.canvas.getByRole("menuitem", { name: "Delete case study…" });
    await context.userEvent.pointer({ keys: "[MouseLeft>]", target: remove });
    await expect(context.canvas.getByRole("menu")).toBeVisible();
    await expect(context.canvas.queryByRole("alertdialog")).toBeNull();
  },
};

// The question has the menu items' side padding (0.75rem, 12px) and a clear gap, 1rem, above its two buttons.
export const DeleteConfirm: Story = {
  render: () => <Stateful title={shortestTitle.title} confirm />,
  play: async (context) => {
    const { canvas } = context;
    await reachMenu(context);
    const question = canvas.getByRole("alertdialog", { name: `Delete "${shortestTitle.title}"? This cannot be undone.` });
    await expect(question).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    const words = getComputedStyle(question.querySelector("p")!);
    await expect([words.paddingLeft, words.paddingRight, words.paddingBottom]).toEqual(["12px", "12px", "16px"]);
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Keep it" })).paddingLeft).toBe("12px");
  },
};

// The discard question: its own words, which never say "This cannot be undone.", and Keep it holds focus.
export const DiscardConfirm: Story = {
  render: () => <Stateful title={shortestTitle.title} confirm="discard" />,
  play: async (context) => {
    const { canvas } = context;
    await reachMenu(context);
    const words = `Discard the draft of "${shortestTitle.title}"? Your unpublished changes will be lost.`;
    const question = canvas.getByRole("alertdialog", { name: words });
    await expect(question).toBeVisible();
    await expect(question).not.toHaveTextContent("This cannot be undone.");
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Discard draft" })).toBeVisible();
  },
};

// A disabled item is its label at 40 percent with no outline, still reached by the arrows, and fires nothing.
// History is named in disabledItems and there is no draft to discard.
export const ItemDisabled: Story = {
  render: () => <Stateful title={sampleHeader.title} disabledItems={["history"]} canDiscard={false} />,
  play: async (context) => {
    const { canvas, userEvent } = context;
    await reachMenu(context);
    const history = canvas.getByRole("menuitem", { name: "History" });
    const discard = canvas.getByRole("menuitem", { name: "Discard draft…" });
    const live = canvas.getByRole("menuitem", { name: "Duplicate case study" });
    for (const item of [history, discard]) {
      await expect(item).toHaveAttribute("aria-disabled", "true");
      await expect(getComputedStyle(item).color).not.toBe(getComputedStyle(live).color);
      await expect(getComputedStyle(item).outlineStyle).toBe("none");
    }
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(history).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(discard);
    await expect(canvas.getByRole("menu")).toBeVisible();
    await expect(canvas.queryByRole("alertdialog")).toBeNull();
  },
};

// The 71-character title in the question, under the widest page bar ("Not saved" with its button).
export const LongestString: Story = {
  render: () => <Stateful title={stress.title} status="error" confirm />,
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await reachMenu(context);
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
    await expect(args.onAction).toHaveBeenLastCalledWith("preview");
    await userEvent.keyboard("{ArrowDown}");
    await expect(second).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onAction).toHaveBeenLastCalledWith("duplicate");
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

// The discard question keeps focus between its two buttons, in both directions, and discards nothing on the way.
export const DiscardQuestionTab: Story = {
  args: { startConfirming: "discard" },
  play: async ({ canvas, userEvent, args }) => {
    const keep = canvas.getByRole("button", { name: "Keep it" });
    const discard = canvas.getByRole("button", { name: "Discard draft" });
    await expect(keep).toHaveFocus();
    await userEvent.tab();
    await expect(discard).toHaveFocus();
    await userEvent.tab();
    await expect(keep).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(discard).toHaveFocus();
    await expect(args.onDiscard).not.toHaveBeenCalled();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

// Discard draft… swaps the menu in place for its question. Esc and "Keep it" go back with focus on Discard draft….
// Only the second button discards.
export const DiscardFlow: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const discard = () => canvas.getByRole("menuitem", { name: "Discard draft…" });
    await userEvent.click(discard());
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Discard the draft of "${args.title}"?`);
    await userEvent.click(canvas.getByRole("button", { name: "Keep it" }));
    await expect(discard()).toHaveFocus();
    await userEvent.click(discard());
    await userEvent.keyboard("{Escape}");
    await expect(discard()).toHaveFocus();
    await expect(args.onClose).not.toHaveBeenCalled();
    await expect(args.onDiscard).not.toHaveBeenCalled();
    await userEvent.click(discard());
    await userEvent.click(canvas.getByRole("button", { name: "Discard draft" }));
    await expect(args.onDiscard).toHaveBeenCalledTimes(1);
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
