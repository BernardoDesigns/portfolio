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

/**
 * The index's order: the slug list in content/site.json, read raw (site.ts checks the file, and reads this module).
 * No file, or no list: empty. The path stays static, as above.
 */
function siteOrder(): string[] {
  try {
    const order = (JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "site.json"), "utf8")) as { order?: unknown }).order;
    return Array.isArray(order) ? order.filter((slug): slug is string => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

/** Sorts by place in `order`; a slug it doesn't name comes after those it does, in `rest`'s order. */
export function sortByOrder<T>(items: T[], slugOf: (item: T) => string, order: readonly string[], rest: (a: T, b: T) => number): T[] {
  const place = (item: T) => {
    const at = order.indexOf(slugOf(item));
    return at === -1 ? order.length : at;
  };
  return [...items].sort((a, b) => place(a) - place(b) || rest(a, b));
}

/**
 * Whether a study has no public page at all, not even by its link: an unpublished one. The sample-* studies are test
 * fixtures that the tests read as public, so they show on local, CI and preview builds and stay off live production only.
 */
export function offSite(study: CaseStudy, env: Record<string, string | undefined> = process.env): boolean {
  const { hidden, offSite: unpublished } = study.root.props;
  return (hidden && unpublished === true) || (env.VERCEL_ENV === "production" && study.slug.startsWith("sample-"));
}

/** Whether a study stays out of every public list. A hidden one does, though its link still opens it (`offSite`). */
export function offPublic(study: CaseStudy, env: Record<string, string | undefined> = process.env): boolean {
  return study.root.props.hidden || offSite(study, env);
}

/**
 * The public list: hidden case studies (and on production the samples) left out, in the index's order (content/site.json), then by each study's own
 * order, then slug. `order` is for tests, like `dir`.
 */
export function listPublicCaseStudies(dir?: string, order: readonly string[] = dir === undefined ? siteOrder() : []): CaseStudy[] {
  const shown = loadAllCaseStudies(dir).filter((study) => !offPublic(study));
  return sortByOrder(shown, (study) => study.slug, order, (a, b) => a.root.props.order - b.root.props.order || a.slug.localeCompare(b.slug));
}

/** Slugs that get a /work/[slug] page: the public ones, and hidden ones, which only their link reaches. */
export function listLinkableSlugs(dir?: string): string[] {
  return loadAllCaseStudies(dir).filter((study) => !offSite(study)).map((study) => study.slug);
}

/** Slugs in the public list. */
export function listPublicSlugs(dir?: string): string[] {
  return listPublicCaseStudies(dir).map((study) => study.slug);
}

/** Any case study, hidden or not. For the editor. */
export function getCaseStudy(slug: string, dir?: string): CaseStudy | undefined {
  return loadAllCaseStudies(dir).find((study) => study.slug === slug);
}

/**
 * For /work/[slug]: a public study, or a hidden one opened by its link. With Cache Components a slug left out of
 * generateStaticParams can still render at runtime, so the page calls notFound() when this returns undefined.
 */
export function getLinkableCaseStudy(slug: string, dir?: string): CaseStudy | undefined {
  const study = getCaseStudy(slug, dir);
  return study && !offSite(study) ? study : undefined;
}

/** A study the public list shows. */
export function getPublicCaseStudy(slug: string, dir?: string): CaseStudy | undefined {
  const study = getCaseStudy(slug, dir);
  return study && !offPublic(study) ? study : undefined;
}
