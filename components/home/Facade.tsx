import type { CSSProperties } from "react";
import type { GitHubActivity } from "@/lib/github/activity";
import { facadeLine, lineBand } from "./facade-lines";

const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

/** "Oct 31: 13 contributions - Super caffeinated". */
function dayLine(count: number, iso: string): string {
  const date = new Date(iso);
  return `${monthLabel.format(date)} ${date.getUTCDate()}: ${count} contribution${count === 1 ? "" : "s"} - ${facadeLine(iso, lineBand(count))}`;
}

/** GitHub's own shade for a day (Bernardo, Dec 17, 2026: identical to github.com), held to the five inks. */
function shade(level: number): number {
  return Math.min(4, Math.max(0, Math.round(level)));
}

/**
 * The lit-window facade: one column per week, one window per day, from real GitHub data, each day in the shade GitHub itself gave it. Phones show the last 26
 * weeks. The label line ends with the key, Less to More. Each window shows its day's count and a line about it on hover; the facade as a whole is one image with a summary for screen readers.
 */
export function Facade({ activity }: { activity: GitHubActivity }) {
  const days = activity.weeks.flatMap((week) => week.days);
  const total = days.reduce((sum, day) => sum + day.count, 0);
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
              const lit = shade(day.level);
              return (
                <i
                  key={day.date}
                  data-level={lit}
                  data-tip={dayLine(day.count, day.date)}
                />
              );
            })}
          </div>
        ))}
      </div>
    </figure>
  );
}
