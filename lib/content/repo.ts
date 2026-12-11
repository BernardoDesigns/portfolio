import fs from "node:fs";
import path from "node:path";
import { ContentError, parseCaseStudy, type CaseStudy } from "./schema";

/** Published case studies, read from the repo at build time. Never fetched client-side. */
const CASE_STUDIES_DIR = path.join(process.cwd(), "content", "case-studies");

/**
 * The JSON files in content/case-studies, or in `dir` (tests only). The default reads keep a static path, so the
 * server trace takes content/case-studies alone. A dynamic path would trace the whole project, public/ included.
 */
function readJsonFiles(dir?: string): [file: string, text: string][] {
  const json = (files: string[]) => files.filter((file) => file.endsWith(".json")).sort();
  if (dir === undefined) {
    return json(fs.readdirSync(path.join(process.cwd(), "content", "case-studies"))).map((file) => [
      file,
      fs.readFileSync(path.join(process.cwd(), "content", "case-studies", file), "utf8"),
    ]);
  }
  return json(fs.readdirSync(/*turbopackIgnore: true*/ dir)).map((file) => [
    file,
    fs.readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, file), "utf8"),
  ]);
}

/** Every case study, hidden ones included, validated at the publish bar. Throws once, listing every bad file. */
export function loadAllCaseStudies(dir?: string): CaseStudy[] {
  const studies: CaseStudy[] = [];
  const problems: string[] = [];

  for (const [file, text] of readJsonFiles(dir)) {
    try {
      const raw: unknown = JSON.parse(text);
      const study = parseCaseStudy(raw, { mode: "publish", source: file });
      if (`${study.slug}.json` !== file) {
        throw new ContentError(`${file} slug: must match the file name (got "${study.slug}")`);
      }
      studies.push(study);
    } catch (error) {
      problems.push(error instanceof SyntaxError ? `${file}: not valid JSON (${error.message})` : (error as Error).message);
    }
  }

  if (problems.length) {
    throw new ContentError(`Invalid case studies in ${dir ?? CASE_STUDIES_DIR}:\n${problems.join("\n")}`);
  }
  return studies;
}

/** The public list: hidden case studies left out, sorted by order, then slug. */
export function listPublicCaseStudies(dir?: string): CaseStudy[] {
  return loadAllCaseStudies(dir)
    .filter((study) => !study.root.props.hidden)
    .sort((a, b) => a.root.props.order - b.root.props.order || a.slug.localeCompare(b.slug));
}

/** Slugs that get a /work/[slug] page. Use for generateStaticParams. */
export function listPublicSlugs(dir?: string): string[] {
  return listPublicCaseStudies(dir).map((study) => study.slug);
}

/** Any case study, hidden or not. For the editor. */
export function getCaseStudy(slug: string, dir?: string): CaseStudy | undefined {
  return loadAllCaseStudies(dir).find((study) => study.slug === slug);
}

/**
 * For public pages. With Cache Components a slug left out of generateStaticParams can still
 * render at runtime, so the page calls notFound() when this returns undefined.
 */
export function getPublicCaseStudy(slug: string, dir?: string): CaseStudy | undefined {
  const study = getCaseStudy(slug, dir);
  return study && !study.root.props.hidden ? study : undefined;
}
