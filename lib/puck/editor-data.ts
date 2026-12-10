import { CURRENT_SCHEMA_VERSION } from "../content/migrations";
import type { CaseStudy } from "../content/schema";

/** Puck's data shape: our case study without the fields Puck doesn't edit. */
export type EditorData = Pick<CaseStudy, "root" | "content" | "zones">;

/** For the editor. */
export const toEditorData = ({ root, content, zones }: CaseStudy): EditorData => ({ root, content, zones });

/**
 * Back from the editor, as a draft to validate. Whatever Puck hands over is passed on for the draft schema to judge,
 * so this never trusts the client's shape.
 */
export function fromEditorData(slug: string, data: unknown): unknown {
  const { root, content, zones } = (data ?? {}) as Partial<EditorData>;
  return { schemaVersion: CURRENT_SCHEMA_VERSION, slug, updatedAt: new Date().toISOString(), root, content, zones };
}
