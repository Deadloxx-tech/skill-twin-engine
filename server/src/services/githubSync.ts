import { env } from '../config/env.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { extractSkillsFromText, normalizeSkillList } from './skillTaxonomy.js';

export interface GitHubSyncResult {
  username: string;
  repoCount: number;
  totalStars: number;
  topLanguages: string[];
  verifiedSkills: string[];
  cached: boolean;
}

export function parseGithubUsername(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/^https?:\/\/(?:www\.)?github\.com\/([a-zA-Z0-9-]{1,39})\/?.*$/i);
  if (urlMatch) return urlMatch[1].toLowerCase();

  if (/^[a-zA-Z0-9-]{1,39}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return null;
}

export async function fetchGithubSkills(usernameOrUrl: string): Promise<GitHubSyncResult | null> {
  const username = parseGithubUsername(usernameOrUrl);
  if (!username) return null;

  const cacheKey = `github:profile:${username}`;
  const cachedJson = await cacheGet(cacheKey);
  if (cachedJson) {
    try {
      const parsed = JSON.parse(cachedJson) as GitHubSyncResult;
      return { ...parsed, cached: true };
    } catch {
      // ignore corrupted cache entry
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Skill-Twin-2.0',
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers, signal: controller.signal }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return null;
    }

    const repos = (await res.json()) as Array<{
      name?: string;
      description?: string | null;
      language?: string | null;
      topics?: string[];
      stargazers_count?: number;
      fork?: boolean;
    }>;

    const rawSignals: string[] = [];
    const langCounts = new Map<string, number>();
    let totalStars = 0;

    for (const repo of repos) {
      totalStars += repo.stargazers_count || 0;
      if (repo.language) {
        rawSignals.push(repo.language);
        langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
      }
      if (Array.isArray(repo.topics)) {
        rawSignals.push(...repo.topics);
      }
      const text = `${repo.name || ''} ${repo.description || ''}`;
      rawSignals.push(...extractSkillsFromText(text));
    }

    const topLanguages = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([lang]) => lang);

    const result: GitHubSyncResult = {
      username,
      repoCount: repos.length,
      totalStars,
      topLanguages,
      verifiedSkills: normalizeSkillList(rawSignals),
      cached: false,
    };

    await cacheSet(cacheKey, JSON.stringify(result), 6 * 60 * 60);
    return result;
  } catch {
    clearTimeout(timer);
    return null;
  }
}
