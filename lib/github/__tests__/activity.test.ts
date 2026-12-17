import { beforeEach, describe, expect, it, vi } from "vitest";

const life = vi.hoisted(() => ({ calls: [] as string[] }));
vi.mock("next/cache", () => ({ cacheLife: (profile: string) => life.calls.push(profile) }));
const { getGitHubActivity, FALLBACK } = await import("../activity");

const fetchMock = vi.fn<typeof fetch>();
const TOKEN = "test-token-not-real";

const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];

/** A calendar in GitHub's GraphQL shape: `count` weeks of 7 days ending 2026-12-12, each day counting its index, its level GitHub's name for that index's remainder by 5. */
function calendar(count: number) {
  const end = Date.UTC(2026, 11, 12);
  const weeks = Array.from({ length: count }, (_, w) => ({
    contributionDays: Array.from({ length: 7 }, (_, d) => ({
      date: new Date(end - ((count - 1 - w) * 7 + (6 - d)) * 86_400_000).toISOString().slice(0, 10),
      contributionCount: w * 7 + d,
      contributionLevel: LEVELS[(w * 7 + d) % 5],
    })),
  }));
  return { data: { user: { contributionsCollection: { contributionCalendar: { weeks } } } } };
}

/** The shape site draws from: weeks oldest first, 1 to 7 days each, ISO dates ascending, whole counts. */
function expectShape(activity: { weeks: { days: { date: string; count: number; level: number }[] }[] }) {
  const days = activity.weeks.flatMap((week) => week.days);
  for (const week of activity.weeks) expect(week.days.length).toBeGreaterThanOrEqual(1);
  for (const week of activity.weeks) expect(week.days.length).toBeLessThanOrEqual(7);
  for (const day of days) expect(Object.keys(day)).toEqual(["date", "count", "level"]);
  for (const day of days) expect([0, 1, 2, 3, 4]).toContain(day.level);
  for (const day of days) expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  for (const day of days) expect(Number.isInteger(day.count) && day.count >= 0).toBe(true);
  expect(days.map((d) => d.date)).toEqual(days.map((d) => d.date).toSorted());
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  life.calls = [];
  vi.stubEnv("GITHUB_ACTIVITY_TOKEN", TOKEN);
});

describe("getGitHubActivity", () => {
  it("asks GitHub's GraphQL API for BernardoDesigns' calendar with the token, and keeps the last 53 weeks", async () => {
    fetchMock.mockResolvedValue(Response.json(calendar(54)));
    const activity = await getGitHubActivity();
    expect(activity.weeks).toHaveLength(53);
    expect(activity.weeks[0].days[0]).toEqual({ date: "2025-12-07", count: 7, level: 2 });
    expect(activity.weeks.at(-1)!.days.at(-1)).toEqual({ date: "2026-12-12", count: 377, level: 2 });
    
    expectShape(activity);
    expect(life.calls).toEqual(["days"]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.github.com/graphql");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).Authorization).toBe(`bearer ${TOKEN}`);
    const body = JSON.parse(String(init?.body));
    expect(body.variables).toEqual({ login: "BernardoDesigns" });
    expect(body.query).toMatch(/contributionsCollection\s*\{\s*contributionCalendar/);
    // GitHub's own shade for each day rides along, so the site's graph can match github.com.
    expect(body.query).toMatch(/contributionDays\s*\{[^}]*contributionLevel/);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps a short calendar as it is", async () => {
    fetchMock.mockResolvedValue(Response.json(calendar(3)));
    expect((await getGitHubActivity()).weeks).toHaveLength(3);
  });

  it("answers the fixture without calling GitHub when there's no token", async () => {
    vi.stubEnv("GITHUB_ACTIVITY_TOKEN", "");
    expect(await getGitHubActivity()).toBe(FALLBACK);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["GitHub doesn't answer", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["the token is refused", () => fetchMock.mockResolvedValue(Response.json({ message: "Bad credentials" }, { status: 401 }))],
    ["GraphQL answers with errors", () => fetchMock.mockResolvedValue(Response.json({ data: { user: null }, errors: [{ message: "x" }] }))],
    ["the answer isn't JSON", () => fetchMock.mockResolvedValue(new Response("<html>unicorn</html>"))],
    ["a day is malformed", () => fetchMock.mockResolvedValue(Response.json({ data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ date: "soon", contributionCount: -1 }] }] } } } } }))],
    ["the calendar is empty", () => fetchMock.mockResolvedValue(Response.json(calendar(0)))],
  ])("answers the fixture, cached for minutes, when %s", async (_, arrange) => {
    arrange();
    expect(await getGitHubActivity()).toBe(FALLBACK);
    expect(life.calls).toEqual(["minutes"]);
  });

  it("never puts the token in what it returns", async () => {
    fetchMock.mockResolvedValue(Response.json(calendar(53)));
    expect(JSON.stringify(await getGitHubActivity())).not.toContain(TOKEN);
  });
});

describe("the fixture in content/fixtures", () => {
  it("has the same shape: 53 weeks", () => {
    expect(FALLBACK.weeks).toHaveLength(53);
    expectShape(FALLBACK);
  });
});
