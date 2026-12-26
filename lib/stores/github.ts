import type { TokenSource } from "./github-app";
import {
  checkCommit,
  checkSlug,
  gitBlobSha,
  mediaKey,
  MissingMediaError,
  orderIn,
  parsePublished,
  PublishConflictError,
  slugsIn,
  withOrder,
  cleanLines,
  cleanSentence,
  linesIn,
  sentenceIn,
  withLines,
  withSentence,
  parseHomeChange,
  photographyIn,
  withHidden,
  withHome,
  withIndex,
  type Commit,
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
const SITE = "content/site.json";
const textOf = (file: FileEntry | null) => (file?.encoding === "base64" && typeof file.content === "string" ? Buffer.from(file.content, "base64").toString("utf8") : null);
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
  type Calls = ReturnType<typeof calls>;
  const mediaAt = async (gh: Calls, slug: string, head: string) => (await gh<FileEntry[]>(`contents/public/media/${slug}?ref=${head}`)) ?? [];

  /**
   * One commit on the branch under one fresh token: files(head) checks and lists the tree entries against that head,
   * then the ref moves only as a fast-forward. If main moved meanwhile, it tries again from the new head.
   */
  async function land(message: string, files: (gh: Calls, head: string) => Promise<object[]>): Promise<string>;
  async function land(message: string, files: (gh: Calls, head: string) => Promise<object[]>, orNothing: true): Promise<string | null>;
  async function land(message: string, files: (gh: Calls, head: string) => Promise<object[]>, orNothing = false): Promise<string | null> {
    const token = await config.token(true);
    const gh = calls(config, async () => token, fetcher);
    for (let attempt = 1; ; attempt++) {
      const ref = await gh<{ object: { sha: string } }>(`git/ref/heads/${config.branch}`);
      if (!ref) throw new Error(`GitHub: no branch ${config.branch} on ${config.owner}/${config.repo}`);
      const head = ref.object.sha;
      const tree = await files(gh, head);
      // Nothing differs from the head: no empty commit, so no build for nothing.
      if (orNothing && !tree.length) return null;
      const baseTree = (await gh<{ tree: { sha: string } }>(`git/commits/${head}`))!.tree.sha;
      const made = await gh<{ sha: string }>("git/trees", { method: "POST", body: { base_tree: baseTree, tree } });
      const commit = await gh<{ sha: string }>("git/commits", { method: "POST", body: { message, tree: made!.sha, parents: [head] } });
      try {
        await gh(`git/refs/heads/${config.branch}`, { method: "PATCH", body: { sha: commit!.sha, force: false } });
        return commit!.sha;
      } catch (error) {
        // 422 (or 409): not a fast-forward, main moved. Anything else, or out of tries, is a real failure.
        if (!(error instanceof GitHubError && [409, 422].includes(error.status)) || attempt === ATTEMPTS) throw error;
      }
    }
  }

  /** A null sha deletes the path from the tree. */
  const gone = (path: string) => ({ path, mode: "100644", type: "blob", sha: null });

  /** The tree entries that delete a study, if its file is still at expect's sha at this head: the JSON and all its media. */
  async function removal(gh: Calls, head: string, slug: string, expect: string): Promise<object[]> {
    const current = await gh<FileEntry>(`contents/${DIR}/${slug}.json?ref=${head}`);
    if (current?.sha !== expect) throw new PublishConflictError(slug);
    return [gone(`${DIR}/${slug}.json`), ...(await mediaAt(gh, slug, head)).map((f) => gone(`public/media/${slug}/${f.name}`))];
  }

  /**
   * The tree entries that write a study at this head: the JSON, and the media the head lacks. blobs keeps the media
   * blobs made so far (by path), across tries. Nothing when the head already has all of it, unless always.
   */
  async function addition(gh: Calls, head: string, { slug, expect, media, readMedia }: Commit, body: string, blobs: Map<string, string>, always = false): Promise<object[]> {
    // The check and the write share this head: if main moves after it, the ref update fails and we re-check.
    const current = await gh<FileEntry>(`contents/${DIR}/${slug}.json?ref=${head}`);
    if (expect !== "any" && (current?.sha ?? null) !== expect) throw new PublishConflictError(slug);
    const published = new Set((await mediaAt(gh, slug, head)).map((f) => f.name));
    const missing = media.filter((n) => !published.has(n));
    if (!always && !missing.length && current?.sha === gitBlobSha(Buffer.from(body))) return [];
    for (const name of missing) {
      const path = `public/media/${slug}/${name}`;
      if (blobs.has(path)) continue;
      const bytes = await readMedia(name);
      if (!bytes) throw new MissingMediaError(slug, name);
      const blob = await gh<{ sha: string }>("git/blobs", { method: "POST", body: { content: bytes.toString("base64"), encoding: "base64" } });
      blobs.set(path, blob!.sha);
    }
    return [
      { path: `${DIR}/${slug}.json`, mode: "100644", type: "blob", content: body },
      ...missing.map((n) => ({ path: `public/media/${slug}/${n}`, mode: "100644", type: "blob", sha: blobs.get(`public/media/${slug}/${n}`) })),
    ];
  }

  return {
    order: async () => orderIn(textOf(await contents<FileEntry>(SITE))),
    sentence: async () => sentenceIn(textOf(await contents<FileEntry>(SITE))),
    photography: async () => photographyIn(textOf(await contents<FileEntry>(SITE))),
    async setSentence(sentence) {
      const clean = cleanSentence(sentence);
      // Read at the head the commit lands on, so an order or reel edit pushed meanwhile is kept.
      const commit = await land("home: sentence", async (gh, head) => [
        { path: SITE, mode: "100644", type: "blob", content: withSentence(textOf(await gh<FileEntry>(`contents/${SITE}?ref=${head}`)), clean) },
      ]);
      return { commit };
    },
    lines: async () => linesIn(textOf(await contents<FileEntry>(SITE))),
    async setLines(lines) {
      const clean = cleanLines(lines);
      const commit = await land("home: story lines", async (gh, head) => [
        { path: SITE, mode: "100644", type: "blob", content: withLines(textOf(await gh<FileEntry>(`contents/${SITE}?ref=${head}`)), clean) },
      ]);
      return { commit };
    },
    async publishHome(raw, moves = {}) {
      const change = parseHomeChange(raw);
      const adds = (moves.add ?? []).map((commit) => ({ commit, body: checkCommit(commit) }));
      for (const { slug } of moves.remove ?? []) checkSlug(slug);
      const moved = new Set([...(moves.remove ?? []), ...adds.map(({ commit }) => commit)].map(({ slug }) => slug));
      const blobs = new Map<string, string>();
      let shas: Record<string, string> = {};
      // Every file is read at the head the commit lands on, so a push meanwhile is kept and a retry starts clean.
      const commit = await land(
        // The photography page's draft holds that page alone, and its commit says so.
        moves.message ?? (Object.keys(change).join() === "photography" ? "photography: publish" : "home: publish"),
        async (gh, head) => {
          shas = {};
          const at = async (path: string) => textOf(await gh<FileEntry>(`contents/${path}?ref=${head}`));
          const tree: object[] = [];
          const before = await at(SITE);
          // The locked studies' cards and the order without the hidden ones, laid over the file as this head has it.
          const site = withIndex(withHome(before, change), moves.cards, moves.unlist);
          if (site !== null && site !== before) tree.push({ path: SITE, mode: "100644", type: "blob", content: site });
          for (const [slug, hidden] of Object.entries(change.hidden ?? {})) {
            if (moved.has(slug)) continue;
            const current = await at(`${DIR}/${slug}.json`);
            const body = current && withHidden(slug, current, hidden);
            if (!body) continue;
            tree.push({ path: `${DIR}/${slug}.json`, mode: "100644", type: "blob", content: body });
            shas[slug] = gitBlobSha(Buffer.from(body));
          }
          for (const { slug, expect } of moves.remove ?? []) tree.push(...(await removal(gh, head, slug, expect)));
          for (const { slug, names, read } of moves.media ?? []) {
            const there = new Set((await mediaAt(gh, slug, head)).map((f) => f.name));
            for (const name of names) {
              const path = `public/media/${mediaKey(slug, name)}`;
              if (there.has(name)) continue;
              if (!blobs.has(path)) {
                const bytes = await read(name);
                if (!bytes) throw new MissingMediaError(slug, name);
                const blob = await gh<{ sha: string }>("git/blobs", { method: "POST", body: { content: bytes.toString("base64"), encoding: "base64" } });
                blobs.set(path, blob!.sha);
              }
              tree.push({ path, mode: "100644", type: "blob", sha: blobs.get(path) });
            }
          }
          for (const { commit, body } of adds) {
            tree.push(...(await addition(gh, head, commit, body, blobs)));
            shas[commit.slug] = gitBlobSha(Buffer.from(body));
          }
          return tree;
        },
        true,
      );
      return { commit, shas };
    },
    async setOrder(slugs) {
      // Read at the head the commit lands on, so a reel edit pushed meanwhile is kept.
      const commit = await land("reorder: case studies", async (gh, head) => [
        { path: SITE, mode: "100644", type: "blob", content: withOrder(textOf(await gh<FileEntry>(`contents/${SITE}?ref=${head}`)), slugs) },
      ]);
      return { commit };
    },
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
      const blobs = new Map<string, string>();
      const made = await land(`publish: ${commit.slug}`, (gh, head) => addition(gh, head, commit, body, blobs, true));
      return { sha: gitBlobSha(Buffer.from(body)), commit: made };
    },
    async remove(slug, expect) {
      checkSlug(slug);
      const commit = await land(`delete: ${slug}`, (gh, head) => removal(gh, head, slug, expect));
      return { commit };
    },
    async readMedia(slug, name) {
      const path = `public/media/${mediaKey(slug, name)}`;
      const file = await contents<FileEntry>(path);
      if (!file?.sha) return null;
      if (file.encoding === "base64" && file.content) return Buffer.from(file.content, "base64");
      // Over 1 MB the contents API leaves the bytes out; the blob API has them.
      const blob = await api<{ content: string }>(`git/blobs/${file.sha}`);
      return blob ? Buffer.from(blob.content, "base64") : null;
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
