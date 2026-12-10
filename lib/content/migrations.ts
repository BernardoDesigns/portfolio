export const CURRENT_SCHEMA_VERSION = 1;

type RawDoc = Record<string, unknown>;
type Migration = (doc: RawDoc) => RawDoc;

/**
 * Keyed by the version a step upgrades from: migrations[1] turns a v1 doc into v2.
 * Bumping CURRENT_SCHEMA_VERSION means adding the step that reaches it.
 */
const migrations: Record<number, Migration> = {};

function isRecord(value: unknown): value is RawDoc {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Upgrades a raw case study to the current schemaVersion. Runs on every read, before validation. */
export function migrate(raw: unknown): RawDoc {
  if (!isRecord(raw)) {
    throw new Error("a case study must be a JSON object");
  }
  const version = raw.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new Error(`schemaVersion is missing or invalid (got ${JSON.stringify(version) ?? "nothing"})`);
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `schemaVersion ${version} is newer than this site reads (${CURRENT_SCHEMA_VERSION})`,
    );
  }

  let doc = raw;
  for (let from = version; from < CURRENT_SCHEMA_VERSION; from++) {
    const step = migrations[from];
    if (!step) {
      throw new Error(`no migration from schemaVersion ${from} to ${from + 1}`);
    }
    doc = { ...step(doc), schemaVersion: from + 1 };
  }
  return doc;
}
