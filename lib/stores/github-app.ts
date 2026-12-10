import { createPrivateKey, sign, type KeyObject } from "node:crypto";

export interface AppConfig {
  appId: string;
  installationId: string;
  /** The PEM GitHub generated. Vercel may store its newlines as "\n": both read the same. Never logged. */
  privateKey: string;
  /** The one repo the token is narrowed to. */
  repo: string;
}

/** Fresh: a new token for this call (publish). Otherwise one reused until 5 minutes before it expires (reads). */
export type TokenSource = (fresh?: boolean) => Promise<string>;

const API = "https://api.github.com";
const b64url = (value: string) => Buffer.from(value).toString("base64url");

function readKey(pem: string): KeyObject {
  try {
    return createPrivateKey(pem.replace(/\\n/g, "\n"));
  } catch {
    // Node's own message is safe, but say nothing of the value at all.
    throw new Error("GITHUB_APP_PRIVATE_KEY isn't a PEM private key");
  }
}

/** The App's own JWT (RS256), good for 9 minutes, backdated 60s for clock drift, as GitHub recommends. */
export function appJwt(appId: string, key: KeyObject, now = Date.now()): string {
  const iat = Math.floor(now / 1000) - 60;
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({ iat, exp: iat + 600, iss: appId }))}`;
  return `${unsigned}.${sign("sha256", Buffer.from(unsigned), key).toString("base64url")}`;
}

/**
 * Installation tokens for one repo, narrower than the App itself, in case it's ever widened. Reads get a cached token
 * with only the read permissions asked for (Contents by default; commit statuses for builds). A publish (fresh) gets its
 * own Contents-write token, never cached, so no read holds one.
 */
export function installationTokens(config: AppConfig, fetcher: typeof fetch = fetch, read: Record<string, "read"> = { contents: "read" }): TokenSource {
  const key = readKey(config.privateKey);
  let cached: { token: string; expires: number } | undefined;
  return async (fresh = false) => {
    if (!fresh && cached && cached.expires - Date.now() > 5 * 60_000) return cached.token;
    const permissions = fresh ? { contents: "write" } : read;
    const response = await fetcher(`${API}/app/installations/${config.installationId}/access_tokens`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${appJwt(config.appId, key)}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ repositories: [config.repo], permissions }),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`GitHub App token: ${response.status} ${response.statusText}`);
    const { token, expires_at } = (await response.json()) as { token: string; expires_at: string };
    if (!fresh) cached = { token, expires: Date.parse(expires_at) };
    return token;
  };
}
