import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { PageMenu } from "@/components/editor/PageMenu";
import { StatusChip } from "@/components/editor/PointerMenu";
import type { BarAction, SaveStatus } from "@/components/editor/types";
import { sampleHeader, shortestTitle, stress } from "./fixtures";
import { expectFocusTrade } from "./focus-ring";

// Stands in for the chip's parent, as /edit wires it: the menu is a child of the status chip and hangs above the page tools.
// What reaches the chip's own handler is what the menu did not take, so it must stay unheard while the menu holds the key.
const onChip = fn();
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
    <StatusChip status="unpublished" toolsOpen pageOpen onAction={onChip}>
      <PageMenu {...args} />
    </StatusChip>
  ),
} satisfies Meta<typeof PageMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

// Local state, so the chip opens the page tools, their Page button opens the menu above them, and the menu's own close,
// delete and item calls shut it, leaving the tools open. The menu opens on the question when `confirm` is set, for the shots
// of the question.
type StatefulProps = Pick<React.ComponentProps<typeof PageMenu>, "title" | "canDiscard" | "disabledItems" | "only"> & {
  status?: SaveStatus;
  confirm?: boolean | "discard";
};
function Stateful({ title, status = "live", confirm = false, canDiscard, disabledItems, only }: StatefulProps) {
  const [tools, setTools] = useState(false);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const act = (action: BarAction | "tools") => {
    if (action === "tools") {
      setTools((was) => !was);
      setOpen(false);
    }
    if (action === "page") setOpen((was) => !was);
  };
  return (
    <StatusChip status={status} toolsOpen={tools} pageOpen={open} pageOnly={only !== undefined} onAction={act}>
      {open && (
        <PageMenu
          title={title}
          startConfirming={confirm}
          canDiscard={canDiscard}
          disabledItems={disabledItems}
          only={only}
          onAction={close}
          onDelete={close}
          onDiscard={close}
          onClose={close}
        />
      )}
    </StatusChip>
  );
}

const renderStateful = () => <Stateful title={sampleHeader.title} />;

type Play = NonNullable<Story["play"]>;
type PlayContext = Parameters<Play>[0];

// Reaches the open menu as a person does at a narrow width: the chip opens the page tools. Under 768 Page may rest past the
// strip's edge, so Tab (here a real focus) brings it into view by the browser's own scroll and the CSS snap, and Enter
// presses it. No script scrolls.
async function reachMenu({ canvas, canvasElement, userEvent }: PlayContext) {
  await userEvent.click(canvasElement.querySelector(".editor-chip .editor-btn")!);
  const page = canvas.getByRole("button", { name: "Page" });
  const strip = canvasElement.querySelector(".editor-scroll")!;
  const whole = () => {
    const [box, at] = [strip.getBoundingClientRect(), page.getBoundingClientRect()];
    expect(at.left).toBeGreaterThanOrEqual(box.left - 1);
    expect(at.right).toBeLessThanOrEqual(box.right + 1);
  };
  // The tools measure themselves again once their fonts have loaded; a person never presses before they have settled, so wait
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

// The walk starts here: the chip at rest, and its press opens the page tools, where Page opens the menu.
export const Default: Story = {
  render: renderStateful,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(canvas.queryByRole("button", { name: "Page" })).toBeNull();
    await expect(canvasElement.querySelector(".editor-chip .editor-btn")).toHaveAttribute("aria-expanded", "false");
  },
};

