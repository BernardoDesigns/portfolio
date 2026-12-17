/** Whether two pictures have the same proportions, to within a pixel of rounding. */
export function sameProportions(a: { width: number; height: number } | undefined, b: { width: number; height: number }) {
  return !!a && Math.abs(a.width / a.height - b.width / b.height) < 0.01;
}
