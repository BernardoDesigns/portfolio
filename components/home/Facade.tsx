import type { CSSProperties } from "react";
import type { GitHubActivity } from "@/lib/github/activity";
import { facadeLine } from "./facade-lines";

const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

/** "Oct 31: 13 contributions - Super caffeinated". */
function dayLine(count: number, iso: string, level: number): string {
  const date = new Date(iso);
  return `${monthLabel.format(date)} ${date.getUTCDate()}: ${count} contribution${count === 1 ? "" : "s"} - ${facadeLine(iso, level)}`;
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
 * weeks. The label line ends with the key, Less to More. Each window shows its day's count and a line about it on hover; the facade as a whole is one image with a summary for screen readers.
 */
export function Facade({ activity }: { activity: GitHubActivity }) {
  const days = activity.weeks.flatMap((week) => week.days);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const level = levels(days.map((day) => day.count));
  return (
    <figure className="facade-block" style={{ "--facade-weeks": activity.weeks.length } as CSSProperties}>
      <figcaption className="home-label facade-caption">
        <span>
          <span className="facade-year">
            GitHub · {total.toLocaleString("en-US")} contributions in the last
            year
          </span>
          <span className="facade-half">GitHub · last 6 months</span>
        </span>
        {/* The key (Bernardo, Dec 17, 2026): the five inks in order, each the size of one window. */}
        <span className="facade-key">
          Less
          <span aria-hidden="true">
            {[0, 1, 2, 3, 4].map((step) => (
              <i key={step} data-level={step} />
            ))}
          </span>
          More
        </span>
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
            data-late={w >= activity.weeks.length - 13 ? "" : undefined}
          >
            {week.days.map((day) => {
              const lit = level(day.count);
              return (
                <i
                  key={day.date}
                  data-level={lit}
                  data-tip={dayLine(day.count, day.date, lit)}
                />
              );
            })}
          </div>
        ))}
      </div>
    </figure>
  );
}
