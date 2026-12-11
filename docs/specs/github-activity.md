# GitHub activity (data only)

cms lane. Light ceremony: unit tests only, no UI, no screenshots. Site draws it later.

## Scope

- **Module:** `lib/github/activity.ts` exports `getGitHubActivity(): Promise<GitHubActivity>`, where `GitHubActivity` is `{ weeks: { days: { date, count }[] }[] }`.
  - `date` is `YYYY-MM-DD` and `count` is a whole number.
  - Weeks run oldest first, Sunday to Saturday, as GitHub's calendar gives them. The first and last weeks can be partial.
  - It never throws.
- **Source:** GitHub's GraphQL API, `user(login: "BernardoDesigns") { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } } }`.
  - With no range, GitHub returns the past year, and the module keeps the last 53 weeks.
  - The request is a POST to `api.github.com/graphql` with an 8 s timeout.
- **Token:** `GITHUB_ACTIVITY_TOKEN`, already set in `.env.local` and on Vercel (Production and Preview, Sensitive).
  - It's read inside the request only. It's never a function argument (arguments are cache keys), and it's never logged or returned.
  - `.env.example` carries the name only.
- **Cache:** a `"use cache"` function. A good answer is cached for `cacheLife("days")`, and a failure for `"minutes"`, so the next try comes soon. The default cache is in memory per instance, so on Vercel it's best effort, as with Vimeo.
- **Fallback:** `content/fixtures/github-activity.json` is a real snapshot taken on 2026-12-11 (53 weeks, 2025-12-07 to 2026-12-11). It's a static import, so no file read happens at runtime and the trace stays small. It's checked against the same shape when the module loads. The page gets the fallback in four cases:
  - no token (no call is made)
  - no answer, or a non-2xx answer
  - GraphQL errors, or a body that isn't the expected shape
  - an empty calendar

## Tests

`lib/github/__tests__/activity.test.ts`:
- A 54-week answer comes back as 53 weeks, in the exported shape.
- The request goes to the right URL, as a POST, with the bearer token, `login: BernardoDesigns`, the calendar query and a timeout. It's cached for days.
- No token means the fixture, and no call is made.
- Each of these gives the fixture, cached for minutes: offline, 401, GraphQL errors, non-JSON, a malformed day, and an empty calendar.
- The token never appears in what's returned.
- The fixture itself has the shape, with 53 weeks.

## Out of scope

The graph UI (site lane). Refreshing the fixture on a schedule (re-snapshot by hand if the fallback ever shows for long). Private contributions beyond what the token's owner already sees in GitHub's calendar.

## Size

About 75 counted lines (`lib/github/activity.ts`, `.env.example`, this spec). Tests and `content/fixtures/` are left out.
