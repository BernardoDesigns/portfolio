import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Seams } from "@/components/Seams";

const label = "font-mono text-[length:var(--type-mono-min)]";
const title = "slab pt-2 font-display uppercase";
const titleSize = { fontSize: "var(--type-heading-min)", lineHeight: "var(--leading-statement)" };

// The page paints no ground of its own: only <html> does, so the grain layer
// behind the content shows through. Swatches are small fixed tiles.
function Swatches({ theme }: { theme: "light" | "dark" }) {
  const dark = theme === "dark";
  const ground = dark ? "bg-ink text-poured" : "bg-poured text-ink";
  const type = dark ? "bg-poured text-ink" : "bg-ink text-poured";
  const tile = `${label} h-16 w-40 p-2 outline outline-[length:var(--rule-divider)] outline-fg`;
  return (
    <div>
      <p className={`${label} font-bold`}>{dark ? "Dark" : "Light"} theme</p>
      <div className="mt-3 flex flex-wrap gap-4">
        <div className={`${tile} ${ground}`}>Ground: {dark ? "Ink" : "Poured grey"}</div>
        <div className={`${tile} ${type}`}>Type: {dark ? "Poured grey" : "Ink"}</div>
      </div>
    </div>
  );
}

function TokensPage({ theme, grain }: { theme: string; grain: string }) {
  return (
    <main className="p-6 text-fg">
      <h1 className={title} style={titleSize}>
        Tokens
      </h1>
      <p className={`${label} mt-4`}>Theme: {theme}</p>
      <p className={label}>Grain: {grain}</p>

      <section className="mt-8">
        <h2 className={title} style={titleSize}>
          Colors
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Swatches theme="light" />
          <Swatches theme="dark" />
        </div>
      </section>

      <section className="mt-8">
        <h2 className={title} style={titleSize}>
          Type
        </h2>
        <p className={`${label} mt-4 font-bold`}>Anton, 400, smallest and largest</p>
        <p className="mt-3 font-display uppercase" style={titleSize}>
          Heading size, stacked
          <br />
          statement
        </p>
        <p className="mt-10 font-display uppercase" style={{ fontSize: "var(--type-mast-max)", lineHeight: "var(--leading-mast)" }}>
          AB
        </p>
        <p className={`${label} mt-10 font-bold`}>Archivo, 400 and 600, smallest and largest</p>
        <p className="font-sans" style={{ fontSize: "var(--type-body-min)" }}>
          Body smallest, <strong className="font-semibold">emphasis</strong>
        </p>
        <p className="font-sans" style={{ fontSize: "var(--type-sentence-max)" }}>
          Home sentence largest, <strong className="font-semibold">emphasis</strong>
        </p>
        <p className={`${label} mt-4 font-bold`}>JetBrains Mono, 400 and 700, smallest and largest</p>
        <p className="font-mono" style={{ fontSize: "var(--type-mono-min)" }}>
          Caption smallest, <b>bold</b>
        </p>
        <p className="font-mono" style={{ fontSize: "var(--type-mono-max)" }}>
          Caption largest, <b>bold</b>
        </p>
      </section>

      <section className="mt-8">
        <h2 className={title} style={titleSize}>
          Seams
        </h2>
        {/* A translated box holds a fixed layer, so the sample draws the seam layer at the box's own size. */}
        <div className="mt-4 h-32 translate-x-0">
          <Seams />
        </div>
      </section>

      <section className="mt-8">
        <h2 className={title} style={titleSize}>
          Rules
        </h2>
        <p className={`${label} mt-4`}>Slab, 6px</p>
        <div className="slab" />
        <p className={`${label} mt-4`}>Outline, 2px</p>
        <div className="border-t-[length:var(--rule-outline)] border-fg" />
        <p className={`${label} mt-4`}>Divider, 1px</p>
        <div className="border-t-[length:var(--rule-divider)] border-fg" />
      </section>

      <section className="mt-8">
        <h2 className={title} style={titleSize}>
          Focus
        </h2>
        <button type="button" className={`${label} mt-4 px-3 py-2 outline outline-[length:var(--rule-divider)]`}>
          Focus target
        </button>
      </section>
    </main>
  );
}

const meta = {
  title: "Tokens",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }) => <TokensPage theme={String(globals.theme)} grain={String(globals.grain)} />,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await canvas.getByRole("button", { name: "Focus target" }).focus();
  },
};

export const GrainOff: Story = { globals: { grain: "off" } };
