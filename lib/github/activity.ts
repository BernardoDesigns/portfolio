import { cacheLife } from "next/cache";
import { z } from "zod";
import fixture from "@/content/fixtures/github-activity.json";

/**
 * One day of the contribution calendar. `date` is YYYY-MM-DD in GitHub's calendar, `count` its contributions, `level` the
 * shade GitHub itself gave the day on its own graph, so the site's graph can match it: a whole number, 0 for none and 1 to 4
 * for its quartiles (the schema below holds it to those; the type stays a number so the JSON snapshot fits it as read).
 */
export type ContributionDay = { date: string; count: number; level: number };
/** Weeks oldest first, each Sunday to Saturday. The first and last weeks can be partial. */
export type GitHubActivity = { weeks: { days: ContributionDay[] }[] };

const LOGIN = "BernardoDesigns";
const WEEKS = 53;

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } }
  }
}`;

/** GitHub's names for the shades, in order: a day's level is its place here. */
const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"] as const;
const level = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const day = z.object({ date: z.iso.date(), count: z.number().int().nonnegative(), level });
const activity = z.object({ weeks: z.array(z.object({ days: z.array(day).min(1).max(7) })).min(1) });
const answer = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          weeks: z.array(z.object({ contributionDays: z.array(z.object({ date: z.string(), contributionCount: z.number(), contributionLevel: z.enum(LEVELS) })) })),
        }),
      }),
    }),
  }),
});

/**
 * The snapshot in content/fixtures, so a page still renders without a token or when GitHub doesn't answer. Its counts are
 * a real snapshot; its levels are a stand-in worked out from them (a day's share of the busiest day, in quarters), since
 * the snapshot predates the field. A fresh snapshot from the API would carry GitHub's own.
 */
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
        .map((week) => ({ days: week.contributionDays.map(({ date, contributionCount, contributionLevel }) => ({ date, count: contributionCount, level: LEVELS.indexOf(contributionLevel) })) }))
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
