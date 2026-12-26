/**
 * One open pull request per shared file (Bernardo, Dec 26, 2026). It replaces the two-window lane rule: what that rule
 * was for is two builds changing one file at once, and with cloud threads that can happen in any folder.
 *
 * Before a build starts, name the files it will change:
 *   node lib/checks/check-shared-files.ts lib/stores/blob.ts app/edit/page.tsx
 * On a pull request (.github/workflows/pr-body.yml), it reads the PR's own files and looks only at PRs opened before it:
 *   node lib/checks/check-shared-files.ts --pr 281
 * The earlier PR holds the file. The later one waits for it to merge or close, then runs again.
 *
 * Asks GitHub through `gh`, which a cloud thread, a laptop and an Actions runner all have. Run with plain Node: it
 * type-strips, so keep to erasable syntax and builtin imports.
 */
import { execFileSync } from "node:child_process";

/** Ledgers every build adds a line to. Two PRs appending to one is expected, and git merges it. */
export const LEDGERS = ["docs/eyeball-list.md", "docs/atelier-findings.md", "docs/atelier-status.md", "package-lock.json"];

/** A PR nobody has touched for this long holds nothing: a forgotten draft mustn't lock a file for good. */
export const STALE_DAYS = 3;

export type OpenPr = { number: number; title: string; updatedAt: string; files: string[] };
export type Held = { file: string; number: number; title: string };

/** A folder named with a trailing slash covers everything under it. */
const covers = (mine: string, theirs: string) => (mine.endsWith("/") ? theirs.startsWith(mine) : mine === theirs);

/** Every file of `mine` that an open, live PR also changes, one line per file and PR. Empty when the way is clear. */
export function heldFiles(mine: string[], others: OpenPr[], now: Date = new Date()): Held[] {
  const live = others.filter((pr) => now.getTime() - new Date(pr.updatedAt).getTime() < STALE_DAYS * 86_400_000);
  const out: Held[] = [];
  for (const path of [...new Set(mine)].sort()) {
    for (const pr of live) {
      for (const file of pr.files) {
        if (LEDGERS.includes(file) || !covers(path, file)) continue;
        out.push({ file, number: pr.number, title: pr.title });
      }
    }
  }
  return out;
}

/** What to say about them, for a person or a thread reading a failed check. */
export function report(held: Held[]): string {
  if (!held.length) return "No open pull request changes these files.";
  const lines = held.map((h) => `- ${h.file} is being changed by #${h.number} (${h.title})`);
  return `Another open pull request holds ${held.length === 1 ? "a file" : "files"} this one changes:\n\n${lines.join("\n")}\n\nOne open pull request per shared file. Wait for the earlier one to merge or close, or build something that doesn't share a file with it. On a pull request, edit the description to run this check again.`;
}

const repo = () => process.env.GITHUB_REPOSITORY || "BernardoDesigns/portfolio";
const gh = (path: string): unknown => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));

function filesOf(number: number): string[] {
  const names: string[] = [];
  for (let page = 1; ; page++) {
    const batch = gh(`repos/${repo()}/pulls/${number}/files?per_page=100&page=${page}`) as { filename: string; previous_filename?: string }[];
    for (const file of batch) names.push(file.filename, ...(file.previous_filename ? [file.previous_filename] : []));
    if (batch.length < 100) return names;
  }
}

function main() {
  const args = process.argv.slice(2);
  const own = args[0] === "--pr" ? Number(args[1]) : null;
  if (own !== null && !Number.isInteger(own)) throw new Error("--pr needs the pull request's number");
  if (own === null && !args.length) throw new Error("Name the files the build will change, or pass --pr <number>.");

  const open = gh(`repos/${repo()}/pulls?state=open&per_page=100`) as { number: number; title: string; updated_at: string }[];
  // On a PR, only the ones opened before it: the earlier PR holds the file, so the two never block each other.
  const others = open.filter((pr) => (own === null ? true : pr.number < own));
  const held = heldFiles(
    own === null ? args : filesOf(own),
    others.map((pr) => ({ number: pr.number, title: pr.title, updatedAt: pr.updated_at, files: filesOf(pr.number) })),
  );
  const said = report(held);
  if (held.length) {
    console.error(said);
    process.exit(1);
  }
  console.log(said);
}

if (import.meta.main) main();
