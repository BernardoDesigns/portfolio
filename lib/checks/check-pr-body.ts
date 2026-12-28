/**
 * Runs on every pull request (.github/workflows/pr-body.yml). A PR's description must carry its paperwork, whoever
 * opens it and however small the change (Bernardo, Dec 19, 2026): a `Lane:` line, a `## Owed` section whose every
 * line names an owner, and a `## Floor` section saying what was run. The format is the one PRs 208 to 212 use.
 * Since Dec 26, 2026 it also asks for what used to be habit and went quiet within a day (the owner's pick): a
 * `Findings:` line and a `Reversals:` line, each "none" or backed by a line in a file of the
 * PR's own in docs/atelier-findings/ (one shared file made two open PRs clash, Dec 28, 2026), and a line in docs/eyeball-list.md for every check owed to Bernardo.
 * Reads the description from the PR_BODY environment variable, and the PR's changed files, one per line, from PR_FILES. Run with plain Node: it type-strips, so keep to
 * erasable syntax and builtin imports.
 */

/** What goes under a missing or broken part, so the failure says how to fix it. */
const HOW = {
  lane: 'Start the description with a line like "Lane: quick fix" (or "Lane: logic", "Lane: sketch first").',
  owed: 'Add a "## Owed" section. Each line under it says what was not checked and ends with its owner, like "- Touch on a real phone. Owner: Bernardo, this lane." If nothing is owed, write "- Nothing owed."',
  floor: 'Add a "## Floor" section with at least one line saying what was run, like "- Unit: vitest 1184 of 1185."',
  findings: 'Add a line "Findings: none", or "Findings: <what Atelier should learn>" with the finding written in a file of this pull request\'s own, docs/atelier-findings/<branch, dashes for slashes>.md.',
  reversals: 'Add a line "Reversals: none", or "Reversals: <the earlier decision this undoes>" with a row in the Reversals table of a file of this pull request\'s own, docs/atelier-findings/<branch, dashes for slashes>.md.',
  eyeball: "Add the check to docs/eyeball-list.md in this pull request, worded so Bernardo can do it without reading the PR.",
};

/** HTML comments are a template's hints, not the author's words: a heading inside one doesn't count. */
const withoutComments = (body: string) => body.replace(/<!--[\s\S]*?-->/g, "");

/** The lines under a `## name` heading, up to the next heading of that level or higher. Undefined when the heading is missing. */
export function section(body: string, name: string): string[] | undefined {
  const lines = withoutComments(body).split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${name}\\s*$`, "i").test(line));
  if (start === -1) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,2}\s/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).map((line) => line.trim()).filter((line) => line !== "");
}

/** A list item or a plain line, without its bullet. */
const said = (line: string) => line.replace(/^([-*+]|\d+[.)])\s+/, "").trim();
const nothingOwed = (line: string) => /^(nothing( is)? owed|none)\.?$/i.test(said(line));

/** A file per pull request. The old shared one, docs/atelier-findings.md, keeps its lines and the Known failures. */
export const FINDINGS_FOLDER = "docs/atelier-findings/";
export const EYEBALL_FILE = "docs/eyeball-list.md";

/** What a `Name:` line says, "" when it says nothing, undefined when there is no such line. */
const lineOf = (text: string, name: RegExp) => {
  const line = text.split(/\r?\n/).find((each) => name.test(each.trim()));
  return line === undefined ? undefined : line.trim().replace(name, "").trim();
};
const none = (value: string) => /^(none|nothing|no)\.?$/i.test(value);

/**
 * Every reason this description fails, one readable line each. Empty when it passes. `files` is what the PR changes:
 * without it (a draft checked before the PR exists) the lines are still asked for, and the files are not.
 */
export function prBodyProblems(body: string | undefined | null, files?: string[]): string[] {
  const text = withoutComments(body ?? "");
  const out: string[] = [];

  const lane = text.split(/\r?\n/).find((line) => /^Lane:/i.test(line.trim()));
  if (!lane) out.push(`No "Lane:" line. ${HOW.lane}`);
  else if (lane.trim().replace(/^Lane:/i, "").trim() === "") out.push(`The "Lane:" line names no lane. ${HOW.lane}`);

  const owed = section(text, "Owed");
  if (!owed) out.push(`No "## Owed" section. ${HOW.owed}`);
  else if (owed.length === 0) out.push(`The "## Owed" section is empty. ${HOW.owed}`);
  else if (!(owed.length === 1 && nothingOwed(owed[0]))) {
    // A line that wraps belongs to the list item above it, so the owner may sit on the item's last line.
    const items: string[] = [];
    for (const line of owed) {
      if (/^([-*+]|\d+[.)])\s+/.test(line) || items.length === 0) items.push(line);
      else items[items.length - 1] += ` ${line}`;
    }
    for (const item of items) {
      if (nothingOwed(item)) continue;
      const owner = /Owner:\s*(\S.*)$/i.exec(item)?.[1].trim();
      if (!owner) out.push(`An owed line names no owner: "${said(item).slice(0, 80)}". End it with "Owner: <who>."`);
      else if (/^Bernardo\b/i.test(owner) && files && !files.includes(EYEBALL_FILE)) out.push(`A check is owed to Bernardo and isn't on his list: "${said(item).slice(0, 80)}". ${HOW.eyeball}`);
    }
  }

  const floor = section(text, "Floor");
  if (!floor) out.push(`No "## Floor" section. ${HOW.floor}`);
  else if (floor.length === 0) out.push(`The "## Floor" section is empty. ${HOW.floor}`);

  for (const [name, pattern, how] of [["Findings", /^Findings?:/i, HOW.findings], ["Reversals", /^Reversals?:/i, HOW.reversals]] as const) {
    const value = lineOf(text, pattern);
    if (value === undefined) out.push(`No "${name}:" line. ${how}`);
    else if (value === "") out.push(`The "${name}:" line says nothing. ${how}`);
    else if (!none(value) && files && !files.some((file) => file.startsWith(FINDINGS_FOLDER) && file.endsWith(".md"))) out.push(`The "${name}:" line names one, and no file in ${FINDINGS_FOLDER} is added or changed. ${how}`);
  }

  return out;
}

function main() {
  const files = process.env.PR_FILES === undefined ? undefined : process.env.PR_FILES.split(/\r?\n/).filter(Boolean);
  const found = prBodyProblems(process.env.PR_BODY, files);
  if (found.length) {
    console.error(`This pull request's description is missing its paperwork:\n\n${found.map((line) => `- ${line}`).join("\n")}\n\nEdit the description and this check runs again by itself.`);
    process.exit(1);
  }
  console.log("The description has its Lane, Owed, Floor, Findings and Reversals.");
}

if (import.meta.main) main();
