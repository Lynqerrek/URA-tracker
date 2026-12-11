import type {
  CommitItem,
  ModuleGroup,
  RateLimitInfo,
  RepoFileEntry,
  TrackerApiResponse,
} from '../types/tracker';

const OWNER = 'Lynqerrek';
const URA_REPO = 'URA-Unauthorized-Rooftop-Access';
const GRATEST_REPO = 'gratest';

const TARGET_COMMITS = 1000;
const LOC_PER_COMMIT_RATIO = 1000;
const TARGET_LOC = 1_000_000;

const COLOR_PALETTE = [
  '#00F5A0',
  '#38BDF8',
  '#818CF8',
  '#F59E0B',
  '#F43F5E',
  '#A78BFA',
  '#34D399',
  '#FB7185',
];

const TOKEN_STORAGE_KEY = 'ura_github_token';
const CACHE_STORAGE_KEY = 'ura_cached_summary';
const CACHE_TIMESTAMP_KEY = 'ura_cached_at';
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 mins cache in browser localStorage
const MIN_CLIENT_SYNC_INTERVAL_MS = 30 * 1000; // 30s minimum cooldown between manual syncs

export function getStoredGitHubToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setStoredGitHubToken(token: string | null): void {
  try {
    if (!token || !token.trim()) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
    }
  } catch {
    // ignore storage quota issues
  }
}

let cachedRateLimitInfo: RateLimitInfo | null = null;
let lastSuccessfulFetchAtMs = 0;
let backendConfirmed = false;

export function getCachedRateLimitInfo(): RateLimitInfo | null {
  return cachedRateLimitInfo;
}

function updateRateLimitFromResponse(res: Response): RateLimitInfo | null {
  const rem = res.headers.get('x-ratelimit-remaining');
  const lim = res.headers.get('x-ratelimit-limit');
  const rst = res.headers.get('x-ratelimit-reset');
  const hasToken = Boolean(getStoredGitHubToken());

  if (rem !== null && lim !== null) {
    const remaining = Number(rem);
    const limit = Number(lim);
    const resetDate = rst ? new Date(Number(rst) * 1000) : undefined;
    const resetTime = resetDate
      ? resetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : undefined;

    const info: RateLimitInfo = {
      remaining,
      limit,
      resetTime,
      isTokenConfigured: hasToken,
      statusText: `${remaining}/${limit} requests left (resets ${resetTime ?? 'soon'})`,
    };
    cachedRateLimitInfo = info;
    return info;
  }
  return cachedRateLimitInfo;
}

function isRateLimitExhausted(): boolean {
  if (
    cachedRateLimitInfo &&
    cachedRateLimitInfo.remaining <= 3 &&
    !cachedRateLimitInfo.isTokenConfigured
  ) {
    return true;
  }
  return false;
}

function getGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
  };
  const token = getStoredGitHubToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function inferModuleIdFromPath(filePath: string): string {
  const parts = filePath.split('/').filter(Boolean);
  if (parts[0] === 'src') {
    if (parts.length >= 4 && parts[1] === 'game') return parts[2].toLowerCase();
    if (parts.length >= 3) return parts[1].toLowerCase();
    return 'app';
  }
  if (parts.length >= 2) return parts[0].toLowerCase();
  return 'root';
}

function formatModuleLabel(id: string): string {
  if (id === 'game') return 'Core Engine';
  if (id === 'app') return 'App Shell';
  if (id === 'root') return 'Config & Entry';
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function classifyCommitModule(message: string, knownModuleIds: string[]): string {
  const lower = message.toLowerCase();
  const scopeMatch = lower.match(/^[a-z]+\(([a-z0-9_-]+)\)/);
  if (scopeMatch) {
    const scope = scopeMatch[1];
    if (knownModuleIds.includes(scope)) return scope;
    if (scope === 'camera' && knownModuleIds.includes('physics')) return 'physics';
    if (scope === 'ui' && knownModuleIds.includes('components')) return 'components';
  }
  for (const modId of knownModuleIds) {
    if (modId.length >= 3 && modId !== 'app' && modId !== 'root' && modId !== 'game') {
      if (new RegExp(`\\b${modId}\\b`, 'i').test(lower)) return modId;
    }
  }
  if (knownModuleIds.includes('game')) return 'game';
  return knownModuleIds[0] ?? 'core';
}

type BackendFetchResult =
  | { status: 'ok'; data: TrackerApiResponse }
  | { status: 'no-backend' }
  | { status: 'error'; message: string };

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchBackendSummary(apiUrl: string): Promise<BackendFetchResult> {
  try {
    const res = await fetch(apiUrl, { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';

    if (res.ok && ct.includes('application/json')) {
      const json = (await res.json()) as TrackerApiResponse;
      if (json && json.totals) {
        backendConfirmed = true;
        return { status: 'ok', data: json };
      }
    }

    // Static hosting / GitHub Pages returns 404 or 200 index.html SPA fallback for /api/*
    if (res.status === 404 || (res.ok && ct.includes('text/html'))) {
      return { status: 'no-backend' };
    }

    let message = `Backend sync error (${res.status})`;
    if (ct.includes('application/json')) {
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody?.error) message = errBody.error;
      } catch {
        // ignore parse error
      }
    }
    return { status: 'error', message };
  } catch {
    return backendConfirmed
      ? { status: 'error', message: 'Reconnecting to sync server…' }
      : { status: 'no-backend' };
  }
}

interface GhCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
}

