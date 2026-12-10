import { checkSlug, parsePublished, slugsIn, type PublishedStore } from "./types";

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  /** Read-only for now: a fine-grained token with Contents read on this repo. C8 swaps it for the GitHub App. */
  token: string;
}

const DIR = "content/case-studies";

/** Published case studies read from the content branch through the contents API. Always fresh: no fetch cache. */
export function githubPublishedStore(config: GitHubConfig, fetcher: typeof fetch = fetch): PublishedStore {
  async function contents(path: string): Promise<unknown | null> {
    const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${path}?ref=${encodeURIComponent(config.branch)}`;
    const response = await fetcher(url, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${config.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub contents ${path}: ${response.status} ${response.statusText}`);
    return response.json();
  }

  return {
    async read(slug) {
      const path = `${DIR}/${checkSlug(slug)}.json`;
      const file = (await contents(path)) as { type?: string; encoding?: string; content?: string; sha?: string } | null;
      if (!file) return null;
      // Files over 1 MB come back without content. A case study that size means something is embedded that shouldn't be.
      if (file.type !== "file" || file.encoding !== "base64" || typeof file.content !== "string" || !file.sha) {
        throw new Error(`GitHub contents ${path}: not a readable file (over 1 MB, or not a file)`);
      }
      const raw: unknown = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
      return { doc: parsePublished(slug, raw, `${slug}.json`), sha: file.sha };
    },
    async list() {
      const entries = (await contents(DIR)) as { name: string; type: string }[] | null;
      // The folder always exists, so a 404 here means a wrong owner, repo or branch, or a token that can't see it.
      if (!entries) throw new Error(`GitHub contents ${DIR}: not found on ${config.owner}/${config.repo}@${config.branch}`);
      return slugsIn(entries.filter((entry) => entry.type === "file").map((entry) => entry.name));
    },
  };
}
