/** The boards of a pour: one for each of the 12 columns and one for each gutter. */
export const BOARDS = 14;

/**
 * Each board's turn in the pour, 0 first: the board whose middle is nearest the press goes first and the pour spreads
 * out from it, one board at a time. Two boards the same distance away go left one first.
 */
export function pourOrder(middles: readonly number[], pressedAt: number): number[] {
  const byDistance = middles.map((middle, k) => ({ k, far: Math.abs(middle - pressedAt) })).sort((a, b) => a.far - b.far || a.k - b.k);
  const turns = new Array<number>(middles.length);
  byDistance.forEach(({ k }, turn) => {
    turns[k] = turn;
  });
  return turns;
}