function mergeGratestCommits(
  base: TrackerApiResponse,
  newRawCommits: GhCommit[],
  rateInfo: RateLimitInfo | null,
): TrackerApiResponse {
  const existingCommitsMap = new Map<string, CommitItem>();
  for (const c of base.commits) {
    existingCommitsMap.set(c.sha, c);
  }

  const moduleIds = base.modules.map((m) => m.id);

  for (const raw of newRawCommits) {
    if (!existingCommitsMap.has(raw.sha)) {
      const headline = raw.commit.message.split('\n')[0]?.trim() || 'Update';
      const dateIso = raw.commit.author.date;
      const dateKey = dateIso.slice(0, 10);
      const moduleId = classifyCommitModule(raw.commit.message, moduleIds);

      existingCommitsMap.set(raw.sha, {
        sha: raw.sha,
        shortSha: raw.sha.slice(0, 7),
        repo: 'gratest',
        repoName: 'gratest',
        message: raw.commit.message,
        headline,
        authorName: raw.commit.author.name,
        dateIso,
        dateKey,
        htmlUrl: raw.html_url,
        moduleId,
        additions: 0,
        deletions: 0,
      });
    }
  }

  const allCommits = Array.from(existingCommitsMap.values()).sort((a, b) =>
    b.dateIso.localeCompare(a.dateIso),
  );

  const gratestCommits = allCommits.filter((c) => c.repo === 'gratest');

  return {
    ...base,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    rateLimited: false,
    rateLimitInfo: rateInfo ?? base.rateLimitInfo,
    repos: {
      ...base.repos,
      gratest: {
        ...base.repos.gratest,
        commitCount: gratestCommits.length,
        pushedAt: gratestCommits[0]?.dateIso ?? base.repos.gratest.pushedAt,
      },
    },
    totals: {
      ...base.totals,
      combinedCommits: allCommits.length,
      latestCommitDate: allCommits[0]?.dateIso ?? base.totals.latestCommitDate,
    },
    commits: allCommits,
  };
}

/**
 * Ultra-conservative browser check:
 * Uses EXACTLY ONE lightweight request to gratest commits (per_page=1).
 * Never touches URA (which is frozen and complete).
 * Halts immediately if rate limit is dangerously low.
 */
async function refreshDirectlyInBrowserSafe(
  baseSnapshot: TrackerApiResponse,
): Promise<TrackerApiResponse> {
  const headers = getGitHubHeaders();

  let headRes: Response;
  try {
    headRes = await fetch(
      `https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/commits?per_page=1`,
      { cache: 'no-store', headers },
    );
  } catch (err) {
    return {
      ...baseSnapshot,
      fromCache: true,
      errorMessage: 'Network error contacting GitHub. Operating safely from local snapshot.',
      rateLimitInfo: cachedRateLimitInfo ?? undefined,
    };
  }

  const rateInfo = updateRateLimitFromResponse(headRes);

  if (headRes.status === 403) {
    return {
      ...baseSnapshot,
      fromCache: true,
      rateLimited: true,
      errorMessage: `GitHub API rate limit reached (${rateInfo?.remaining ?? 0}/${rateInfo?.limit ?? 60}). Safe mode active — your other projects are protected.`,
      rateLimitInfo: rateInfo ?? undefined,
    };
  }

  if (!headRes.ok) {
    return {
      ...baseSnapshot,
      fromCache: true,
      errorMessage: `GitHub responded with status ${headRes.status}. Using local snapshot.`,
      rateLimitInfo: rateInfo ?? undefined,
    };
  }

  const latestCommits = (await headRes.json()) as GhCommit[];
  const latestSha = latestCommits[0]?.sha;
  const currentGratestSha = baseSnapshot.commits.find((c) => c.repo === 'gratest')?.sha;

  // If latest commit SHA matches what we already have, 0 new commits!
  // No other requests are needed!
  if (latestSha && latestSha === currentGratestSha) {
    return {
      ...baseSnapshot,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      rateLimited: false,
      rateLimitInfo: rateInfo ?? undefined,
    };
  }

  // If there are new commits, fetch only the first page (max 30 commits)
  if (latestSha && latestSha !== currentGratestSha) {
    try {
      const pageRes = await fetch(
        `https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/commits?per_page=30&page=1`,
        { cache: 'no-store', headers },
      );
      updateRateLimitFromResponse(pageRes);
      if (pageRes.ok) {
        const batch = (await pageRes.json()) as GhCommit[];
        return mergeGratestCommits(baseSnapshot, batch, rateInfo);
      }
    } catch {
      // fallback to base
    }
  }

  return {
    ...baseSnapshot,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    rateLimited: false,
    rateLimitInfo: rateInfo ?? undefined,
  };
}

