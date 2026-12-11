/**
 * Where a block dragged by its handle lands: the place among the others that its middle was let go at.
 * `middles` holds every block's vertical middle at rest, in page order; `from` is the dragged block's index and
 * `distance` how far down (negative: up) it was carried, in px. The answer is its index once moved.
 */
export function dropIndex(middles: number[], from: number, distance: number): number {
  const at = middles[from] + distance;
  return middles.filter((middle, index) => index !== from && middle < at).length;
}
