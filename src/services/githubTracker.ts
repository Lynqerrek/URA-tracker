import type {
  CommitItem,
  ModuleGroup,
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

function isSourceCodeFile(filePath: string): boolean {
  return /\.(ts|tsx|js|jsx|css|html|glsl|wgsl|cs|cpp|c|h|py|rs)$/i.test(filePath);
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

let backendConfirmed = false;
let lastGratestEtag: string | null = null;
let lastUraFetchedAtMs = 0;
const URA_BROWSER_REFRESH_MS = 10 * 60 * 1000;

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

interface GhRepo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  default_branch: string;
  created_at: string;
  pushed_at: string;
}

interface GhCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
}

interface GhTree {
  tree?: Array<{ path: string; type: string; size?: number }>;
}

async function fetchRepoCommitsBrowser(repo: string): Promise<GhCommit[]> {
  const all: GhCommit[] = [];
  for (let page = 1; page <= 15; page += 1) {
    const res = await fetch(
      `https://api.github.com/repos/${OWNER}/${repo}/commits?per_page=100&page=${page}`,
      { cache: 'no-store' },
    );
    if (!res.ok) throw new Error(`GitHub API returned ${res.status} for ${repo}`);
    const batch = (await res.json()) as GhCommit[];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

/**
 * Pure browser fallback for static hosting (e.g. GitHub Pages) when no Node server is present.
 * Uses conditional ETag requests on gratest so idle 15s polls cost 0 GitHub rate-limit quota,
 * and reuses archived URA data when already present in the snapshot.
 */
async function refreshDirectlyInBrowser(
  existingStatic: TrackerApiResponse | null,
): Promise<TrackerApiResponse> {
  // Conditional check on gratest page 1 first (304 Not Modified is free against GitHub rate limit)
  const checkHeaders: Record<string, string> = {};
  if (lastGratestEtag && existingStatic) {
    checkHeaders['If-None-Match'] = lastGratestEtag;
  }

  const headCheckRes = await fetch(
    `https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/commits?per_page=100&page=1`,
    { cache: 'no-store', headers: checkHeaders },
  );

  if (headCheckRes.status === 304 && existingStatic) {
    return { ...existingStatic, fetchedAt: new Date().toISOString() };
  }

  if (!headCheckRes.ok) {
    throw new Error(`GitHub API returned ${headCheckRes.status} for ${GRATEST_REPO}`);
  }

  const newEtag = headCheckRes.headers.get('etag');
  if (newEtag) {
    lastGratestEtag = newEtag;
  }

  const gratestPage1 = (await headCheckRes.json()) as GhCommit[];
  const latestGratestSha = gratestPage1[0]?.sha;
  const existingGratestSha = existingStatic?.commits.find((c) => c.repo === 'gratest')?.sha;

  if (
    existingStatic &&
    latestGratestSha &&
    existingGratestSha === latestGratestSha &&
    existingStatic.totals.totalLinesOfCode > 0
  ) {
    return { ...existingStatic, fetchedAt: new Date().toISOString() };
  }

  // Fetch remaining gratest commit pages if >= 100 commits
  const gratestCommits: GhCommit[] = [...gratestPage1];
  if (gratestPage1.length === 100) {
    for (let page = 2; page <= 15; page += 1) {
      const res = await fetch(
        `https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/commits?per_page=100&page=${page}`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new Error(`GitHub API returned ${res.status} for ${GRATEST_REPO}`);
      const batch = (await res.json()) as GhCommit[];
      gratestCommits.push(...batch);
      if (batch.length < 100) break;
    }
  }

  const now = Date.now();
  const hasCachedUra =
    Boolean(existingStatic?.repos.ura.commitCount) &&
    existingStatic!.commits.some((c) => c.repo === 'ura');
  const shouldFetchUra = !hasCachedUra || now - lastUraFetchedAtMs > URA_BROWSER_REFRESH_MS;

  const [gratestMeta, gratestLangs] = await Promise.all([
    fetch(`https://api.github.com/repos/${OWNER}/${GRATEST_REPO}`, { cache: 'no-store' }).then(
      (r) => {
        if (!r.ok) throw new Error(`GitHub API returned ${r.status} for ${GRATEST_REPO}`);
        return r.json() as Promise<GhRepo>;
      },
    ),
    fetch(`https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/languages`, {
      cache: 'no-store',
    }).then((r) => {
      if (!r.ok) throw new Error(`GitHub API returned ${r.status} for ${GRATEST_REPO}`);
      return r.json() as Promise<Record<string, number>>;
    }),
  ]);

  const gratestTreeRes = await fetch(
    `https://api.github.com/repos/${OWNER}/${GRATEST_REPO}/git/trees/${gratestMeta.default_branch}?recursive=1`,
    { cache: 'no-store' },
  );
  if (!gratestTreeRes.ok) {
    throw new Error(`GitHub API returned ${gratestTreeRes.status} for ${GRATEST_REPO}`);
  }
  const gratestTree = (await gratestTreeRes.json()) as GhTree;

  let uraMeta: GhRepo;
  let uraCommits: GhCommit[];
  let uraTree: GhTree | null = null;
  let uraLangs: Record<string, number>;

  if (shouldFetchUra) {
    const [uMeta, uCommits, uLangs] = await Promise.all([
      fetch(`https://api.github.com/repos/${OWNER}/${URA_REPO}`, { cache: 'no-store' }).then(
        (r) => {
          if (!r.ok) throw new Error(`GitHub API returned ${r.status} for ${URA_REPO}`);
          return r.json() as Promise<GhRepo>;
        },
      ),
      fetchRepoCommitsBrowser(URA_REPO),
      fetch(`https://api.github.com/repos/${OWNER}/${URA_REPO}/languages`, {
        cache: 'no-store',
      }).then((r) => {
        if (!r.ok) throw new Error(`GitHub API returned ${r.status} for ${URA_REPO}`);
        return r.json() as Promise<Record<string, number>>;
      }),
    ]);

    const uTreeRes = await fetch(
      `https://api.github.com/repos/${OWNER}/${URA_REPO}/git/trees/${uMeta.default_branch}?recursive=1`,
      { cache: 'no-store' },
    );
    if (!uTreeRes.ok) {
      throw new Error(`GitHub API returned ${uTreeRes.status} for ${URA_REPO}`);
    }

    uraMeta = uMeta;
    uraCommits = uCommits;
    uraTree = (await uTreeRes.json()) as GhTree;
    uraLangs = uLangs;
    lastUraFetchedAtMs = now;
  } else {
    const prevUra = existingStatic!.repos.ura;
    uraMeta = {
      name: prevUra.name,
      full_name: prevUra.fullName,
      html_url: prevUra.htmlUrl,
      description: prevUra.description,
      default_branch: prevUra.defaultBranch,
      created_at: prevUra.createdAt,
      pushed_at: prevUra.pushedAt,
    };
    uraCommits = existingStatic!.commits
      .filter((c) => c.repo === 'ura')
      .map((c) => ({
        sha: c.sha,
        html_url: c.htmlUrl,
        commit: {
          message: c.message,
          author: { name: c.authorName, date: c.dateIso },
        },
      }));
    uraLangs = { TypeScript: prevUra.typescriptBytes };
  }

  // Estimate bytes-per-line ratio from existing static snapshot if present (~37.1 bytes/line)
  const existingBytes = existingStatic?.totals.latestTypescriptBytes ?? 1295290;
  const existingLoc = existingStatic?.totals.totalLinesOfCode ?? 34971;
  const bytesPerLine = existingLoc > 0 ? existingBytes / existingLoc : 37.0;

  const uraSizeMap = new Map<string, number>();
  if (uraTree) {
    for (const item of uraTree.tree ?? []) {
      if (item.type === 'blob' && isSourceCodeFile(item.path)) {
        uraSizeMap.set(item.path, item.size ?? 0);
      }
    }
  } else if (existingStatic) {
    for (const f of existingStatic.files) {
      if (!f.addedInGratest) {
        uraSizeMap.set(f.path, f.modifiedSinceUra ? -1 : f.size);
      }
    }
  }

  const gratestBlobs = (gratestTree.tree ?? []).filter(
    (item) => item.type === 'blob' && isSourceCodeFile(item.path),
  );

  // Use exact static file LOC when byte size matches, otherwise derive via calibrated bytesPerLine
  const existingFileLoc = new Map<string, { size: number; loc: number }>();
  for (const f of existingStatic?.files ?? []) {
    existingFileLoc.set(f.path, { size: f.size, loc: f.linesOfCode });
  }

  const moduleStats = new Map<string, { loc: number; fileCount: number }>();
  const files: RepoFileEntry[] = gratestBlobs.map((b) => {
    const size = b.size ?? 0;
    const prev = existingFileLoc.get(b.path);
    const linesOfCode =
      prev && prev.size === size ? prev.loc : Math.max(1, Math.round(size / bytesPerLine));
    const moduleId = inferModuleIdFromPath(b.path);
    const stat = moduleStats.get(moduleId) ?? { loc: 0, fileCount: 0 };
    stat.loc += linesOfCode;
    stat.fileCount += 1;
    moduleStats.set(moduleId, stat);

    const uraSize = uraSizeMap.get(b.path);
    return {
      path: b.path,
      size,
      linesOfCode,
      repo: 'gratest',
      moduleId,
      addedInGratest: uraSize === undefined,
      modifiedSinceUra: uraSize !== undefined && uraSize !== size,
    };
  });

  const sortedModuleIds = Array.from(moduleStats.entries())
    .sort((a, b) => b[1].loc - a[1].loc)
    .map(([id]) => id);

  const combinedRaw = [
    ...gratestCommits.map((c) => ({ repo: 'gratest' as const, repoName: gratestMeta.name, c })),
    ...uraCommits.map((c) => ({ repo: 'ura' as const, repoName: uraMeta.name, c })),
  ];

  const commitCountsByModule = new Map<string, number>();
  const activeDaySet = new Set<string>();

  const existingCommitStats = new Map<string, { additions: number; deletions: number }>();
  for (const prev of existingStatic?.commits ?? []) {
    existingCommitStats.set(prev.sha, {
      additions: prev.additions ?? 0,
      deletions: prev.deletions ?? 0,
    });
  }

  const commits: CommitItem[] = combinedRaw
    .map(({ repo, repoName, c }) => {
      const headline = c.commit.message.split('\n')[0]?.trim() || 'Update';
      const dateIso = c.commit.author.date;
      const dateKey = dateIso.slice(0, 10);
      const moduleId = classifyCommitModule(c.commit.message, sortedModuleIds);
      const prevStat = existingCommitStats.get(c.sha);
      activeDaySet.add(dateKey);
      commitCountsByModule.set(moduleId, (commitCountsByModule.get(moduleId) ?? 0) + 1);
      return {
        sha: c.sha,
        shortSha: c.sha.slice(0, 7),
        repo,
        repoName,
        message: c.commit.message,
        headline,
        authorName: c.commit.author.name,
        dateIso,
        dateKey,
        htmlUrl: c.html_url,
        moduleId,
        additions: prevStat?.additions ?? 0,
        deletions: prevStat?.deletions ?? 0,
      };
    })
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  const totalLinesOfCode = files.reduce((s, f) => s + f.linesOfCode, 0);
  const modules: ModuleGroup[] = sortedModuleIds.map((id, idx) => {
    const st = moduleStats.get(id)!;
    return {
      id,
      label: formatModuleLabel(id),
      colorHex: COLOR_PALETTE[idx % COLOR_PALETTE.length],
      linesOfCode: st.loc,
      fileCount: st.fileCount,
      commitCount: commitCountsByModule.get(id) ?? 0,
      sharePercent: totalLinesOfCode > 0 ? (st.loc / totalLinesOfCode) * 100 : 0,
    };
  });

  const uraLoc = existingStatic?.repos.ura.linesOfCode ?? 27694;
  const uraAdded =
    existingStatic?.repos.ura.linesAdded ??
    commits.filter((c) => c.repo === 'ura').reduce((s, c) => s + c.additions, 0);
  const uraDeleted =
    existingStatic?.repos.ura.linesDeleted ??
    commits.filter((c) => c.repo === 'ura').reduce((s, c) => s + c.deletions, 0);
  const gratestAdded =
    existingStatic?.repos.gratest.linesAdded ??
    commits.filter((c) => c.repo === 'gratest').reduce((s, c) => s + c.additions, 0);
  const gratestDeleted =
    existingStatic?.repos.gratest.linesDeleted ??
    commits.filter((c) => c.repo === 'gratest').reduce((s, c) => s + c.deletions, 0);

  const totalLinesAdded = uraAdded + gratestAdded;
  const totalLinesDeleted = uraDeleted + gratestDeleted;

  const dailySnapshots = { ...(existingStatic?.dailySnapshots ?? {}) };
  const latestKey = commits[0]?.dateKey;
  if (latestKey) {
    dailySnapshots[latestKey] = {
      dateKey: latestKey,
      cumulativeCommits: commits.length,
      linesOfCode: totalLinesOfCode,
      linesAdded: totalLinesAdded,
      linesDeleted: totalLinesDeleted,
      codeFileCount: files.length,
      repoUsed: 'gratest',
      modules,
    };
  }

  const uraLangTotal = existingStatic?.repos.ura.totalCodeBytes ??
    Object.values(uraLangs).reduce((s, n) => s + n, 0);
  const gratestLangTotal = Object.values(gratestLangs).reduce((s, n) => s + n, 0);

  return {
    gameName: 'URA: Unauthorized Rooftop Access',
    liveDemoUrl: existingStatic?.liveDemoUrl ?? 'https://lynqerrek.github.io/gratest/',
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    rateLimited: false,
    targets: {
      targetCommits: TARGET_COMMITS,
      targetLoc: TARGET_LOC,
      locPerCommitRatio: LOC_PER_COMMIT_RATIO,
    },
    repos: {
      ura: {
        key: 'ura',
        owner: OWNER,
        name: uraMeta.name,
        fullName: uraMeta.full_name,
        htmlUrl: uraMeta.html_url,
        description: uraMeta.description,
        defaultBranch: uraMeta.default_branch,
        createdAt: uraMeta.created_at,
        pushedAt: uraMeta.pushed_at,
        commitCount: uraCommits.length,
        fileCount: existingStatic?.repos.ura.fileCount ?? uraSizeMap.size,
        linesOfCode: uraLoc,
        linesAdded: uraAdded,
        linesDeleted: uraDeleted,
        typescriptBytes: uraLangs.TypeScript ?? 0,
        totalCodeBytes: uraLangTotal,
      },
      gratest: {
        key: 'gratest',
        owner: OWNER,
        name: gratestMeta.name,
        fullName: gratestMeta.full_name,
        htmlUrl: gratestMeta.html_url,
        description: gratestMeta.description,
        defaultBranch: gratestMeta.default_branch,
        createdAt: gratestMeta.created_at,
        pushedAt: gratestMeta.pushed_at,
        commitCount: gratestCommits.length,
        fileCount: files.length,
        linesOfCode: totalLinesOfCode,
        linesAdded: gratestAdded,
        linesDeleted: gratestDeleted,
        typescriptBytes: gratestLangs.TypeScript ?? 0,
        totalCodeBytes: gratestLangTotal,
      },
    },
    totals: {
      combinedCommits: commits.length,
      activeDays: activeDaySet.size,
      latestCodeFiles: files.length,
      totalLinesOfCode,
      totalLinesAdded,
      totalLinesDeleted,
      uraLinesOfCode: uraLoc,
      locGrowth: totalLinesOfCode - uraLoc,
      newFilesInGratest: files.filter((f) => f.addedInGratest).length,
      latestTypescriptBytes: gratestLangs.TypeScript ?? 0,
      firstCommitDate: commits[commits.length - 1]?.dateIso ?? uraMeta.created_at,
      latestCommitDate: commits[0]?.dateIso ?? gratestMeta.pushed_at,
    },
    modules,
    dailySnapshots,
    commits,
    files,
  };
}

export async function loadTrackerData(
  forceRefresh: boolean,
  currentData: TrackerApiResponse | null,
): Promise<TrackerApiResponse> {
  // 1. Try local Express backend when running in dev / Node server environment
  const apiUrl = forceRefresh
    ? './api/github/ura-summary?refresh=1'
    : './api/github/ura-summary';

  let backendResult = await fetchBackendSummary(apiUrl);
  if (backendResult.status === 'ok') {
    return backendResult.data;
  }

  // Retry once briefly if the backend was previously confirmed (e.g. during a dev server restart)
  if (backendResult.status === 'error') {
    await new Promise((r) => setTimeout(r, 600));
    backendResult = await fetchBackendSummary(apiUrl);
    if (backendResult.status === 'ok') {
      return backendResult.data;
    }
    if (backendResult.status === 'error') {
      throw new Error(backendResult.message);
    }
  }

  // 2. Static GitHub Pages environment:
  if (!forceRefresh) {
    const staticSnapshot = await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json');
    if (staticSnapshot && staticSnapshot.totals) {
      return staticSnapshot;
    }
  }

  // 3. Direct browser-side GitHub API refresh (for static hosting without Express)
  const fallbackStatic =
    currentData ?? (await fetchJsonSafe<TrackerApiResponse>('./data/ura-summary.json'));
  return refreshDirectlyInBrowser(fallbackStatic);
}
