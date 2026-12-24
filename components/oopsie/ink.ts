/** The fingerprint mark's own shape: public/fingerprint-mark.webp is 1357 by 1913. */
export const RATIO = 1357 / 1913;
/** The mark on a grid this fine, for asking where its ink is without reading the picture's pixels back. */
export const COLS = 68;
export const ROWS = 96;

// One bit per cell, row by row, 1 where at least 6 percent of the cell is ink. Read off the mark once, by hand.
const HEX =
  "000000000000000000000000f8000000000000000ff90000000000001f01fe00000000000dff803c0000000006ffff8e20000000000bff9ef98000000003fffffdee000000057ffe7ff7300000006fffffffdc80000008ffffffffe00000003fffffffdfc000000fffdefeffe6000000cfeffeffff0000001ffbf1ffeffc000003f7fff8f7ffc000001ffffbfffff7000003ffefdfffffb00000ffffeffdffff80000ffffff9ff7e700001fffffb99fdfb80001fff3fffe7fefc0001bfffffffdfffe0003fffeffffeffff0001ffffffffbbf7f0003fffffbfffafbe0007ff7fffffff7fb0007fffff7ffffbffa007fffffffffbdff8017feffeffdfff9f0007fffffeeffefef802ffffeeffbff677c02fdefffd8ff8fffc01fffffeff37efff901ffbffdffeffb7fd04fdffdfe7f7dfbfe07ffffbdfffca5dfe01ffff7ee5f6ff7de01ffffffffbeffbec00ff7fbef7ff76fbe03fffffffffffcefe81ffffff7fffffffc05fffff7ffffaf7be01fffeffbffffffdec1bfdfffff7fffffc05fffffffffdff7fe017fdffff7ffad7fe01ffffffffffffffc02ffbefffb7fffffe02ffbfffdfbfffbf602ffffffffdfdfdbc007dffff7efffffeec27fdfffffb7fdffc02fffffefffffefdf40effffffeffefffe40efebefbf7f7dfbf00fbbffffffffffff607ffffdfffcfffff6057fffffffffefff60fd777fffffffffe003ffffffffffefff606fffffffffffcff207ffffffcf7ffffe005dffffefff7fc47003fffffff1ffffff00aefffffbffff7c0009ffffddfbffffff00fffffffffeffffe00bff75ffffffffce40ffbfffdfffffefe40dfffbffff88ffe6005fffffe7fffff3fc01bffff7fff1f9fc403fffffefc7fffff002fffffbf7fffeff0027fffef9f07fffe8007ffffff1fffffd8017fffffdfe3fffd0037fffffff3ffffb0037fffffeffffff0000bfffde7f9fffc4000affffffffffff40000fdfffffffffe0000077fffffffff0800019ddffdfffff3000009bfffffffe780000047fffffff7f00000011ff3fff9fc0000000cfefffbff18000000403ffe3fb380000005a39f1ffa400000001f8505fe2c000000007fcfe00e00000000019feb79a000000000007dfd80000000000000000000000";

export const INK: readonly number[] = [...HEX].flatMap((digit) => [8, 4, 2, 1].map((bit) => (parseInt(digit, 16) & bit ? 1 : 0)));
export const INKED = INK.reduce((sum, cell) => sum + cell, 0);

/** Whether the mark has ink at this place, both counted from 0 to 1 from its top left corner. */
export const hasInk = (u: number, v: number) => u >= 0 && v >= 0 && u < 1 && v < 1 && INK[Math.floor(v * ROWS) * COLS + Math.floor(u * COLS)] === 1;
