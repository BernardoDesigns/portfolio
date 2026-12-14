import type { ReactNode } from "react";

/**
 * Splits a metric value for display: everything up to the last digit is the number, a leading sign included, and
 * everything after it is the unit ("+17.3%" is "+17.3" and "%", "14+ min" is "14" and "+ min"). A value with no
 * digit, or nothing after its last digit, has no unit.
 */
export function splitMetric(value: string): { number: string; unit: string } {
  const match = /^([^]*\d)(\D+)$/.exec(value);
  return match ? { number: match[1], unit: match[2] } : { number: value, unit: "" };
}

/**
 * A metric's value, with its unit set smaller and raised to the top of the digits. Display only: the stored value is
 * the string as typed, and the text reads as one value. On /edit the value is an in-place field (not a string), which
 * renders as it is, so typing never meets the split.
 */
export function MetricValue({ value }: { value: ReactNode }) {
  if (typeof value !== "string") return value;
  const { number, unit } = splitMetric(value);
  if (!unit) return value;
  return (
    <>
      {number}
      <span className="metric-unit">{unit}</span>
    </>
  );
}
