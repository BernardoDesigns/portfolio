import { safeNext, slugOf } from "../auth/next-path";
import { getPublicCaseStudy } from "../content/repo";
import type { CaseStudy } from "../content/schema";

export type SignInScene = {
  /** Where a right password lands. */
  next: string;
  /** The published page drawn behind the dialog. Undefined for a hidden, unpublished or unknown slug: a plain ground. A hidden study's link opens it, but this page never gives one away. */
  study?: CaseStudy;
  /** Where Esc and the backdrop go: that public page, or home. */
  back: string;
};

/** What the sign-in page shows for its `next` param. Only a page the public can already see is ever drawn. */
export function signInScene(raw: unknown, dir?: string): SignInScene {
  const next = safeNext(raw);
  const slug = slugOf(next);
  const study = slug ? getPublicCaseStudy(slug, dir) : undefined;
  return { next, study, back: study ? `/work/${study.slug}` : "/" };
}
