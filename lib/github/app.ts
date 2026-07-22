import "server-only";

import { createSign } from "node:crypto";
import { requireGitHubAppConfig } from "@/lib/github/config";

const API_VERSION = "2026-03-10";

export type GitHubRepository = {
  id: string;
  name: string;
  fullName: string;
  ownerLogin: string;
  htmlUrl: string;
  defaultBranch: string;
  private: boolean;
  archived: boolean;
};

export type GitHubInstallation = {
  id: string;
  accountId: string;
  accountLogin: string;
  accountType: string;
  repositorySelection: string;
  permissions: Record<string, string>;
};

export type GitHubApiRepository = {
  id: number | string;
  name: string;
  full_name: string;
  html_url: string;
  default_branch?: string;
  private?: boolean;
  archived?: boolean;
  owner?: { login: string };
};

function appJwt() {
  const config = requireGitHubAppConfig();
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iat: now - 60, exp: now + 540, iss: config.appId })}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  return `${unsigned}.${signer.sign(config.privateKey).toString("base64url")}`;
}

async function githubFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "atlas-build-week",
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`GitHub API ${response.status}: ${detail.slice(0, 300)}`);
  }
  return response.json() as Promise<T>;
}

/**
 * Mint a short-lived (≈60 min) installation access token. This is what lets
 * Atlas clone a private repository the user has actually granted access to —
 * scoped to that installation only, never a personal token, never persisted.
 */
export async function createInstallationToken(installationId: string): Promise<string> {
  const result = await githubFetch<{ token: string }>(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    appJwt(),
    { method: "POST" },
  );
  return result.token;
}

/**
 * The installation currently granting the app access to a repository, resolved
 * from GitHub itself. Authoritative even when the database holds stale rows from
 * earlier reinstalls. Returns null if the repo has no installation or the JWT
 * is rejected.
 */
export async function installationIdForRepo(fullName: string): Promise<string | null> {
  const owner = fullName.split("/")[0]?.toLowerCase();
  if (!owner) return null;
  try {
    // The app has one installation per account, so match the repository's owner
    // against the app's live installation list. This is more reliable than
    // GET /repos/{owner}/{repo}/installation, which was observed to 404 for a
    // repo the installation can still access.
    const installations = await githubFetch<Array<{ id: number; account: { login: string } | null }>>(
      `https://api.github.com/app/installations?per_page=100`,
      appJwt(),
    );
    const match = installations.find(
      (installation) => installation.account?.login?.toLowerCase() === owner,
    );
    return match ? String(match.id) : null;
  } catch {
    return null;
  }
}

/**
 * Mint an installation token for a repository, self-healing a stale stored
 * installation id. Reinstalling a GitHub App changes the numeric installation
 * id; the database can keep older rows, so the stored id may 404. When it does,
 * we ask GitHub which installation actually serves this repository and retry, so
 * a reinstall does not silently break every GitHub-backed feature.
 */
export async function createInstallationTokenForRepo(
  installationId: string,
  fullName: string,
): Promise<string> {
  try {
    return await createInstallationToken(installationId);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("404")) throw error;
    const resolved = await installationIdForRepo(fullName);
    if (!resolved || resolved === installationId) throw error;
    return await createInstallationToken(resolved);
  }
}

/** Revoke a short-lived installation token as soon as a ProofPatch run ends. */
export async function revokeInstallationToken(token: string): Promise<void> {
  const response = await fetch("https://api.github.com/installation/token", {
    method: "DELETE",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "atlas-build-week",
    },
    cache: "no-store",
  });
  if (!response.ok && response.status !== 401) {
    const detail = await response.text();
    throw new Error(`GitHub token revocation ${response.status}: ${detail.slice(0, 200)}`);
  }
}

