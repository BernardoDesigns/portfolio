import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { FileField } from "@/components/editor/FileField";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { fileField, sampleVideo, stress } from "./fixtures";
import { expectFocusLine } from "./focus-ring";
import { Selected } from "./selected";

// What the pointer menu sends when a press lands outside it. Esc with the popover open must never reach it.
const onOutside = fn();

type Props = { title: string; fields: ReactNode; onClose: () => void };

// Stands in for the cms window's wiring: the pointer menu hung under a selected block, and the menu's Settings button opening
// the popover in its slot. Esc and the popover's own close shut it. The fields hold their own values here, as the popover
// keeps none.
function Opened({ title, fields, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <Selected mode="block" onOutside={onOutside} onAction={(action) => action === "settings" && setOpen((was) => !was)} settingsOpen={open}>
      {open && (
        <SettingsPopover title={title} onClose={close}>
          {fields}
        </SettingsPopover>
      )}
    </Selected>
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

// Reached as a person does: Tab to the menu's first control, Settings, and Enter.
async function open({ canvas, userEvent }: PlayContext) {
  await userEvent.tab();
  await expect(canvas.getByRole("button", { name: "Settings" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
}

const vimeo = (
  <>
    <label>
      Vimeo link
      <input type="text" placeholder="https://vimeo.com/123456789" defaultValue={sampleVideo.vimeoUrl} />
    </label>
    <label>
      <input type="checkbox" defaultChecked />
      Loop quietly (plays on scroll in)
    </label>
    <p>Only fields you can&apos;t click on the page live here. Opened from the block&apos;s own menu, closes on Esc.</p>
  </>
);

// The popover opens under the menu with its title, and focus lands on its first field.
export const VideoSettings: Story = {
  args: { title: "Video block · Settings", fields: vimeo },
  play: async (context) => {
    await open(context);
    const { canvas, canvasElement } = context;
    const popover = canvas.getByRole("dialog", { name: "Video block · Settings" });
    await expect(popover).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Vimeo link" })).toHaveFocus();
    await expect(canvas.getByRole("checkbox", { name: "Loop quietly (plays on scroll in)" })).toBeChecked();
    // Hung under the menu, inside the viewport, and every field is a 44px control.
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
        <input type="text" placeholder="What the image shows" />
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
  args: { title: `${stress.title} · Settings`, fields: vimeo },
  play: async (context) => {
    await open(context);
    await expect(stress.title).toHaveLength(71);
    const box = context.canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await expect(box.left).toBeGreaterThanOrEqual(0);
  },
};

export const Focus: Story = {
  args: { title: "Video block · Settings", fields: vimeo },
  play: async (context) => {
    await open(context);
    expectFocusLine(context.canvas.getByRole("textbox", { name: "Vimeo link" }));
  },
};

// Tab moves on through the fields. Esc closes the popover only, focus goes back to Settings, and the menu never folds.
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
    await expect(onOutside).not.toHaveBeenCalled();
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
  },
};

// An upload built in pieces, as the cms window's image field is. The file field names the file and its action, the alt text
// is optional, each piece sits in an .editor-field, a group of images in fieldsets, and its buttons are popover controls.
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
    title: "Block settings",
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
      // An action's pill is 38px, and its target reaches past it to 44.
      await expect(box.height).toBeGreaterThanOrEqual(38);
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
