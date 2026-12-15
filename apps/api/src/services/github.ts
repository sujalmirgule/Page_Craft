import type { ProjectItem } from '@pagecraft/types';

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepageUrl?: string;
  language?: string;
  topics: string[];
  stargazersCount: number;
  forksCount: number;
  updatedAt: string;
}

export async function fetchGitHubRepositories(options: {
  username?: string;
  accessToken?: string;
  perPage?: number;
}): Promise<GitHubRepoSummary[]> {
  const perPage = Math.min(Math.max(options.perPage ?? 20, 1), 50);
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Pagecraft-App/1.0',
  };

  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  let endpoint: string;
  if (options.accessToken && !options.username) {
    endpoint = `https://api.github.com/user/repos?sort=updated&per_page=${perPage}&type=owner`;
  } else if (options.username) {
    const cleanUser = encodeURIComponent(options.username.trim());
    endpoint = `https://api.github.com/users/${cleanUser}/repos?sort=updated&per_page=${perPage}&type=owner`;
  } else {
    throw new Error('GITHUB_USERNAME_REQUIRED: Provide a GitHub username or connect GitHub OAuth.');
  }

  const resp = await fetch(endpoint, { headers });
  if (!resp.ok) {
    if (resp.status === 404) {
      throw new Error('GITHUB_USER_NOT_FOUND: GitHub user account was not found.');
    }
    if (resp.status === 401) {
      throw new Error('GITHUB_UNAUTHORIZED: GitHub credentials are expired or invalid.');
    }
    throw new Error(`GITHUB_API_ERROR: Upstream returned HTTP ${resp.status}`);
  }

  const repos = (await resp.json()) as any[];
  return repos
    .filter((repo) => !repo.fork)
    .map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description || '',
      htmlUrl: repo.html_url,
      homepageUrl: repo.homepage && /^https?:\/\//i.test(repo.homepage) ? repo.homepage : undefined,
      language: repo.language || undefined,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stargazersCount: Number(repo.stargazers_count || 0),
      forksCount: Number(repo.forks_count || 0),
      updatedAt: repo.updated_at,
    }));
}

export function mapGitHubReposToProjectItems(repos: GitHubRepoSummary[]): ProjectItem[] {
  return repos.map((repo) => {
    const tags = Array.from(
      new Set([
        ...(repo.language ? [repo.language] : []),
        ...repo.topics.slice(0, 5),
      ])
    ).slice(0, 6);

    return {
      id: `gh-${repo.id}`,
      title: repo.name,
      description: (repo.description || `Open-source repository ${repo.fullName}`).slice(0, 1000),
      tags,
      ...(repo.homepageUrl ? { demoUrl: repo.homepageUrl } : {}),
      repoUrl: repo.htmlUrl,
    };
  });
}