/** Open a pull request on a user repository using an installation token. */
export async function createPullRequest(input: {
  token: string;
  fullName: string;
  head: string;
  base: string;
  title: string;
  body: string;
  /** Open as a draft (proposed, not ready to merge). */
  draft?: boolean;
}): Promise<{ htmlUrl: string; number: number; isDraft: boolean }> {
  const create = (draft: boolean) =>
    githubFetch<{ html_url: string; number: number; draft?: boolean }>(
      `https://api.github.com/repos/${input.fullName}/pulls`,
      input.token,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: input.title,
          body: input.body,
          head: input.head,
          base: input.base,
          draft,
        }),
      },
    );

  try {
    const result = await create(input.draft ?? false);
    return { htmlUrl: result.html_url, number: result.number, isDraft: Boolean(result.draft) };
  } catch (error) {
    // Draft pull requests are unavailable on some plans/repos and fail with 422.
    // A proven fix must not be lost to that limitation — retry once as a normal
    // PR. A 422 for any other reason (e.g. no diff) will surface on the retry.
    if (input.draft && error instanceof Error && error.message.includes("422")) {
      const result = await create(false);
      return { htmlUrl: result.html_url, number: result.number, isDraft: false };
    }
    throw error;
  }
}

/**
 * Read a single file from a repository via the Contents API. Used to detect a
 * project's own test command instead of asking the operator to guess it.
 * Returns null when the file is absent so callers can degrade gracefully.
 */
export async function getRepositoryFile(
  token: string,
  fullName: string,
  filePath: string,
): Promise<string | null> {
  try {
    const result = await githubFetch<{ content?: string; encoding?: string }>(
      `https://api.github.com/repos/${fullName}/contents/${filePath}`,
      token,
    );
    if (!result.content) return null;
    return Buffer.from(result.content, (result.encoding as BufferEncoding) || "base64").toString("utf8");
  } catch {
    return null;
  }
}

/** List the repository tree so the analyzer can choose what to read. */
export async function listRepositoryTree(
  token: string,
  fullName: string,
  ref: string,
): Promise<{ path: string; type: string; size?: number }[]> {
  try {
    const result = await githubFetch<{ tree?: { path: string; type: string; size?: number }[] }>(
      `https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
      token,
    );
    return result.tree ?? [];
  } catch {
    return [];
  }
}

export async function exchangeOAuthCode(code: string, verifier: string) {
  const config = requireGitHubAppConfig();
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "atlas-build-week" },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      code_verifier: verifier,
      redirect_uri: `${config.appUrl}/api/github/callback`,
    }),
    cache: "no-store",
  });
  const result = await response.json() as { access_token?: string; error_description?: string };
  if (!response.ok || !result.access_token) throw new Error(result.error_description || "GitHub did not issue a user access token.");
  return result.access_token;
}

export async function getGitHubUser(token: string) {
  return githubFetch<{ id: number | string; login: string }>("https://api.github.com/user", token);
}

export async function getInstallation(installationId: string): Promise<GitHubInstallation> {
  const value = await githubFetch<{
    id: number | string;
    account: { id: number | string; login: string; type: string };
    repository_selection: string;
    permissions: Record<string, string>;
  }>(`https://api.github.com/app/installations/${installationId}`, appJwt());
  return {
    id: String(value.id),
    accountId: String(value.account.id),
    accountLogin: value.account.login,
    accountType: value.account.type,
    repositorySelection: value.repository_selection,
    permissions: value.permissions,
  };
}

export function mapGitHubRepository(repository: GitHubApiRepository): GitHubRepository {
  return {
    id: String(repository.id),
    name: repository.name,
    fullName: repository.full_name,
    ownerLogin: repository.owner?.login || repository.full_name.split("/")[0] || "unknown",
    htmlUrl: repository.html_url,
    defaultBranch: repository.default_branch || "main",
    private: Boolean(repository.private),
    archived: Boolean(repository.archived),
  };
}

export async function getUserInstallationRepositories(userToken: string, installationId: string) {
  const repositories: GitHubRepository[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const result = await githubFetch<{ repositories: GitHubApiRepository[] }>(
      `https://api.github.com/user/installations/${installationId}/repositories?per_page=100&page=${page}`,
      userToken,
    );
    repositories.push(...result.repositories.map(mapGitHubRepository));
    if (result.repositories.length < 100) break;
  }
  return repositories;
}
