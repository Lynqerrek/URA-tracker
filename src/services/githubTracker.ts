import type {
  RateLimitInfo,
  TrackerApiResponse,
} from '../types/tracker';

const CACHE_STORAGE_KEY = 'ura_cached_summary';
const CACHE_TIMESTAMP_KEY = 'ura_cached_at';
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 mins cache in browser localStorage
const MIN_CLIENT_SYNC_INTERVAL_MS = 10 * 1000; // 10s cooldown

let lastSuccessfulFetchAtMs = 0;
let backendConfirmed = false;

// 100% REST-API-free rate limit indicator
const API_FREE_INFO: RateLimitInfo = {
  remaining: 999999,
  limit: 999999,
  statusText: '100% Rate-Limit Free (Native Git & Snapshot Engine — 0 REST calls)',
};

export function getCachedRateLimitInfo(): RateLimitInfo {
  return API_FREE_INFO;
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

/**
 * Loads tracker data 100% WITHOUT the restricted GitHub REST API (api.github.com).
 * - Backend uses native Git CLI (git clone/git fetch), which is NOT subject to the 60 req/hr REST limit.
 * - Frontend / Static uses the bundled static snapshot JSON.
 * - ZERO calls to api.github.com are ever made.
 */
export async function loadTrackerData(
  forceRefresh: boolean,
  currentData: TrackerApiResponse | null,
): Promise<TrackerApiResponse> {
  const now = Date.now();

  // 1. If not forcing a refresh, load from cache or local snapshot (0 GitHub REST calls)
  if (!forceRefresh) {
    if (currentData && currentData.totals) {
      return {
        ...currentData,
        rateLimited: false,
        rateLimitInfo: API_FREE_INFO,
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
            rateLimited: false,
            rateLimitInfo: API_FREE_INFO,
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
        rateLimited: false,
        rateLimitInfo: API_FREE_INFO,
      };
    }
  }

  // 2. Cooldown check: prevent rapid-fire clicking "Sync"
  if (forceRefresh && now - lastSuccessfulFetchAtMs < MIN_CLIENT_SYNC_INTERVAL_MS && currentData) {
    return {
      ...currentData,
      fromCache: true,
      rateLimited: false,
      rateLimitInfo: API_FREE_INFO,
    };
  }

  // 3. Try server backend endpoint if present (uses native Git clone/fetch, NOT REST API)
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
    return {
      ...backendResult.data,
      rateLimited: false,
      rateLimitInfo: API_FREE_INFO,
    };
  }

  // 4. Static GitHub Pages / Offline environment: reload static JSON snapshot with cache buster
  const freshSnapshot =
    (await fetchJsonSafe<TrackerApiResponse>(`./data/ura-summary.json?_t=${now}`)) ??
    (await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json')) ??
    currentData;

  if (!freshSnapshot) {
    throw new Error('Could not load repository snapshot data');
  }

  lastSuccessfulFetchAtMs = now;
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(freshSnapshot));
    localStorage.setItem(CACHE_TIMESTAMP_KEY, String(now));
  } catch {
    // ignore
  }

  return {
    ...freshSnapshot,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    rateLimited: false,
    rateLimitInfo: API_FREE_INFO,
  };
}