/**
 * Loads tracker data safely without exhausting GitHub API limits.
 * Default behavior:
 * - forceRefresh = false: Loads local static snapshot (0 GitHub API calls).
 * - forceRefresh = true: Syncs via backend or single lightweight safe query with rate-limit guards.
 */
export async function loadTrackerData(
  forceRefresh: boolean,
  currentData: TrackerApiResponse | null,
): Promise<TrackerApiResponse> {
  const now = Date.now();

  // 1. If not forcing a refresh, load from cache or local snapshot (0 GitHub calls)
  if (!forceRefresh) {
    if (currentData && currentData.totals) {
      return {
        ...currentData,
        rateLimitInfo: cachedRateLimitInfo ?? currentData.rateLimitInfo,
      };
    }

    // Check localStorage cache
    try {
      const storedJson = localStorage.getItem(CACHE_STORAGE_KEY);
      const storedAt = Number(localStorage.getItem(CACHE_TIMESTAMP_KEY) ?? 0);
      if (storedJson && now - storedAt < CLIENT_CACHE_TTL_MS) {
        const parsed = JSON.parse(storedJson) as TrackerApiResponse;
        if (parsed?.totals) {
          return {
            ...parsed,
            fromCache: true,
            rateLimitInfo: cachedRateLimitInfo ?? parsed.rateLimitInfo,
          };
        }
      }
    } catch {
      // ignore
    }

    // Load bundled static snapshot
    const staticSnapshot = await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json');
    if (staticSnapshot && staticSnapshot.totals) {
      try {
        localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(staticSnapshot));
        localStorage.setItem(CACHE_TIMESTAMP_KEY, String(now));
      } catch {
        // ignore
      }
      return {
        ...staticSnapshot,
        fromCache: true,
        rateLimitInfo: cachedRateLimitInfo ?? {
          remaining: 60,
          limit: 60,
          statusText: 'Local snapshot mode (0 API requests used)',
        },
      };
    }
  }

  // 2. Cooldown check: prevent rapid-fire clicking "Sync"
  if (forceRefresh && now - lastSuccessfulFetchAtMs < MIN_CLIENT_SYNC_INTERVAL_MS && currentData) {
    return {
      ...currentData,
      fromCache: true,
      rateLimitInfo: cachedRateLimitInfo ?? currentData.rateLimitInfo,
    };
  }

  // 3. Try server backend endpoint if present (Express server uses local git clone, 0 GitHub REST quota)
  const apiUrl = forceRefresh
    ? './api/github/ura-summary?refresh=1'
    : './api/github/ura-summary';

  const backendResult = await fetchBackendSummary(apiUrl);
  if (backendResult.status === 'ok') {
    lastSuccessfulFetchAtMs = now;
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(backendResult.data));
      localStorage.setItem(CACHE_TIMESTAMP_KEY, String(now));
    } catch {
      // ignore
    }
    return backendResult.data;
  }

  // 4. Rate-limit safe fallback for static/client-only environment
  const baseSnapshot =
    currentData ?? (await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json'));
  if (!baseSnapshot) {
    throw new Error('Could not load base repository data');
  }

  // If rate limit is already exhausted or dangerously low, do NOT touch GitHub API!
  if (isRateLimitExhausted()) {
    return {
      ...baseSnapshot,
      fromCache: true,
      rateLimited: true,
      errorMessage: `GitHub rate limit protected: ${cachedRateLimitInfo?.remaining ?? 0} requests left. Preserving your quota for other projects.`,
      rateLimitInfo: cachedRateLimitInfo ?? undefined,
    };
  }

  // 5. Ultra-conservative 1-call browser refresh
  const refreshed = await refreshDirectlyInBrowserSafe(baseSnapshot);
  lastSuccessfulFetchAtMs = now;
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(refreshed));
    localStorage.setItem(CACHE_TIMESTAMP_KEY, String(now));
  } catch {
    // ignore
  }
  return refreshed;
}
