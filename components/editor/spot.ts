// Where the floating bar sits: one of six spots, top or bottom, by left, centre or right. Kept in local storage, so the
// bar opens where it was left on any study.

export type Row = "top" | "bottom";
export type Column = "left" | "centre" | "right";
export type Spot = { row: Row; column: Column };

export const START: Spot = { row: "bottom", column: "centre" };
const ROWS: Row[] = ["top", "bottom"];
const COLUMNS: Column[] = ["left", "centre", "right"];
const KEY = "editor-bar-spot";

export const spotName = ({ row, column }: Spot) => `${row} ${column}`;

// A missing or unreadable value, or no storage at all, means the start.
export function readSpot(): Spot {
  try {
    const [row, column] = (localStorage.getItem(KEY) ?? "").split(" ");
    if (ROWS.includes(row as Row) && COLUMNS.includes(column as Column)) return { row, column } as Spot;
  } catch {}
  return START;
}

// Where storage is unavailable the bar still moves; it is just not remembered.
export function saveSpot(spot: Spot) {
  try {
    localStorage.setItem(KEY, spotName(spot));
  } catch {}
}

// The spot as a store the bar reads with useSyncExternalStore: the server and the first paint have the start, then the
// kept spot. A move saves it and tells the bar. Where storage throws, the spot lives in memory for this page.
// Storage that throws on reads, or takes reads but refuses writes (a full quota), counts as unavailable once a move
// fails to land in it.
const listeners = new Set<() => void>();
let unkept: string | null = null;
export const subscribeSpot = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export function spotSnapshot() {
  if (unkept) return unkept;
  try {
    localStorage.getItem(KEY);
  } catch {
    return spotName(START);
  }
  return spotName(readSpot());
}
export const serverSpot = () => spotName(START);
export function keepSpot(spot: Spot) {
  saveSpot(spot);
  let landed = false;
  try {
    landed = localStorage.getItem(KEY) === spotName(spot);
  } catch {}
  unkept = landed ? null : spotName(spot);
  for (const listener of listeners) listener();
}
export const spotFrom = (name: string): Spot => {
  const [row, column] = name.split(" ");
  return { row, column } as Spot;
};

// The spot nearest the bar's centre: the top or bottom half of the window, and the column whose own centre is closest.
// A column's centre is where the bar's centre sits at that spot (at the margin, centred, or at the far margin), so a bar
// wider than a third of the window can still reach the left and right spots. A narrow window has one column, so the
// column it had is kept for a wider one.
export function nearest(bar: { left: number; top: number; width: number; height: number }, view: { width: number; height: number; margin: number }, from: Spot, narrow: boolean): Spot {
  const [x, y] = [bar.left + bar.width / 2, bar.top + bar.height / 2];
  const row = y < view.height / 2 ? "top" : "bottom";
  const centres = [view.margin + bar.width / 2, view.width / 2, view.width - view.margin - bar.width / 2];
  const closest = centres.reduce((best, at, i) => (Math.abs(x - at) < Math.abs(x - centres[best]) ? i : best), 1);
  return { row, column: narrow ? from.column : COLUMNS[closest] };
}

// The spot an arrow key moves to: Left and Right one column, Up and Down between the rows. Null at an edge, for a key
// that does not move the bar, and for Left and Right in a narrow window.
export function step(from: Spot, key: string, narrow: boolean): Spot | null {
  const at = COLUMNS.indexOf(from.column);
  const to: Spot | null =
    key === "ArrowUp" ? { ...from, row: "top" }
    : key === "ArrowDown" ? { ...from, row: "bottom" }
    : key === "ArrowLeft" && !narrow ? { ...from, column: COLUMNS[Math.max(0, at - 1)] }
    : key === "ArrowRight" && !narrow ? { ...from, column: COLUMNS[Math.min(2, at + 1)] }
    : null;
  return to && spotName(to) !== spotName(from) ? to : null;
}
