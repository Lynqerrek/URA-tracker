export type RepoKey = 'main-game' | 'gratest' | 'ura';

export interface RepoSummary {
  key: RepoKey;
  owner: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  defaultBranch: string;
  createdAt: string;
  pushedAt: string;
  commitCount: number;
  fileCount: number;
  linesOfCode: number;
  linesAdded: number;
  linesDeleted: number;
  typescriptBytes: number;
  totalCodeBytes: number;
  isMainRepo?: boolean;
  role?: string;
}

export interface ModuleGroup {
  id: string;
  label: string;
  colorHex: string;
  linesOfCode: number;
  fileCount: number;
  commitCount: number;
  sharePercent: number;
}

export interface DailyProgressSnapshot {
  dateKey: string;
  cumulativeCommits: number;
  linesOfCode: number;
  linesAdded: number;
  linesDeleted: number;
  codeFileCount: number;
  repoUsed: RepoKey;
  modules: ModuleGroup[];
}

export interface CommitItem {
  sha: string;
  shortSha: string;
  repo: RepoKey;
  repoName: string;
  message: string;
  headline: string;
  authorName: string;
  dateIso: string;
  dateKey: string; // YYYY-MM-DD
  htmlUrl: string;
  moduleId: string;
  additions: number;
  deletions: number;
}

export interface RepoFileEntry {
  path: string;
  size: number;
  linesOfCode: number;
  repo: RepoKey;
  moduleId: string;
  addedInMainGame: boolean;
  carriedFromGratest: boolean;
  modifiedSinceGratest: boolean;
  addedInGratest?: boolean;
  modifiedSinceUra?: boolean;
}

export interface RateLimitInfo {
  remaining: number;
  limit: number;
  resetTime?: string;
  isTokenConfigured?: boolean;
  statusText?: string;
}

export interface TrackerApiResponse {
  gameName: string;
  liveDemoUrl: string;
  fetchedAt: string;
  fromCache: boolean;
  rateLimited: boolean;
  errorMessage?: string;
  rateLimitInfo?: RateLimitInfo;
  targets: {
    targetCommits: number; // 1000 commits = 100%
    targetLoc: number; // 1000000 LOC = 100% (same ratio as 1000 commits)
    locPerCommitRatio: number; // 1000 LOC per commit equivalent
  };
  mainRepoKey: RepoKey;
  repos: {
    mainGame: RepoSummary;
    gratest: RepoSummary;
    ura: RepoSummary;
  };
  totals: {
    combinedCommits: number;
    activeDays: number;
    latestCodeFiles: number;
    totalLinesOfCode: number;
    totalLinesAdded: number;
    totalLinesDeleted: number;
    mainGameLinesOfCode: number;
    gratestLinesOfCode: number;
    uraLinesOfCode: number;
    locGrowth: number;
    newFilesInMainGame: number;
    newFilesInGratest?: number;
    latestTypescriptBytes: number;
    firstCommitDate: string;
    latestCommitDate: string;
  };
  modules: ModuleGroup[];
  dailySnapshots: Record<string, DailyProgressSnapshot>;
  commits: CommitItem[];
  files: RepoFileEntry[];
}
