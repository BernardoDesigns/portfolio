import { describe, expect, it } from "vitest";
import { clientSources, LISTENER, problems, readManifest } from "../check-public-bundles";

const SLUG = "/(site)/work/[slug]/page";
const VIDEO = "[project]/components/blocks/Video.tsx";
const LISTEN = `[project]/${LISTENER}`;
const LINK = "[project]/node_modules/next/dist/client/app-dir/link.js";

/** The shape next build writes: a script that assigns the route's manifest to globalThis. */
const manifestScript = (route: string, modules: Record<string, string[]>) => {
  const ids = Object.keys(modules);
  const clientModules = Object.fromEntries(ids.map((m, i) => [m, { id: i }]));
  const ssrModuleMapping = Object.fromEntries(ids.map((m, i) => [i, { "*": { chunks: modules[m] } }]));
  return `(() => { const m = ${JSON.stringify({ clientModules, ssrModuleMapping })};
  (globalThis.__RSC_MANIFEST ??= {})[${JSON.stringify(route)}] = m; })();`;
};

/** Source maps as Turbopack writes them: sections, each with its own sources, paths relative and percent-encoded. */
const maps: Record<string, string> = {
  "video.js": JSON.stringify({ version: 3, sources: [], sections: [{ map: { sources: ["../../../../components/blocks/Video.tsx"] } }] }),
  "link.js": JSON.stringify({ version: 3, sources: ["../../../../node_modules/next/dist/client/app-dir/link.js"] }),
  "listen.js": JSON.stringify({ version: 3, sources: [`../../../../${LISTENER}`] }),
  "island.js": JSON.stringify({
    version: 3,
    sections: [
      { map: { sources: ["../../../../components/blocks/RichIsland.tsx"] } },
      { map: { sources: ["../../../../node_modules/%40tiptap/react/dist/index.js"] } },
    ],
  }),
};
const sourcesOf = (route: string, modules: Record<string, string[]>) =>
  clientSources(readManifest(manifestScript(route, modules), route), (chunk) => maps[chunk]);

describe("the public bundle check", () => {
  it("reads every boundary and every source in the chunks built from it", () => {
    expect(sourcesOf(SLUG, { [VIDEO]: ["video.js"], [LINK]: ["link.js"] })).toEqual([
      VIDEO,
      LINK,
      "../../../../components/blocks/Video.tsx",
      "../../../../node_modules/next/dist/client/app-dir/link.js",
    ]);
    expect(() => readManifest(manifestScript("/other/page", {}), SLUG)).toThrow("no client modules");
  });

  it("passes a slug page that ships only the Video block, the listener and Next's own modules", () => {
    expect(problems({ [SLUG]: sourcesOf(SLUG, { [VIDEO]: ["video.js"], [LISTEN]: ["listen.js"], [LINK]: ["link.js"] }) })).toEqual([]);
  });

  it("fails a public route that doesn't ship the Cmd+Shift+E listener", () => {
    expect(problems({ "/(site)/page": [LINK] })).toEqual(["/(site)/page: lib/shortcut/edit-shortcut.tsx not found, so Cmd+Shift+E does nothing there"]);
  });

  it.each(["lib/puck/editor.tsx", "lib/edit/autosave.ts", "components/editor/PointerMenu.tsx"])("fails on this repo's editor code: %s", (file) => {
    const sources = [`../../../../${LISTENER}`, `../../../../${file}`];
    expect(problems({ "/(site)/page": sources })).toEqual([`/(site)/page ships editor code: ../../../../${file}`]);
  });

  it("leaves a package's own lib/edit or components/editor alone: only this repo's editor code counts", () => {
    const listener = `../../../../${LISTENER}`;
    const sources = [listener, "../../../../node_modules/x/lib/edit/y.js", "[project]/node_modules/x/components/editor/z.js"];
    expect(problems({ "/(site)/page": sources })).toEqual([]);
    expect(problems({ "/(site)/page": [listener, "[project]/lib/puck/editor.tsx"] })).toEqual(["/(site)/page ships editor code: [project]/lib/puck/editor.tsx"]);
    // If Turbopack's source format changes, this repo's editor code still counts.
    for (const source of ["turbopack:///[project]/lib/edit/autosave.ts", "components/editor/PointerMenu.tsx"]) {
      expect(problems({ "/(site)/page": [listener, source] })).toEqual([`/(site)/page ships editor code: ${source}`]);
    }
  });

  it("fails on editor code a local boundary pulls in, not only on an editor boundary", () => {
    const sources = sourcesOf(SLUG, { [VIDEO]: ["video.js"], [LISTEN]: ["listen.js"], "[project]/components/blocks/RichIsland.tsx": ["island.js"] });
    expect(problems({ [SLUG]: sources })).toEqual([`${SLUG} ships editor code: ../../../../node_modules/%40tiptap/react/dist/index.js`]);
  });

  it("fails on a Puck boundary itself", () => {
    const puck = "[project]/node_modules/@puckeditor/core/dist/index.mjs <module evaluation>";
    expect(problems({ "/(site)/work/page": [LINK, `../../../../${LISTENER}`, puck] })).toEqual([`/(site)/work/page ships editor code: ${puck}`]);
  });

  it("fails when the slug page never reaches the Video block, so an unreadable build can't pass empty", () => {
    const missing = [`${SLUG}: components/blocks/Video.tsx not found, so the build can't be read`];
    const listener = `../../../../${LISTENER}`;
    expect(problems({ [SLUG]: [listener] })).toEqual(missing);
    // The boundary is listed but its chunk's map has no sources: the manifest key alone mustn't satisfy the check.
    expect(problems({ [SLUG]: [VIDEO, listener] })).toEqual(missing);
  });
});
