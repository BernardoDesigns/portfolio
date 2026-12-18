import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { SignInDialog } from "@/components/editor/SignInDialog";
import { expectFocusLine, expectFocusPill } from "./focus-ring";

const WRONG = "That password is wrong.";

const meta = {
  title: "Editor/SignInDialog",
  component: SignInDialog,
  parameters: { layout: "fullscreen" },
  args: { onSubmit: fn(), onClose: fn() },
} satisfies Meta<typeof SignInDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("dialog", { name: "Edit mode" })).toBeVisible();
    await expect(canvas.getByText("⌘ ⇧ E")).toBeVisible();
    await expect(canvas.getByText("You stay on this case study. Cancel closes this and nothing changes.")).toBeVisible();
    await expect(canvas.getByLabelText("Password")).toHaveFocus();
  },
};

// The harness moves a real pointer onto the button: it stays pink and gains the underscore.
export const Hover: Story = { parameters: { harness: { hover: "button" } } };

// Focus opens on the field, whose line is 2px. Tab then moves it to each button, whose own outline is 2px.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    expectFocusLine(canvas.getByLabelText("Password"));
    await userEvent.tab();
    expectFocusPill(canvas.getByRole("button", { name: "Start editing" }), "--fg");
    await userEvent.tab();
    expectFocusPill(canvas.getByRole("button", { name: "Cancel" }), "--fg");
  },
};

export const Disabled: Story = {
  args: { waiting: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Checking…" })).toHaveAttribute("aria-disabled", "true");
  },
};

export const Waiting: Story = {
  args: { waiting: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Checking…" })).toHaveAttribute("aria-disabled", "true");
    await expect(canvas.getByLabelText("Password")).toHaveAttribute("readonly");
  },
};

export const ErrorState: Story = {
  name: "Error",
  args: { error: WRONG },
  play: async ({ canvas }) => {
    const field = canvas.getByLabelText("Password");
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription(WRONG);
    await expect(canvas.getByRole("alert")).toHaveTextContent(WRONG);
  },
};

// A message from the server can be long. It wraps beside the icon and the dialog grows downward.
export const LongError: Story = {
  args: { error: `${WRONG} Check that caps lock is off, that you are using the password for this site and not your email, and try again in a minute if you have tried several times.` },
};

// Local state, so the walk can try it: a submit shows the waiting state for a moment, then the error line.
// The walk starts on this story with nothing typed, so it has no play function of its own.
function WrongPassword(args: React.ComponentProps<typeof SignInDialog>) {
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <SignInDialog
      {...args}
      waiting={waiting}
      error={error}
      onSubmit={(password) => {
        args.onSubmit(password);
        setError(undefined);
        setWaiting(true);
        setTimeout(() => {
          setWaiting(false);
          setError(WRONG);
        }, 400);
      }}
    />
  );
}

export const SignInWrongPassword: Story = { render: (args) => <WrongPassword {...args} /> };

// The same story, typed and submitted by a play function that checks each step.
export const WrongPasswordFlow: Story = {
  render: (args) => <WrongPassword {...args} />,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByLabelText("Password"), "wrong");
    await userEvent.click(canvas.getByRole("button", { name: "Start editing" }));
    await expect(args.onSubmit).toHaveBeenCalledWith("wrong");
    const button = canvas.getByRole("button", { name: "Checking…" });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveFocus();
    await waitFor(() => expect(canvas.getByRole("alert")).toHaveTextContent(WRONG));
    await waitFor(() => expect(canvas.getByLabelText("Password")).toHaveFocus());
  },
};

// Phone width, with the page named. A touch screen has no keys, so the shortcut goes. Storybook cannot emulate hover: none, so
// on a desktop the shortcut still shows here: open it on a phone, or in device emulation.
export const Touch: Story = {
  args: { place: "this page" },
  parameters: { viewport: { options: { phone: { name: "Phone", styles: { width: "375px", height: "812px" } } } } },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("You stay on this page. Cancel closes this and nothing changes.")).toBeVisible();
    const keys = getComputedStyle(canvas.getByText("⌘ ⇧ E").parentElement!).display;
    await expect(keys === "none").toBe(matchMedia("(hover: none), (pointer: coarse)").matches);
  },
};

// Esc, a press on the backdrop and Cancel all call onClose.
export const Dismiss: Story = {
  play: async ({ canvas, userEvent, args }) => {
    // A synthetic Escape does not make the browser fire the dialog's cancel event, so send the event the key would.
    canvas.getByRole("dialog").dispatchEvent(new Event("cancel", { cancelable: true }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    // A press that starts in the field and is released over the backdrop does not close it.
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: canvas.getByLabelText("Password") },
      { keys: "[/MouseLeft]", target: canvas.getByRole("dialog") },
    ]);
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole("dialog"));
    await expect(args.onClose).toHaveBeenCalledTimes(2);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await expect(args.onClose).toHaveBeenCalledTimes(3);
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};
