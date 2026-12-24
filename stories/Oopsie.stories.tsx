import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";
import { ConstructionPage } from "@/components/oopsie/ConstructionPage";
import { BUILT } from "@/components/oopsie/ConstructionStage";
import { NotFoundPage } from "@/components/oopsie/NotFoundPage";
import { SiteFrame } from "@/components/SiteFrame";

// The two pages of one screen that play with the fingerprint: the 404, and the one a locked site shows.
const meta = {
  title: "Pages/Oopsie",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ready = (canvasElement: HTMLElement) => waitFor(() => expect(canvasElement.querySelector("[data-ready]")).not.toBeNull(), { timeout: 5000 });

// A press gathers the print into 404 and a second one sends it home.
export const NotFound: Story = {
  render: () => <NotFoundPage />,
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    const room = canvasElement.querySelector("main")!;
    await userEvent.click(canvas.getByRole("button", { name: "Press the print" }));
    await expect(room).toHaveAttribute("data-gathered");
    await userEvent.click(canvas.getByRole("button", { name: "Put it back" }));
    await expect(room).not.toHaveAttribute("data-gathered");
  },
};

export const UnderConstruction: Story = {
  render: () => (
    <SiteFrame>
      <ConstructionPage />
    </SiteFrame>
  ),
};

// Built with the keyboard alone: ten presses, ten bands. The last line is said once to a screen reader.
export const Built: Story = {
  ...UnderConstruction,
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    const print = canvas.getByRole("button", { name: /fingerprint/ });
    // A key's click carries no count, which is how the page tells it from a pointer's.
    for (let press = 0; press < 10; press++) await fireEvent.click(print, { detail: 0 });
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(BUILT), { timeout: 3000 });
    await expect(canvas.getByRole("button", { name: "Start over" })).toBeVisible();
  },
};