// Pressing Page opens the menu, announced as "Page menu", with focus on the first item.
export const OpenFromChip: Story = {
  render: renderStateful,
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await reachMenu(context);
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await expect(canvas.getByRole("menuitem", { name: ITEM_LABELS[0] })).toHaveFocus();
    // Page is still whole in its strip, and the menu hangs above the page tools inside the viewport.
    const bar = canvasElement.querySelector(".editor-bar")!.getBoundingClientRect();
    const layer = canvas.getByRole("menu").getBoundingClientRect();
    await expect(layer.bottom).toBeLessThanOrEqual(bar.top);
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

// Home and Photography: the bar is Page and Publish, and the menu is Exit and Discard with the one divider between them.
export const ShortMenu: Story = {
  render: () => <Stateful title="Home" status="saved" only={["exit", "discard"]} />,
  play: async (context) => {
    const { canvas, canvasElement, userEvent } = context;
    await reachMenu(context);
    const bar = [...canvasElement.querySelectorAll(".editor-bar button")].map((button) => button.textContent);
    await expect(bar).toEqual(["Page", "Publish"]);
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Exit edit mode · Esc", "Discard draft…"]);
    await expect(canvasElement.querySelectorAll(".editor-menu hr")).toHaveLength(1);
    await expect(canvas.getByRole("menuitem", { name: /^Exit/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent('Discard the draft of "Home"?');
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("menuitem", { name: "Discard draft…" })).toHaveFocus();
  },
};

// Home's menu: the password for hidden pages under its key and the whole site's lock under its padlock, then the two
// lines every page has. Every line opens with its 16px mark.
export const HomeMenu: Story = {
  args: { title: "Home", only: ["password", "site", "exit", "discard"], onPassword: fn(), onSiteLock: fn() },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Set password for hidden pages…", "Lock whole site…", "Exit edit mode · Esc", "Discard draft…"]);
    for (const mark of canvasElement.querySelectorAll('.editor-menu [role="menuitem"] > svg:first-child')) await expect(getComputedStyle(mark).width).toBe("16px");
    await expect(canvasElement.querySelectorAll('.editor-menu [role="menuitem"] > svg:first-child')).toHaveLength(4);
  },
};

// A hidden study's menu: Show in the index and Copy link sit between Settings and All case studies.
export const HiddenStudy: Story = {
  args: { title: "Atlas", onShow: fn(), copyLink: true },
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent).slice(3, 7)).toEqual(["Settings (slug, hidden, order)", "Show in the index", "Copy link", "All case studies"]);
    await userEvent.click(canvas.getByRole("menuitem", { name: "Show in the index" }));
    await expect(args.onShow).toHaveBeenCalledTimes(1);
  },
};

// Photography's menu has the same password line, in the same words, over its own Hide this page.
export const PhotographyMenu: Story = {
  args: { title: "Photography", only: ["password", "photos", "copy", "exit", "discard"], onPassword: fn(), onPhotosLock: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Set password for hidden pages…", "Hide this page…", "Exit edit mode · Esc", "Discard draft…"]);
  },
};

// Hidden, its line shows the page again under the open eye, and Copy link joins it.
export const PhotographyHidden: Story = {
  args: { title: "Photography", only: ["password", "photos", "copy", "exit", "discard"], onPassword: fn(), onPhotosLock: fn(), photosLocked: true, copyLink: true },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Set password for hidden pages…", "Show this page", "Copy link", "Exit edit mode · Esc", "Discard draft…"]);
  },
};

// Page pressed, then the harness moves a real pointer onto the item: it trades the two colors.
export const Hover: Story = {
  render: renderStateful,
  parameters: { harness: { hover: '[role="menuitem"]:nth-child(2)' } },
  play: reachMenu,
};

// Page pressed, then an arrow key moves focus on, and the item trades its two colors, as it does under the pointer.
export const Focus: Story = {
  render: renderStateful,
  play: async (context) => {
    await reachMenu(context);
    await context.userEvent.keyboard("{ArrowDown}");
    const item = context.canvas.getByRole("menuitem", { name: "Duplicate case study" });
    expectFocusTrade(item, "--ground");
    await expect(getComputedStyle(item).outlineStyle).toBe("none");
  },
};

// An item held down. The menu's controls have no look of their own for a press, so it is the one they have under a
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

