import type { ComponentType } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";
import { StatusChip } from "@/components/editor/PointerMenu";
import type { SaveStatus } from "@/components/editor/types";
import { CaseShell } from "@/components/case/CaseShell";
import { SiteFrame } from "@/components/SiteFrame";
import editMeta from "./EditPage.stories";

// The states of edit mode's frame (docs/specs/edit-frame.md): a case study in edit mode, wearing the site's bar and footer
// as the public page does. The article is the editor's own page without its bar, and the publish bar is the kit's StatusChip.
const Article = editMeta.component as ComponentType<{ kit?: boolean }>;

function Frame({ status }: { status: SaveStatus }) {
  return (
    <SiteFrame>
      <CaseShell editing>
        <Article kit={false} />
      </CaseShell>
      <StatusChip status={status} onAction={() => {}} />
    </SiteFrame>
  );
}

const meta = {
  title: "Editor/Edit mode keeps the frame",
  component: Frame,
  args: { status: "saved" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Frame>;

export default meta;
type Story = StoryObj<typeof meta>;

const link = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLAnchorElement>(".site-nav-link[href='/edit#work']")!;

// The bar and footer sit around the article, and the bar's links stay in edit mode.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".site-nav")).not.toBeNull();
    await expect(canvasElement.querySelector(".site-foot")).not.toBeNull();
    await expect(canvasElement.querySelector(".site-nav-link[href='/edit']")).toHaveAttribute("target", "_top");
    await expect(link(canvasElement)).toHaveAttribute("target", "_top");
  },
};

export const Hover: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.hover(link(canvasElement));
  },
};

export const Focus: Story = {
  play: async ({ canvasElement }) => {
    link(canvasElement).focus();
    await expect(link(canvasElement)).toHaveFocus();
  },
};

// 320 wide is the narrowest place the bar and footer sit.
export const LeastRoom: Story = {
  parameters: { viewport: { options: { narrow: { name: "320", styles: { width: "320px", height: "700px" } } } } },
  globals: { viewport: { value: "narrow" } },
};

// A save failed: the publish bar reads Not saved · Retry, and the page stays.
export const Error: Story = {
  args: { status: "error" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".editor-chip-words")).toHaveTextContent("Not saved");
  },
};

// A bar link was pressed with an edit still saving: the bar reads Saving and the page waits.
export const LeavingWhileSaving: Story = {
  args: { status: "saving" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".editor-chip-words")).toHaveTextContent(/Saving/);
  },
};
