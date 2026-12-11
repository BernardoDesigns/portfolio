import { cacheLife } from "next/cache";
import { z } from "zod";
import fixture from "@/content/fixtures/github-activity.json";

/** One day of the contribution calendar. `date` is YYYY-MM-DD in GitHub's calendar, `count` its contributions. */
export type ContributionDay = { date: string; count: number };
/** Weeks oldest first, each Sunday to Saturday. The first and last weeks can be partial. */
export type GitHubActivity = { weeks: { days: ContributionDay[] }[] };

const LOGIN = "BernardoDesigns";
const WEEKS = 53;

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
  }
}`;

const day = z.object({ date: z.iso.date(), count: z.number().int().nonnegative() });
const activity = z.object({ weeks: z.array(z.object({ days: z.array(day).min(1).max(7) })).min(1) });
const answer = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          weeks: z.array(z.object({ contributionDays: z.array(z.object({ date: z.string(), contributionCount: z.number() })) })),
        }),
      }),
    }),
  }),
});

/** The snapshot in content/fixtures, so a page still renders without a token or when GitHub doesn't answer. */
export const FALLBACK: GitHubActivity = activity.parse(fixture);

/**
 * GitHub's GraphQL contribution calendar for the last year, cut to the last 53 weeks. Cached a day; a failure is
 * cached for minutes and answered with the fallback, so the page renders and the next try comes soon. The token stays
 * in the request header: it is never an argument (arguments are cache keys), never logged and never returned.
 */
async function fetchActivity(): Promise<GitHubActivity> {
  "use cache";
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${process.env.GITHUB_ACTIVITY_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  const parsed = answer.safeParse(response?.ok ? await response.json().catch(() => null) : null);
  const weeks = parsed.success
    ? parsed.data.data.user.contributionsCollection.contributionCalendar.weeks
        .map((week) => ({ days: week.contributionDays.map(({ date, contributionCount }) => ({ date, count: contributionCount })) }))
        .slice(-WEEKS)
    : [];
  const result = activity.safeParse({ weeks });
  if (!result.success) {
    cacheLife("minutes");
    return FALLBACK;
  }
  cacheLife("days");
  return result.data;
}

/** The last 53 weeks of BernardoDesigns' contributions, for the site to draw. Never throws. */
export async function getGitHubActivity(): Promise<GitHubActivity> {
  return process.env.GITHUB_ACTIVITY_TOKEN ? fetchActivity() : FALLBACK;
}
