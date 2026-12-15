import type { Adjustment } from "@/lib/media/recipe";

export const LIGHTS: [Adjustment, string][] = [
  ["brightness", "Brightness"],
  ["contrast", "Contrast"],
  ["black", "Black level"],
  ["saturation", "Saturation"],
  ["warmth", "Warmth"],
  ["exposure", "Exposure"],
];

const STEPS: Record<string, number> = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 };
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");

type Props = { label: string; value: number; onChange: (value: number) => void };

// One light slider, -100 to 100, filled from its centre tick. The arrows step 1 and Shift with an arrow 10. A double-click
// puts it back to 0.
export function LightSlider({ label, value, onChange }: Props) {
  return (
    <div className="editor-light">
      <span aria-hidden="true">{label}</span>
      <span aria-hidden="true">{signed(value)}</span>
      <span className="editor-light-track" aria-hidden="true">
        <span style={{ left: `${50 + Math.min(0, value) / 2}%`, width: `${Math.abs(value) / 2}%` }} />
      </span>
      <input
        type="range"
        min={-100}
        max={100}
        value={value}
        aria-label={label}
        aria-valuetext={signed(value)}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={() => onChange(0)}
        onKeyDown={(event) => {
          const step = STEPS[event.key];
          if (!step || !event.shiftKey) return;
          event.preventDefault();
          onChange(Math.min(100, Math.max(-100, value + step)));
        }}
      />
    </div>
  );
}
