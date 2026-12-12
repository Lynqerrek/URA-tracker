import type {
  RateLimitInfo,
  TrackerApiResponse,
} from '../types/tracker';

const CACHE_STORAGE_KEY = 'ura_cached_summary';
const CACHE_TIMESTAMP_KEY = 'ura_cached_at';
const MIN_CLIENT_SYNC_INTERVAL_MS = 2 * 1000; // 2s double-click guard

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

function readLocalStorageSnapshot(): TrackerApiResponse | null {
  try {
    const storedJson = localStorage.getItem(CACHE_STORAGE_KEY);
    if (storedJson) {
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
  return null;
}

function writeLocalStorageSnapshot(data: TrackerApiResponse): void {
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(CACHE_TIMESTAMP_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

/**
 * Fast local hydration for instant initial paint while the backend fetches live git commits.
 */
export async function loadCachedSnapshot(): Promise<TrackerApiResponse | null> {
  const cached = readLocalStorageSnapshot();
  if (cached) return cached;

  const staticSnapshot = await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json');
  if (staticSnapshot && staticSnapshot.totals) {
    return {
      ...staticSnapshot,
      fromCache: true,
      rateLimited: false,
      rateLimitInfo: API_FREE_INFO,
    };
  }
  return null;
}

/**
 * Clears localStorage cache and reloads the bundled static JSON snapshot.
 */
export async function resetToBundledSnapshot(): Promise<TrackerApiResponse> {
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
    localStorage.removeItem(CACHE_TIMESTAMP_KEY);
  } catch {
    // ignore
  }
  const now = Date.now();
  const staticSnapshot =
    (await fetchJsonSafe<TrackerApiResponse>(`./data/ura-summary.json?_t=${now}`)) ??
    (await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json'));

  if (!staticSnapshot || !staticSnapshot.totals) {
    throw new Error('Could not load bundled repository snapshot');
  }

  writeLocalStorageSnapshot(staticSnapshot);
  return {
    ...staticSnapshot,
    fromCache: true,
    rateLimited: false,
    rateLimitInfo: API_FREE_INFO,
  };
}

/**
 * Loads tracker data 100% WITHOUT the restricted GitHub REST API (api.github.com).
 * - Backend uses native Git CLI (git clone/git fetch), which is NOT subject to the 60 req/hr REST limit.
 * - Static hosting falls back to the bundled static snapshot JSON.
 * - ZERO calls to api.github.com are ever made.
 */
export async function loadTrackerData(
  forceRefresh: boolean,
  currentData: TrackerApiResponse | null,
): Promise<TrackerApiResponse> {
  const now = Date.now();

  // 1. Short double-click guard for rapid repeated manual syncs
  if (forceRefresh && now - lastSuccessfulFetchAtMs < MIN_CLIENT_SYNC_INTERVAL_MS && currentData) {
    return {
      ...currentData,
      fromCache: true,
      rateLimited: false,
      rateLimitInfo: API_FREE_INFO,
    };
  }

  // 2. Always query backend endpoint first (uses native Git clone/fetch, 0 REST API calls)
  const apiUrl = forceRefresh
    ? `./api/github/ura-summary?refresh=1&_t=${now}`
    : `./api/github/ura-summary?_t=${now}`;

  const backendResult = await fetchBackendSummary(apiUrl);
  if (backendResult.status === 'ok') {
    lastSuccessfulFetchAtMs = Date.now();
    writeLocalStorageSnapshot(backendResult.data);
    return {
      ...backendResult.data,
      rateLimited: false,
      rateLimitInfo: API_FREE_INFO,
    };
  }

  // 3. Static hosting / offline fallback: load bundled JSON snapshot or cached data
  const freshSnapshot =
    (await fetchJsonSafe<TrackerApiResponse>(`./data/ura-summary.json?_t=${now}`)) ??
    (await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json')) ??
    readLocalStorageSnapshot() ??
    currentData;

  if (!freshSnapshot) {
    throw new Error('Could not load repository snapshot data');
  }

  lastSuccessfulFetchAtMs = Date.now();
  writeLocalStorageSnapshot(freshSnapshot);

  return {
    ...freshSnapshot,
    fromCache: backendResult.status !== 'no-backend',
    rateLimited: false,
    rateLimitInfo: API_FREE_INFO,
  };
}
