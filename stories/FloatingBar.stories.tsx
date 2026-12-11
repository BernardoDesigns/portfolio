import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { FloatingBar, type BarAction, type BarMode, type Mark } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { renderRichText } from "@/lib/puck/rich-text";
import { sampleHeader } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusRing } from "./focus-ring";

const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"];
const MODES: BarMode[] = ["page", "text", "image", "block"];

const meta = {
  title: "Editor/FloatingBar",
  component: FloatingBar,
  parameters: { layout: "fullscreen" },
  args: { mode: "page", onAction: fn(), onDone: fn(), onExit: fn() },
} satisfies Meta<typeof FloatingBar>;

export default meta;
type Story = StoryObj<typeof meta>;

const names = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas.getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);

// Local state, so the walk and the morph can be tried: the buttons under the bar stand in for selecting a block,
// and Publish shows "Publishing" for a moment, then "Live". The mode prop is where it starts.
function Stateful(args: React.ComponentProps<typeof FloatingBar>) {
  const [mode, setMode] = useState(args.mode);
  const [status, setStatus] = useState(args.status);
  const [publishing, setPublishing] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const close = () => setPageOpen(false);
  const act = (action: BarAction) => {
    args.onAction(action);
    if (action === "page") setPageOpen((open) => !open);
    if (action === "publish") {
      setPublishing(true);
      setTimeout(() => {
        setPublishing(false);
        setStatus("live");
      }, 600);
    }
  };
  return (
    <>
      <FloatingBar
        {...args}
        mode={mode}
        status={status}
        publishing={publishing}
        pageOpen={pageOpen}
        onAction={act}
        onDone={() => {
          args.onDone();
          setMode("page");
        }}
      >
        {pageOpen && <PageMenu title={sampleHeader.title} onAction={close} onDelete={close} onClose={close} />}
      </FloatingBar>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "88px 16px 16px" }}>
        {MODES.map((id) => (
          <button
            key={id}
            type="button"
            className="editor-btn"
            data-switch={id}
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              close();
            }}
          >
            {`${id[0].toUpperCase()}${id.slice(1)} mode`}
          </button>
        ))}
      </div>
    </>
  );
}

export const Default: Story = {
  args: { canUndo: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
    await expect(canvasElement.querySelectorAll(".editor-bar")).toHaveLength(1);
    // Tab order is this order, left to right.
    await expect(names(canvas)).toEqual(["Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    await expect(canvas.getByRole("status")).toHaveTextContent("Saved · draft");
    await expect(canvas.getByRole("button", { name: "Desktop preview" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Tablet preview" })).toHaveAttribute("aria-pressed", "false");
  },
};

// The harness moves a real pointer onto the control: it trades the two colors.
export const Hover: Story = { args: { canUndo: true }, parameters: { harness: { hover: '[aria-label="Tablet preview"]' } } };

// Tab reaches the first control, ringed in --ground inside it. Publish is a Poured grey fill, so its ring is --fg.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Phone preview" }), undefined, "--ground");
    for (let i = 0; i < 6; i++) await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Publish" }), undefined, "--fg");
  },
};

// A mark that is on: a 1px Poured grey outline and aria-pressed.
export const Active: Story = {
  args: { mode: "text", marks: ALL_MARKS, activeMarks: ["bold", "link"] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Link" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Italic" })).toHaveAttribute("aria-pressed", "false");
  },
};

// The first block: Move up is disabled by its prop, keeps focus and fires nothing.
export const Disabled: Story = {
  args: { mode: "block", canMoveUp: false },
  play: async ({ canvas, userEvent, args }) => {
    const up = canvas.getByRole("button", { name: "Move up" });
    await expect(up).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(up);
    await expect(args.onAction).not.toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Move down" })).not.toHaveAttribute("aria-disabled");
  },
};

export const ErrorState: Story = {
  name: "Error",
  args: { status: "error", canUndo: true },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Not saved");
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onAction).toHaveBeenCalledWith("retry");
  },
};

export const NotSaved: Story = { args: { status: "error" } };

