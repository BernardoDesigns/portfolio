/**
 * Runs after `next build` (the postbuild script). Public pages must ship no editor JS. Each /work route's client
 * reference manifest names its client boundaries ("use client" files) and, per boundary, the SSR chunks built from
 * that boundary's own import graph: the same graph the browser gets. Those chunks' source maps list every source file
 * in them, so an editor package pulled in anywhere below a boundary shows up. Run with plain Node: it type-strips, so
 * keep to erasable syntax and builtin imports.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

/** The public pages, and the 404 a hidden or unknown study shows, which only the root layout wraps. */
export const PUBLIC_ROUTES = ["/(site)/page", "/(site)/photography/page", "/(site)/work/page", "/(site)/work/[slug]/page", "/_not-found/page"];
/** Editor packages, and this repo's own editor code: the Puck wiring, the edit actions and the editor kit. */
const EDITOR = /node_modules\/(@|%40)(puckeditor|tiptap)\/|^([a-z]+:\/\/\/)?(\[project\]\/|(\.\.\/)+)?(lib\/puck|lib\/edit|components\/editor)\//;
/** A source map entry every slug page must have (the manifest key doesn't count), so a format change fails loudly instead of passing empty. */
const KNOWN = "components/blocks/Video.tsx";
/** The Cmd+Shift+E listener the root layout mounts. Every public route ships it, and nothing editor comes with it. */
export const LISTENER = "lib/shortcut/edit-shortcut.tsx";

type Manifest = {
  clientModules?: Record<string, { id: string | number }>;
  ssrModuleMapping?: Record<string, { "*": { chunks: string[] } }>;
};

/** One route's manifest. The manifest is a script that assigns to globalThis.__RSC_MANIFEST. */
export function readManifest(source: string, route: string): Manifest {
  const sandbox: { __RSC_MANIFEST?: Record<string, Manifest> } = {};
  vm.runInNewContext(source, { globalThis: sandbox });
  const manifest = sandbox.__RSC_MANIFEST?.[route];
  if (!manifest?.clientModules || !manifest.ssrModuleMapping) throw new Error(`${route}: no client modules in its manifest`);
  return manifest;
}

/** Every client boundary of the route, and every source file in the chunks built from it. */
export function clientSources(manifest: Manifest, readMap: (chunk: string) => string): string[] {
  const chunks = new Set(
    Object.values(manifest.clientModules ?? {}).flatMap(({ id }) => manifest.ssrModuleMapping?.[id]?.["*"].chunks ?? []),
  );
  const sources = [...chunks].flatMap((chunk) => {
    const map = JSON.parse(readMap(chunk)) as { sources?: string[]; sections?: { map?: { sources?: string[] } }[] };
    return [...(map.sources ?? []), ...(map.sections ?? []).flatMap((s) => s.map?.sources ?? [])];
  });
  return [...Object.keys(manifest.clientModules ?? {}), ...sources];
}

/** A source map entry ending in `file`, not the manifest key alone. */
const ships = (sources: string[], file: string) => sources.some((s) => s.endsWith(file) && !s.startsWith("[project]"));

/** One line per problem: editor code on a public route, a route without the listener, or a slug page that doesn't reach the Video block. */
export function problems(sourcesByRoute: Record<string, string[]>): string[] {
  return Object.entries(sourcesByRoute).flatMap(([route, sources]) => [
    ...[...new Set(sources.filter((s) => EDITOR.test(s)))].map((s) => `${route} ships editor code: ${s}`),
    ...(ships(sources, LISTENER) ? [] : [`${route}: ${LISTENER} not found, so Cmd+Shift+E does nothing there`]),
    ...(route.includes("[slug]") && !ships(sources, KNOWN) ? [`${route}: ${KNOWN} not found, so the build can't be read`] : []),
  ]);
}

function main() {
  const next = path.join(process.cwd(), ".next");
  const byRoute = Object.fromEntries(
    PUBLIC_ROUTES.map((route) => {
      const file = path.join(next, "server/app", `${route.slice(1)}_client-reference-manifest.js`);
      const manifest = readManifest(fs.readFileSync(file, "utf8"), route);
      return [route, clientSources(manifest, (chunk) => fs.readFileSync(path.join(next, `${chunk}.map`), "utf8"))];
    }),
  );
  const found = problems(byRoute);
  if (found.length) {
    const more = found.length > 10 ? `\n...and ${found.length - 10} more` : "";
    console.error(`Editor JS on a public page:\n${found.slice(0, 10).join("\n")}${more}`);
    process.exit(1);
  }
  console.log(`No editor JS in ${PUBLIC_ROUTES.join(", ")}. Each ships ${LISTENER}.`);
}

if (import.meta.main) main();
