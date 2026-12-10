import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SlabHeading } from "@/components/SlabHeading";

const meta = {
  title: "SlabHeading",
  component: SlabHeading,
  parameters: { layout: "padded" },
  args: { as: "h2", children: "Selected work" },
} satisfies Meta<typeof SlabHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const PageHeading: Story = { args: { as: "h1", size: "var(--type-mast-min)", children: "Work" } };

// The opt-in section size: clamp(36px, 5vw, 64px), picked by a class and not by a style attribute.
export const SectionVariant: Story = { args: { variant: "section", children: "Front desks were booking by memory" } };

// Selected text: the foreground color as ground, the ground color as type.
export const Selection: Story = {
  play: async ({ canvas }) => {
    getSelection()?.selectAllChildren(canvas.getByRole("heading"));
  },
};

export const Levels: Story = {
  render: () => (
    <div className="space-y-6">
      <SlabHeading as="h1">Level one</SlabHeading>
      <SlabHeading as="h2">Level two</SlabHeading>
      <SlabHeading as="h3">Level three</SlabHeading>
    </div>
  ),
};

// The slab on a footer element holding one line of mono text. No footer component.
export const Footer: Story = {
  render: () => (
    <footer className="slab pt-2 font-mono text-[length:var(--type-mono-min)]">One line of footer text</footer>
  ),
};
