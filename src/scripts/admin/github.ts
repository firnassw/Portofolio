// GitHub Contents API client. Token lives only in sessionStorage.
export const REPO = "firnassw/Portofolio";
export const BRANCH = "master";
const API = "https://api.github.com";

export interface RepoFile {
  name: string;
  path: string;
  sha: string;
}

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) detail = data.message;
    } catch { /* keep statusText */ }
    throw new GitHubError(res.status, detail);
  }
  return (await res.json()) as T;
}

export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

export function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function getUser(token: string): Promise<{ login: string; avatar_url: string }> {
  return request(token, "/user");
}

export async function listDir(token: string, dir: string): Promise<RepoFile[]> {
  const items = await request<Array<{ name: string; path: string; sha: string; type: string }>>(
    token,
    `/repos/${REPO}/contents/${dir}?ref=${BRANCH}`,
  );
  return items.filter((i) => i.type === "file" && i.name.endsWith(".md"));
}

export async function readFile(token: string, path: string): Promise<{ content: string; sha: string }> {
  const data = await request<{ content: string; sha: string }>(
    token,
    `/repos/${REPO}/contents/${path}?ref=${BRANCH}`,
  );
  return { content: decodeBase64Utf8(data.content), sha: data.sha };
}

export async function writeFile(
  token: string,
  path: string,
  contentBase64: string,
  message: string,
  sha?: string,
): Promise<{ sha: string; commitUrl: string }> {
  const data = await request<{ content: { sha: string }; commit: { html_url: string } }>(
    token,
    `/repos/${REPO}/contents/${path}`,
    {
      method: "PUT",
      body: JSON.stringify({ message, content: contentBase64, branch: BRANCH, ...(sha ? { sha } : {}) }),
    },
  );
  return { sha: data.content.sha, commitUrl: data.commit.html_url };
}

export async function deleteFile(token: string, path: string, sha: string, message: string): Promise<void> {
  await request(token, `/repos/${REPO}/contents/${path}`, {
    method: "DELETE",
    body: JSON.stringify({ message, sha, branch: BRANCH }),
  });
}
