import type { TokenSource } from "./github-app";
import {
  checkCommit,
  checkSlug,
  gitBlobSha,
  MissingMediaError,
  parsePublished,
  PublishConflictError,
  slugsIn,
  type PublishedStore,
} from "./types";

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  /** Installation tokens from the GitHub App (lib/stores/github-app). */
  token: TokenSource;
  /** Commit-statuses-read tokens, for build(): never a Contents one. Without it, build() refuses. */
  statusToken?: TokenSource;
}

const DIR = "content/case-studies";
/** Tries when main moves between reading it and updating it (someone else pushed). Each try re-checks the sha. */
const ATTEMPTS = 3;

type FileEntry = { type?: string; encoding?: string; content?: string; sha?: string; name?: string };

/**
 * Published case studies on the content branch: read through the contents API (always fresh, no fetch cache), and
 * published as one commit through the git data API.
 */
export function githubPublishedStore(config: GitHubConfig, fetcher: typeof fetch = fetch): PublishedStore {
  const api = calls(config, config.token, fetcher);
  const contents = <T>(path: string, ref: string = config.branch) => api<T>(`contents/${path}?ref=${encodeURIComponent(ref)}`);

  return {
    async read(slug) {
      const path = `${DIR}/${checkSlug(slug)}.json`;
      const file = await contents<FileEntry>(path);
      if (!file) return null;
      // Files over 1 MB come back without content. A case study that size means something is embedded that shouldn't be.
      if (file.type !== "file" || file.encoding !== "base64" || typeof file.content !== "string" || !file.sha) {
        throw new Error(`GitHub contents ${path}: not a readable file (over 1 MB, or not a file)`);
      }
      const raw: unknown = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
      return { doc: parsePublished(slug, raw, `${slug}.json`), sha: file.sha };
    },
    async list() {
      const entries = await contents<FileEntry[]>(DIR);
      // The folder always exists, so a 404 here means a wrong owner, repo or branch, or a token that can't see it.
      if (!entries) throw new Error(`GitHub contents ${DIR}: not found on ${config.owner}/${config.repo}@${config.branch}`);
      return slugsIn(entries.filter((entry) => entry.type === "file").map((entry) => entry.name!));
    },
    async commit(commit) {
      const body = checkCommit(commit);
      const { slug, expect, media, readMedia } = commit;
      // One fresh token for the whole publish.
      const token = await config.token(true);
      const gh = calls(config, async () => token, fetcher);
      const blobs = new Map<string, string>(); // media blob shas, kept across tries
      for (let attempt = 1; ; attempt++) {
        const ref = await gh<{ object: { sha: string } }>(`git/ref/heads/${config.branch}`);
        if (!ref) throw new Error(`GitHub: no branch ${config.branch} on ${config.owner}/${config.repo}`);
        const head = ref.object.sha;
        // The check and the write share this head: if main moves after it, the ref update below fails and we re-check.
        const current = await gh<FileEntry>(`contents/${DIR}/${slug}.json?ref=${head}`);
        if (expect !== "any" && (current?.sha ?? null) !== expect) throw new PublishConflictError(slug);
        const published = new Set(((await gh<FileEntry[]>(`contents/public/media/${slug}?ref=${head}`)) ?? []).map((f) => f.name));
        for (const name of media.filter((n) => !published.has(n) && !blobs.has(n))) {
          const bytes = await readMedia(name);
          if (!bytes) throw new MissingMediaError(slug, name);
          const blob = await gh<{ sha: string }>("git/blobs", { method: "POST", body: { content: bytes.toString("base64"), encoding: "base64" } });
          blobs.set(name, blob!.sha);
        }
        const files = [
          { path: `${DIR}/${slug}.json`, mode: "100644", type: "blob", content: body },
          ...media.filter((n) => !published.has(n)).map((n) => ({ path: `public/media/${slug}/${n}`, mode: "100644", type: "blob", sha: blobs.get(n) })),
        ];
        const baseTree = (await gh<{ tree: { sha: string } }>(`git/commits/${head}`))!.tree.sha;
        const tree = await gh<{ sha: string }>("git/trees", { method: "POST", body: { base_tree: baseTree, tree: files } });
        const made = await gh<{ sha: string }>("git/commits", { method: "POST", body: { message: `publish: ${slug}`, tree: tree!.sha, parents: [head] } });
        try {
          await gh(`git/refs/heads/${config.branch}`, { method: "PATCH", body: { sha: made!.sha, force: false } });
          return { sha: gitBlobSha(Buffer.from(body)), commit: made!.sha };
        } catch (error) {
          // 422 (or 409): not a fast-forward, main moved. Anything else, or out of tries, is a real failure.
          if (!(error instanceof GitHubError && [409, 422].includes(error.status)) || attempt === ATTEMPTS) throw error;
        }
      }
    },
    /**
     * Vercel's GitHub integration posts a "Vercel" commit status for each deployment: pending while it builds, then
     * success or failure. A push to the content branch deploys to Production. No status yet: not started, so building.
     */
    async build(commit) {
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("not a commit sha");
      if (!config.statusToken) throw new Error("build() needs a statusToken");
      const status = await calls(config, config.statusToken, fetcher)<{ statuses: { context: string; state: string }[] }>(`commits/${commit}/status`);
      // Exactly "Vercel": with a second project linked, Vercel names them "Vercel – <project>" and this never says Live.
      const state = status?.statuses.find((s) => s.context === "Vercel")?.state;
      return state === "success" ? "live" : state === "failure" || state === "error" ? "failed" : "building";
    },
  };
}

class GitHubError extends Error {
  override name = "GitHubError";
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls on this repo. null on a read's 404. Any other failure names the call and its status, never the token. */
function calls(config: GitHubConfig, token: TokenSource, fetcher: typeof fetch) {
  const base = `https://api.github.com/repos/${config.owner}/${config.repo}`;
  return async <T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T | null> => {
    const method = init.method ?? "GET";
    const response = await fetcher(`${base}/${path}`, {
      method,
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${await token()}`, "X-GitHub-Api-Version": "2022-11-28" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    // A missing file or folder on a read is an answer; on a write it is a failure, never a success.
    if (response.status === 404 && method === "GET") return null;
    if (!response.ok) throw new GitHubError(`GitHub ${method} ${path.split("?")[0]}: ${response.status} ${response.statusText}`, response.status);
    return (await response.json()) as T;
  };
}
