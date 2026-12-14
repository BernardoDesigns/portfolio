import type { GitHubActivity } from "@/lib/github/activity";

const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});
const ordinal = new Intl.PluralRules("en-US", { type: "ordinal" });
const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<
  string,
  string
>;

/** "13 contributions on October 31st". */
function dayLine(count: number, iso: string): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  return `${count === 0 ? "No" : count} contribution${count === 1 ? "" : "s"} on ${monthLabel.format(date)} ${day}${suffix[ordinal.select(day)]}`;
}

/** Five steps of ink, from an empty day to the busiest quarter of the year. */
function levels(counts: number[]): (count: number) => number {
  const busy = counts.filter((count) => count > 0).sort((a, b) => a - b);
  const cut = (q: number) => busy[Math.floor(q * (busy.length - 1))] ?? 1;
  const edges = [cut(0.25), cut(0.5), cut(0.75)];
  return (count) =>
    count === 0 ? 0 : 1 + edges.filter((edge) => count > edge).length;
}

/**
 * The lit-window facade: one column per week, one window per day, from real GitHub data. Phones show the last 26
 * weeks. Each window shows its day's count on hover; the facade as a whole is one image with a summary for screen readers.
 */
export function Facade({ activity }: { activity: GitHubActivity }) {
  const days = activity.weeks.flatMap((week) => week.days);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const level = levels(days.map((day) => day.count));
  return (
    <figure className="facade-block">
      <figcaption className="home-label">
        <span className="facade-year">
          GitHub · {total.toLocaleString("en-US")} contributions in the last
          year
        </span>
        <span className="facade-half">GitHub · last 6 months</span>
      </figcaption>
      <div
        className="facade"
        role="img"
        aria-label={`${total} GitHub contributions in the last year`}
      >
        {activity.weeks.map((week, w) => (
          <div
            key={week.days[0].date}
            className="facade-week"
            data-recent={w >= activity.weeks.length - 26 ? "" : undefined}
            data-late={w >= activity.weeks.length - 9 ? "" : undefined}
          >
            {week.days.map((day) => (
              <i
                key={day.date}
                data-level={level(day.count)}
                data-tip={dayLine(day.count, day.date)}
              />
            ))}
          </div>
        ))}
      </div>
    </figure>
  );
}
