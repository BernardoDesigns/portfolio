import { isValidElement, type ReactNode } from "react";

/**
 * Splits a metric value for display: everything up to the last digit is the number, a leading sign included, and
 * everything after it is the unit ("+17.3%" is "+17.3" and "%", "14+ min" is "14" and "+ min"). A value with no
 * digit, or nothing after its last digit, has no unit.
 */
export function splitMetric(value: string): { number: string; unit: string } {
  const match = /^([^]*\d)(\D+)$/.exec(value);
  return match ? { number: match[1], unit: match[2] } : { number: value, unit: "" };
}

/** The value as the page sets it: its unit smaller and raised to the top of the digits. */
function Split({ value }: { value: string }) {
  const { number, unit } = splitMetric(value);
  if (!unit) return value;
  return (
    <>
      {number}
      <span className="metric-unit">{unit}</span>
    </>
  );
}

/**
 * A metric's value, with its unit raised. Display only: the stored value is the string as typed, and the text reads as
 * one value. On /edit the value is Puck's in-place field, which saves whatever text it holds, so the split never goes
 * inside it: the field stays whole and the split is drawn over it, hidden from screen readers, until the field takes
 * the caret (app/globals.css, .metric-edit). The wrapper is there with no unit too, so typing one never remounts the
 * field. Any other node renders as it is.
 */
export function MetricValue({ value }: { value: ReactNode }) {
  if (typeof value === "string") return <Split value={value} />;
  if (!isValidElement<{ value?: unknown }>(value) || typeof value.props.value !== "string") return value;
  return (
    <span className="metric-edit">
      <span className="metric-field">{value}</span>
      <span className="metric-shown" aria-hidden="true">
        <Split value={value.props.value} />
      </span>
    </span>
  );
}
