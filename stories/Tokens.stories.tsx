import type { Meta, StoryObj } from "@storybook/nextjs-vite";

const label = "font-mono text-[length:var(--type-mono-min)]";

// The page paints no ground of its own: only <html> does, so the grain layer
// behind the content shows through. Swatches are small fixed tiles.
function Swatches({ theme }: { theme: "light" | "dark" }) {
  const dark = theme === "dark";
  const ground = dark ? "bg-ink text-poured" : "bg-poured text-ink";
  const type = dark ? "bg-poured text-ink" : "bg-ink text-poured";
  const tile = `${label} h-16 w-40 p-2 outline outline-[length:var(--rule-divider)] outline-fg`;
  return (
    <section>
      <h2 className={`${label} font-bold`}>Swatches, {theme} theme</h2>
      <div className="mt-3 flex flex-wrap gap-4">
        <div className={`${tile} ${ground}`}>Ground: {dark ? "Ink" : "Poured grey"}</div>
        <div className={`${tile} ${type}`}>Type: {dark ? "Poured grey" : "Ink"}</div>
      </div>
    </section>
  );
}

function TokensPage({ theme, grain }: { theme: string; grain: string }) {
  return (
    <main className="p-6 text-fg">
      <h1 className="font-display uppercase" style={{ fontSize: "var(--type-heading-min)", lineHeight: "var(--leading-row)" }}>
        Tokens
      </h1>
      <p className={`${label} mt-4`}>Theme: {theme}</p>
      <p className={label}>Grain: {grain}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Swatches theme="light" />
        <Swatches theme="dark" />
      </div>

      <section className="mt-8">
        <h2 className={`${label} font-bold`}>Anton, 400, smallest and largest</h2>
        <p className="font-display uppercase" style={{ fontSize: "var(--type-heading-min)", lineHeight: "var(--leading-row)" }}>
          Heading size
        </p>
        <p className="font-display uppercase" style={{ fontSize: "var(--type-mast-max)", lineHeight: "var(--leading-mast)" }}>
          AB
        </p>
        <h2 className={`${label} mt-4 font-bold`}>Archivo, 400 and 600, smallest and largest</h2>
        <p className="font-sans" style={{ fontSize: "var(--type-body-min)" }}>
          Body smallest, <strong className="font-semibold">emphasis</strong>
        </p>
        <p className="font-sans" style={{ fontSize: "var(--type-sentence-max)" }}>
          Home sentence largest, <strong className="font-semibold">emphasis</strong>
        </p>
        <h2 className={`${label} mt-4 font-bold`}>JetBrains Mono, 400 and 700, smallest and largest</h2>
        <p className="font-mono" style={{ fontSize: "var(--type-mono-min)" }}>
          Caption smallest, <b>bold</b>
        </p>
        <p className="font-mono" style={{ fontSize: "var(--type-mono-max)" }}>
          Caption largest, <b>bold</b>
        </p>
      </section>

      <section className="mt-8">
        <h2 className={`${label} font-bold`}>The 12 seams</h2>
        <div className="seam mt-2 h-32" />
      </section>

      <section className="mt-8">
        <h2 className={`${label} font-bold`}>Focus</h2>
        <button type="button" className={`${label} mt-2 px-3 py-2 outline outline-[length:var(--rule-divider)]`}>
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
