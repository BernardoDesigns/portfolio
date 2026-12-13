import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { FileField } from "@/components/editor/FileField";
import { FloatingBar } from "@/components/editor/FloatingBar";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { fileField, sampleHeader, sampleVideo } from "./fixtures";
import { expectFocusRing } from "./focus-ring";

const onExit = fn();

type Props = { title: string; fields: ReactNode; onClose: () => void };

// Stands in for the bar's parent: the bar's Settings button opens the popover in its slot, and Esc and the popover's own
// close shut it. The fields hold their own values here, as the popover keeps none.
function Opened({ title, fields, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <FloatingBar mode="block" onAction={(action) => action === "settings" && setOpen((was) => !was)} onDone={fn()} onExit={onExit}>
      {open && (
        <SettingsPopover title={title} onClose={close}>
          {fields}
        </SettingsPopover>
      )}
    </FloatingBar>
  );
}

const meta = {
  title: "Editor/SettingsPopover",
  component: Opened,
  parameters: { layout: "fullscreen" },
  args: { onClose: fn() },
} satisfies Meta<typeof Opened>;

export default meta;
type Story = StoryObj<typeof meta>;

type PlayContext = Parameters<NonNullable<Story["play"]>>[0];

// Reached as a person does: Tab to the bar's first control, Settings, and Enter.
async function open({ canvas, userEvent }: PlayContext) {
  await userEvent.tab();
  await expect(canvas.getByRole("button", { name: "Settings" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
}

const vimeo = (
  <>
    <label>
      Vimeo link
      <input type="text" defaultValue={sampleVideo.vimeoUrl} />
    </label>
    <label>
      <input type="checkbox" defaultChecked />
      Loop quietly (plays on scroll in)
    </label>
    <p>Only fields you can&apos;t click on the page live here. Opened from the block&apos;s own bar, closes on Esc.</p>
  </>
);

// The popover opens under the bar with its title, and focus lands on its first field.
export const VideoSettings: Story = {
  args: { title: "Video block · Settings", fields: vimeo },
  play: async (context) => {
    await open(context);
    const { canvas, canvasElement } = context;
    const popover = canvas.getByRole("dialog", { name: "Video block · Settings" });
    await expect(popover).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Vimeo link" })).toHaveFocus();
    await expect(canvas.getByRole("checkbox", { name: "Loop quietly (plays on scroll in)" })).toBeChecked();
    // Hung under the bar, inside the viewport, and every field is a 44px control.
    await expect(popover.getBoundingClientRect().top).toBeGreaterThanOrEqual(canvasElement.querySelector(".editor-bar")!.getBoundingClientRect().bottom);
    await expect(popover.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
    await expect(popover.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await expect(canvas.getByRole("textbox").getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(canvas.getByRole("checkbox").closest("label")!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(popover.getBoundingClientRect().height).toBeGreaterThan(0);
  },
};

export const SlugAndHidden: Story = {
  args: {
    title: "Page · Settings",
    fields: (
      <>
        <label>
          Slug
          <input type="text" defaultValue="redesigning-onboarding-for-enterprise-clinics" />
        </label>
        <label>
          <input type="checkbox" />
          Hidden from the work list
        </label>
        <label>
          Order
          <input type="text" defaultValue="3" />
        </label>
      </>
    ),
  },
  play: open,
};

export const AltText: Story = {
  args: {
    title: "Image block · Alt text",
    fields: (
      <label>
        Alt text
        <input type="text" defaultValue="Placeholder screen of the booking flow" />
      </label>
    ),
  },
  play: open,
};

export const Link: Story = {
  args: {
    title: "Link · Settings",
    fields: (
      <label>
        Link
        <input type="text" defaultValue="https://example.com/" />
      </label>
    ),
  },
  play: open,
};

// The title at its longest (the 71-character case study title) wraps inside the popover and never widens it.
export const LongestString: Story = {
  args: { title: `${sampleHeader.title} · Settings`, fields: vimeo },
  play: async (context) => {
    await open(context);
    const box = context.canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await expect(box.left).toBeGreaterThanOrEqual(0);
  },
};

export const Focus: Story = {
  args: { title: "Video block · Settings", fields: vimeo },
  play: async (context) => {
    await open(context);
    expectFocusRing(context.canvas.getByRole("textbox", { name: "Vimeo link" }), undefined, "--ground");
  },
};

// Tab moves on through the fields. Esc closes the popover only, focus goes back to Settings, and the bar never sees the key.
export const EscapeClosesPopover: Story = {
  args: { title: "Video block · Settings", fields: vimeo },
  play: async (context) => {
    const { canvas, userEvent, args } = context;
    await open(context);
    await userEvent.tab();
    await expect(canvas.getByRole("checkbox")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Settings" })).toHaveFocus();
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await expect(onExit).not.toHaveBeenCalled();
  },
};

// An upload built in pieces, as the cms window's image field is. The file field names the file and its action, the alt text
// is optional, each piece sits in an .editor-field, a gallery's images in fieldsets, and its buttons are popover controls.
const upload = (n: number) => (
  <div className="editor-field">
    <FileField label="Image" hasFile fileName={fileField.short} accept={fileField.accept} onPick={fn()} status={fileField.uploaded} />
    <label htmlFor={`alt-${n}`}>Alt text</label>
    <input id={`alt-${n}`} type="text" defaultValue="The intake screen, with the clinic picker open" />
    <p>Say what the image shows, for someone who can&apos;t see it.</p>
  </div>
);

export const UploadFields: Story = {
  args: {
    title: "Gallery block · Settings",
    fields: (
      <>
        <fieldset>
          <legend>Image 1</legend>
          {upload(1)}
          <button type="button" className="editor-btn">Remove image 1</button>
        </fieldset>
        <button type="button" className="editor-btn">Add an image</button>
        <label>
          <input type="checkbox" defaultChecked />
          Show as a grid
        </label>
      </>
    ),
  },
  play: async (context) => {
    await open(context);
    const { canvas, canvasElement } = context;
    for (const name of ["Remove image 1", "Add an image"]) {
      const box = canvas.getByRole("button", { name }).getBoundingClientRect();
      await expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await expect(canvas.getByRole("checkbox")).toBeChecked();
    // The file field says what is there and what a press does, inside the popover's width.
    await expect(canvas.getByText("Replace file")).toBeVisible();
    await expect(canvas.getByText(fileField.short)).toBeVisible();
    await expect(canvas.getByRole("status")).toHaveTextContent(fileField.uploaded);
    const popover = canvas.getByRole("dialog").getBoundingClientRect();
    await expect(canvasElement.querySelector(".editor-file-row")!.getBoundingClientRect().right).toBeLessThanOrEqual(popover.right);
  },
};
