/**
 * Advance widths of Anton for U+0021 to U+007E, in font units, 2048 to the em. Taken once from app/fonts/Anton-Latin.woff2:
 * its brotli stream unpacked, then head (unitsPerEm), hhea (numberOfHMetrics), cmap (format 4) and hmtx read for each code
 * point. Never read at runtime. The headline is capitals, so only the capitals, digits and punctuation are measured.
 */
const UNITS_PER_EM = 2048;
// prettier-ignore
const ADVANCE = [
  469, 878, 1119, 946, 2164, 1065, 438, 596, 596, 926, 728, 484, 637, 468, 830, 1012, 677, 1012, 1012, 1012, 1012, 1012, 1012, 1012,
  1012, 495, 502, 658, 637, 658, 1008, 1770, 994, 980, 971, 1010, 843, 817, 993, 1022, 464, 955, 967, 814, 1528, 1020, 996, 967, 1011,
  976, 945, 810, 970, 961, 1458, 991, 914, 840, 651, 830, 651, 970, 748, 650, 990, 1027, 1006, 1020, 1000, 574, 1032, 1035, 498, 538,
  1005, 508, 1553, 1021, 1017, 1027, 1020, 710, 972, 625, 1022, 944, 1426, 940, 944, 790, 696, 443, 697, 1009,
];
/** A character the table lacks (an accent, a symbol) counts as a wide capital, so a miss errs toward a smaller headline. */
const FALLBACK_ADVANCE = 1012;
/** Kerning and rounding room: the headline is set 1 percent smaller than the exact fit. */
const SAFETY = 1.01;

function advance(char: string): number {
  const code = char.codePointAt(0)!;
  return code >= 33 && code <= 126 ? ADVANCE[code - 33] : FALLBACK_ADVANCE;
}

/** The width, in ems of Anton capitals, of the title's widest unbreakable run: runs split at spaces and after hyphens. */
export function longestWordEm(title: string): number {
  // Only the spaces a line can break at: a non-breaking space (U+00A0, U+202F) keeps its words in one run.
  const runs = title.toUpperCase().split(/[ \t\n\r\f]+|(?<=-)/);
  let widest = 0;
  for (const run of runs) {
    let units = 0;
    for (const char of run) units += advance(char);
    widest = Math.max(widest, units);
  }
  return widest / UNITS_PER_EM;
}

/** The value of --headline-fit for a title: its longest run, with the safety margin. Empty text sets none. */
export function headlineFit(title: string): number | undefined {
  const em = longestWordEm(title);
  return em > 0 ? Number((em * SAFETY).toFixed(4)) : undefined;
}
