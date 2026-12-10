import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ThemeSwitch, useTheme } from "@/components/ThemeSwitch";
import { expectFocusRing } from "./focus-ring";

// The text under the switch reads the page's theme, so it matches after every press.
function Demo() {
  const theme = useTheme();
  return (
    <div>
      <ThemeSwitch />
      <p className="mt-2 font-mono text-[length:var(--type-mono-min)]">Theme: {theme}</p>
    </div>
  );
}

const meta = {
  title: "ThemeSwitch",
  component: ThemeSwitch,
  parameters: { layout: "padded" },
  render: () => <Demo />,
} satisfies Meta<typeof ThemeSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// Starts at the other end, then one click lands on the theme the Theme global
// names, so the pressed picture is the same theme the render harness asks for.
export const Pressed: Story = {
  play: async ({ canvas, userEvent }) => {
    const root = document.documentElement;
    const target = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", target === "dark" ? "light" : "dark");
    await canvas.findByText(`Theme: ${target === "dark" ? "light" : "dark"}`);
    const toggle = canvas.getByRole("switch", { name: "Dark theme" });
    await userEvent.click(toggle);
    await canvas.findByText(`Theme: ${target}`);
    expect(root.getAttribute("data-theme")).toBe(target);
    expect(toggle.getAttribute("aria-checked")).toBe(String(target === "dark"));
  },
};

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("switch", { name: "Dark theme" }));
  },
};