// Publish reads "Publishing" and keeps its place in the tab order while it waits.
export const Waiting: Story = {
  args: { status: "unpublished", publishing: true },
  play: async ({ canvas, userEvent, args }) => {
    const publish = canvas.getByRole("button", { name: "Publishing" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(publish);
    await expect(args.onAction).not.toHaveBeenCalled();
  },
};

export const PageMode: Story = { args: { device: "tablet", canUndo: true, canRedo: true, status: "unpublished" } };

export const SavedDraft: Story = { args: { status: "saved" } };

export const Saving: Story = { args: { status: "saving" } };

export const UnpublishedChanges: Story = { args: { status: "unpublished" } };

export const Live: Story = {
  args: { status: "live" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Live");
    await expect(canvas.getByRole("button", { name: "Publish" })).toHaveAttribute("aria-disabled", "true");
  },
};

// The bar morph's film starts from this story: the mode switch under the bar stands in for selecting text.
export const TextMode: Story = {
  args: { mode: "text", marks: ALL_MARKS },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button").slice(0, 8).map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "H2", "H3", "Bold", "Italic", "Link", "List", "Quote", "Clear",
    ]);
    await expect(canvas.getByRole("button", { name: "Done" })).toBeVisible();
  },
};

// A heading block passes no List, so none shows.
export const TextModeHeadingBlock: Story = {
  args: { mode: "text", marks: ["h2", "h3", "bold", "italic", "link", "quote", "clear"], activeMarks: ["h2"] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "List" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "H2" })).toHaveAttribute("aria-pressed", "true");
  },
};

// The widest bar: no label wraps, and from 768 up the controls fit with nothing to scroll.
// Under 768 they scroll sideways and Done stays at the right end.
export const ImageMode: Story = {
  args: { mode: "image", size: "wide" },
  play: async ({ canvas, canvasElement }) => {
    const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
    for (const button of canvas.getAllByRole("button")) expect(button.getBoundingClientRect().height).toBeLessThan(60);
    // The bar's width follows its track, so it may still be moving to a font that has just loaded.
    if (window.innerWidth >= 768) await waitFor(() => expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth));
    else await expect(canvas.getByRole("button", { name: "Done" }).getBoundingClientRect().right).toBeLessThanOrEqual(bar.getBoundingClientRect().right + 1);
    await expect(canvas.getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Inline" })).toHaveAttribute("aria-pressed", "false");
  },
};

export const BlockMode: Story = { args: { mode: "block" } };

// Over the Ink header wall the bar keeps its Poured grey outline, so it still reads.
export const BarOverHeaderWall: Story = {
  decorators: [caseStudyFrame],
  args: { status: "unpublished" },
  render: (args) => (
    <>
      <FloatingBar {...args} />
      <CaseStudyHeader
        title={sampleHeader.title}
        client={sampleHeader.client}
        role={sampleHeader.role}
        year={sampleHeader.year}
        summary={renderRichText(sampleHeader.summary)}
        cover={sampleHeader.cover}
      />
    </>
  ),
};

// Changing the mode changes the one bar in place and announces the new mode.
export const ModeMorph: Story = {
  args: { mode: "page", marks: ALL_MARKS },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const bar = canvasElement.querySelector(".editor-bar");
    await userEvent.click(canvas.getByRole("button", { name: "Text mode" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Done" })).toBeVisible());
    await expect(canvasElement.querySelectorAll(".editor-bar")).toHaveLength(1);
    await expect(canvasElement.querySelector(".editor-bar")).toBe(bar);
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBe(bar);
    await expect(canvasElement.querySelector("[aria-live=polite]")).toHaveTextContent("Text tools");
    await expect(getComputedStyle(bar!).transitionDuration).toBe("0.32s");
  },
};

// Esc with focus in the bar and nothing open: Done in the tool modes, Exit in page mode. The kit discards nothing.
export const EscapeInTextMode: Story = {
  args: { mode: "text", marks: ALL_MARKS },
  play: async ({ userEvent, args }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    await expect(args.onDone).toHaveBeenCalledTimes(1);
    await expect(args.onExit).not.toHaveBeenCalled();
  },
};

export const EscapeInPageMode: Story = {
  play: async ({ userEvent, args }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    await expect(args.onExit).toHaveBeenCalledTimes(1);
    await expect(args.onDone).not.toHaveBeenCalled();
  },
};

// The walk starts here with nothing pressed: it opens on "Unpublished changes", and a publish shows "Publishing", then "Live".
export const PublishFlow: Story = {
  args: { status: "unpublished", canUndo: true },
  render: (args) => <Stateful {...args} />,
};

// The same story, pressed by a play function that checks each step.
export const PublishFlowSteps: Story = {
  ...PublishFlow,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Unpublished changes");
    await userEvent.click(canvas.getByRole("button", { name: "Publish" }));
    await expect(canvas.getByRole("button", { name: "Publishing" })).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Live"));
    await expect(canvas.getByRole("button", { name: "Publish" })).toHaveAttribute("aria-disabled", "true");
  },
};