// The words are the cautious ones, said whenever the menu is not told the study was never on GitHub.
// The question has the menu items' side padding (0.75rem, 12px) and a clear gap, 1rem, above its two buttons, both
// outlined pills 4px in from the layer's edge, ending at its right.
export const DeleteConfirm: Story = {
  render: () => <Stateful title={shortestTitle.title} confirm />,
  play: async (context) => {
    const { canvas } = context;
    await reachMenu(context);
    const question = canvas.getByRole("alertdialog", { name: `Delete "${shortestTitle.title}"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.` });
    await expect(question).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    const words = getComputedStyle(question.querySelector("p")!);
    await expect([words.paddingLeft, words.paddingRight, words.paddingBottom]).toEqual(["12px", "12px", "16px"]);
    const yes = canvas.getByRole("button", { name: "Delete case study" }).getBoundingClientRect();
    const layer = canvas.getByRole("alertdialog").getBoundingClientRect();
    await expect([Math.round(layer.right - yes.right), Math.round(layer.bottom - yes.bottom)]).toEqual([4, 4]);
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

// A study that is live and shown: Unpublish… sits between Discard draft… and Delete, in their group. It asks first, in
// the menu's place like Delete, with Keep it focused, and says what stays behind: an open study's text and images stay
// in the public repo. Only the second button fires its call.
export const Unpublish: Story = {
  args: { onUnpublish: fn() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(canvas.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([...ITEM_LABELS.slice(0, 7), "Unpublish…", ITEM_LABELS[7]]);
    await expect(canvasElement.querySelectorAll(".editor-menu hr")).toHaveLength(2);
    const item = () => canvas.getByRole("menuitem", { name: "Unpublish…" });
    await userEvent.click(item());
    await expect(args.onUnpublish).not.toHaveBeenCalled();
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(
      `Unpublish "${args.title}"? Its page goes offline and you keep it here. Its text and images stay in the public GitHub repo.`,
    );
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Keep it" }));
    await expect(item()).toHaveFocus();
    await userEvent.click(item());
    await userEvent.click(canvas.getByRole("button", { name: "Unpublish" }));
    await expect(args.onUnpublish).toHaveBeenCalledTimes(1);
    await expect(args.onAction).not.toHaveBeenCalled();
  },
};

// A locked study's question: its text and images were never in the public repo, so the words do not say they stay there.
export const UnpublishLocked: Story = {
  args: { onUnpublish: fn(), locked: true, startConfirming: "unpublish" },
  play: async ({ args, canvas }) => {
    const question = canvas.getByRole("alertdialog");
    await expect(question).toHaveTextContent(`Unpublish "${args.title}"? Its page goes offline and you keep it here.`);
    await expect(question).not.toHaveTextContent("GitHub");
  },
};

// A study that was never on GitHub (a draft never published, or a locked study known never to have been in the repo):
// the only question that says no copy is left.
export const DeleteNeverPublished: Story = {
  args: { never: true, startConfirming: true },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Delete "${args.title}"? It was never on GitHub, so no copy is left. This cannot be undone.`);
    await expect(canvas.getByRole("button", { name: "Keep it" })).toHaveFocus();
  },
};

// The 71-character title in the question, over the widest page tools (the button says Not saved · Retry).
export const LongestString: Story = {
  render: () => <Stateful title={stress.title} status="error" confirm />,
  play: async (context) => {
    const { canvas, canvasElement } = context;
    await reachMenu(context);
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Delete "${stress.title}"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.`);
    // The question wraps inside the viewport and never runs off its right edge.
    const box = canvasElement.querySelector(".editor-menu")!.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(0);
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

// Up and Down wrap, Home and End jump, Enter and Space press, and Esc closes the menu only: the chip never sees it.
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
    await expect(onChip).not.toHaveBeenCalled();
  },
};

// With the menu open, Esc closes it and nothing else, and focus goes back to Page. From a page tool it closes it too. Either
// way the page tools stay open.
export const EscapeClosesMenu: Story = {
  render: renderStateful,
  play: async (context) => {
    const { canvas, userEvent } = context;
    await reachMenu(context);
    const page = canvas.getByRole("button", { name: "Page" });
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(page).toHaveFocus();
    await userEvent.click(page);
    canvas.getByRole("button", { name: "Publish" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("menu")).toBeNull();
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
  },
};

// The menu is one Tab stop: Tab and Shift+Tab out of it close it, and focus moves on from the Page button.
export const TabClosesMenu: Story = {
  render: renderStateful,
  play: async (context) => {
    const { canvas, userEvent } = context;
    await reachMenu(context);
    const page = canvas.getByRole("button", { name: "Page" });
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
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent(`Delete "${args.title}"? It leaves the site and the editor for good. Published versions stay in GitHub's public history.`);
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
