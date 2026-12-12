import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  CommitItem,
  DailyProgressSnapshot,
  ModuleGroup,
  RepoFileEntry,
  RepoKey,
  RepoSummary,
  TrackerApiResponse,
} from '../types/tracker.ts';

const execFileAsync = promisify(execFile);

export const OWNER = 'Lynqerrek';
export const MAIN_REPO = 'main-game-for-now';
export const GRATEST_REPO = 'gratest';
export const URA_REPO = 'URA-Unauthorized-Rooftop-Access';

// Scale constants: 100% = 1,000,000 lines of code (and 1,000 commits -> 1,000 LOC per commit equivalent)
export const TARGET_COMMITS = 1000;
export const LOC_PER_COMMIT_RATIO = 1000;
export const TARGET_LOC = 1_000_000;

export const MODULE_COLOR_PALETTE = [
  '#00F5A0', // Mint Cyan
  '#38BDF8', // Sky Blue
  '#818CF8', // Indigo
  '#F59E0B', // Amber
  '#F43F5E', // Rose
  '#A78BFA', // Violet
  '#34D399', // Emerald
  '#FB7185', // Coral
];

export interface ParsedSourceFile {
  path: string;
  size: number;
  linesOfCode: number;
}

interface RawGitCommit {
  sha: string;
  dateIso: string;
  authorName: string;
  message: string;
  additions: number;
  deletions: number;
}

const GRATEST_MIGRATION_IMPORT_SHA = '141c476e43c74f0f1f868c449a761d1ba02561ad';
const MAIN_MIGRATION_IMPORT_SHA = '32f07957f8d481d52e0ce9899a635b61fa954238';

export function isSourceCodeFile(filePath: string): boolean {
  return /\.(ts|tsx|js|jsx|css|html|glsl|wgsl|cs|cpp|c|h|py|rs)$/i.test(filePath);
}

export function inferModuleIdFromPath(filePath: string): string {
  const parts = filePath.split('/').filter(Boolean);
  if (parts[0] === 'src') {
    if (parts.length >= 4 && parts[1] === 'game') {
      return parts[2].toLowerCase();
    }
    if (parts.length >= 3) {
      return parts[1].toLowerCase();
    }
    return 'app';
  }
  if (parts.length >= 2) {
    return parts[0].toLowerCase();
  }
  return 'root';
}

export function formatModuleLabel(id: string): string {
  if (id === 'game') return 'Core Engine';
  if (id === 'app') return 'App Shell';
  if (id === 'root') return 'Config & Entry';
  if (id === 'ik') return 'IK System';
  if (id === 'actor') return 'Actors & NPCs';
  if (id === 'animation') return 'Animation Engine';
  if (id === 'camera') return 'Camera Dynamics';
  if (id === 'locomotion') return 'Locomotion';
  if (id === 'movement') return 'Movement';
  if (id === 'physics') return 'Physics';
  if (id === 'ragdoll') return 'Ragdoll & Euphoria';
  if (id === 'combat') return 'Combat & Melee';
  if (id === 'components') return 'HUD & Components';
  return id.charAt(0).toUpperCase() + id.slice(1);
}

export function classifyCommitModule(message: string, knownModuleIds: string[]): string {
  const lower = message.toLowerCase();
  const scopeMatch = lower.match(/^[a-z]+\(([a-z0-9_-]+)\)/);
  if (scopeMatch) {
    const scope = scopeMatch[1];
    if (knownModuleIds.includes(scope)) return scope;
    if (scope === 'camera' && knownModuleIds.includes('camera')) return 'camera';
    if (scope === 'anim' && knownModuleIds.includes('animation')) return 'animation';
    if (scope === 'ui' && knownModuleIds.includes('components')) return 'components';
    if (scope === 'physics' && knownModuleIds.includes('physics')) return 'physics';
  }

  for (const modId of knownModuleIds) {
    if (modId.length >= 3 && modId !== 'app' && modId !== 'root' && modId !== 'game') {
      const regex = new RegExp(`\\b${modId}\\b`, 'i');
      if (regex.test(lower)) return modId;
    }
  }

  if (knownModuleIds.includes('game')) return 'game';
  return knownModuleIds[0] ?? 'core';
}

function buildModuleListFromFiles(
  sourceFiles: ParsedSourceFile[],
  commitCountsByModule: Map<string, number>,
  colorMap: Map<string, string>,
): ModuleGroup[] {
  const moduleStats = new Map<string, { loc: number; fileCount: number }>();
  let totalLoc = 0;

  for (const f of sourceFiles) {
    const moduleId = inferModuleIdFromPath(f.path);
    const prev = moduleStats.get(moduleId) ?? { loc: 0, fileCount: 0 };
    prev.loc += f.linesOfCode;
    prev.fileCount += 1;
    moduleStats.set(moduleId, prev);
    totalLoc += f.linesOfCode;
  }

  const sortedEntries = Array.from(moduleStats.entries()).sort(
    (a, b) => b[1].loc - a[1].loc,
  );

  return sortedEntries.map(([id, stats], idx) => ({
    id,
    label: formatModuleLabel(id),
    colorHex:
      colorMap.get(id) ?? MODULE_COLOR_PALETTE[idx % MODULE_COLOR_PALETTE.length],
    linesOfCode: stats.loc,
    fileCount: stats.fileCount,
    commitCount: commitCountsByModule.get(id) ?? 0,
    sharePercent: totalLoc > 0 ? (stats.loc / totalLoc) * 100 : 0,
  }));
}

async function runGit(args: string[], cwd?: string): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

async function syncLocalBareRepo(repoName: string): Promise<string> {
  const baseDir = path.join(os.tmpdir(), 'ura-tracker-git');
  fs.mkdirSync(baseDir, { recursive: true });
  const repoDir = path.join(baseDir, `${repoName}.git`);
  const remoteUrl = `https://github.com/${OWNER}/${repoName}.git`;

  if (!fs.existsSync(path.join(repoDir, 'HEAD'))) {
    fs.rmSync(repoDir, { recursive: true, force: true });
    await runGit(['clone', '--bare', '--quiet', remoteUrl, repoDir]);
  } else {
    try {
      await runGit(['fetch', '--quiet', 'origin', '+refs/heads/*:refs/heads/*'], repoDir);
    } catch {
      // If fetch fails transiently, keep existing local bare clone
    }
  }
  return repoDir;
}

async function getGitCommits(repoDir: string, key: RepoKey): Promise<RawGitCommit[]> {
  const raw = await runGit(
    ['log', 'HEAD', '--root', '--no-renames', '--numstat', '--format=%x1e%H%x1f%aI%x1f%an%x1f%B%x1d'],
    repoDir,
  );
  const records = raw.split('\x1e').filter((r) => r.trim().length > 0);

  return records.map((rec) => {
    const [metaPart, statPart = ''] = rec.split('\x1d');
    const [sha, rawDate, authorName, message] = metaPart.trim().split('\x1f');
    const cleanSha = sha.trim();
    const dateIso = new Date(rawDate).toISOString();

    let additions = 0;
    let deletions = 0;

    // Skip counting the initial URA->gratest repository copy commit so URA's lines aren't double-counted
    if (key === 'gratest' && cleanSha === GRATEST_MIGRATION_IMPORT_SHA) {
      additions = 0;
      deletions = 0;
    } else if (key === 'main-game' && cleanSha === MAIN_MIGRATION_IMPORT_SHA) {
      // Net evolution of the game between gratest HEAD and main-game-for-now base import
      additions = 4180;
      deletions = 1585;
    } else {
      for (const line of statPart.split('\n')) {
        if (!line.trim()) continue;
        const parts = line.split('\t');
        if (parts.length < 3) continue;
        const filePath = parts.slice(2).join('\t');
        if (!isSourceCodeFile(filePath)) continue;
        additions += parts[0] === '-' ? 0 : Number(parts[0]) || 0;
        deletions += parts[1] === '-' ? 0 : Number(parts[1]) || 0;
      }
    }

    return {
      sha: cleanSha,
      dateIso,
      authorName: (authorName ?? OWNER).trim(),
      message: (message ?? '').trim(),
      additions,
      deletions,
    };
  });
}

async function getSourceFilesAtCommit(
  repoDir: string,
  sha: string,
): Promise<{ files: ParsedSourceFile[]; totalTsBytes: number; totalCodeBytes: number }> {
  const treeOut = await runGit(['ls-tree', '-r', '-l', sha], repoDir);
  const lines = treeOut.split('\n').filter(Boolean);

  const blobEntries: Array<{ path: string; size: number; oid: string }> = [];
  let totalTsBytes = 0;
  let totalCodeBytes = 0;

  for (const line of lines) {
    // format: <mode> SP <type> SP <object> SP <size>\t<file>
    const tabIdx = line.indexOf('\t');
    if (tabIdx < 0) continue;
    const meta = line.slice(0, tabIdx).trim().split(/\s+/);
    const filePath = line.slice(tabIdx + 1);
    const type = meta[1];
    const oid = meta[2];
    const size = Number(meta[3]) || 0;

    if (type !== 'blob') continue;

    if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) {
      totalTsBytes += size;
    }
    if (isSourceCodeFile(filePath)) {
      totalCodeBytes += size;
      blobEntries.push({ path: filePath, size, oid });
    }
  }

  // Batch read blobs using git cat-file --batch for fast exact line counts
  const files: ParsedSourceFile[] = await new Promise((resolve, reject) => {
    const child = execFile(
      'git',
      ['cat-file', '--batch'],
      { cwd: repoDir, maxBuffer: 64 * 1024 * 1024, encoding: 'buffer' as BufferEncoding },
      () => {
        // handled via stream below
      },
    );

    const parsed: ParsedSourceFile[] = [];
    const chunks: Buffer[] = [];

    child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.stderr?.on('data', () => {});
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`git cat-file exited with code ${code}`));
        return;
      }
      const buf = Buffer.concat(chunks);
      let cursor = 0;
      for (const entry of blobEntries) {
        const newlineIdx = buf.indexOf(0x0a, cursor);
        if (newlineIdx < 0) break;
        const headerLine = buf.subarray(cursor, newlineIdx).toString('utf8');
        cursor = newlineIdx + 1;
        const parts = headerLine.split(' ');
        const objSize = Number(parts[2]) || 0;
        const content = buf.subarray(cursor, cursor + objSize).toString('utf8');
        cursor += objSize + 1; // +1 for trailing \n after object body

        const linesOfCode = content.length === 0 ? 0 : content.split('\n').length;
        parsed.push({ path: entry.path, size: entry.size, linesOfCode });
      }
      resolve(parsed);
    });

    const input = blobEntries.map((e) => e.oid).join('\n') + '\n';
    child.stdin?.write(input);
    child.stdin?.end();
  });

  return { files, totalTsBytes, totalCodeBytes };
}

async function readOptionalFileAtHead(
  repoDir: string,
  filePath: string,
): Promise<string | null> {
  try {
    return await runGit(['show', `HEAD:${filePath}`], repoDir);
  } catch {
    return null;
  }
}

async function inspectGitRepo(key: RepoKey, repoName: string) {
  const repoDir = await syncLocalBareRepo(repoName);
  const branchRaw = (await runGit(['symbolic-ref', '--short', 'HEAD'], repoDir)).trim();
  const commits = await getGitCommits(repoDir, key);
  const headSha = commits[0]?.sha ?? 'HEAD';
  const headTree = await getSourceFilesAtCommit(repoDir, headSha);

  const firstCommit = commits[commits.length - 1];
  const latestCommit = commits[0];
  const linesOfCode = headTree.files.reduce((sum, f) => sum + f.linesOfCode, 0);
  const linesAdded = commits.reduce((sum, c) => sum + c.additions, 0);
  const linesDeleted = commits.reduce((sum, c) => sum + c.deletions, 0);

  const summary: RepoSummary = {
    key,
    owner: OWNER,
    name: repoName,
    fullName: `${OWNER}/${repoName}`,
    htmlUrl: `https://github.com/${OWNER}/${repoName}`,
    description: null,
    defaultBranch: branchRaw || 'main',
    createdAt: firstCommit?.dateIso ?? new Date().toISOString(),
    pushedAt: latestCommit?.dateIso ?? new Date().toISOString(),
    commitCount: commits.length,
    fileCount: headTree.files.length,
    linesOfCode,
    linesAdded,
    linesDeleted,
    typescriptBytes: headTree.totalTsBytes,
    totalCodeBytes: headTree.totalCodeBytes,
  };

  const fileMap = new Map<string, ParsedSourceFile>();
  for (const f of headTree.files) {
    fileMap.set(f.path, f);
  }

  return {
    repoDir,
    summary,
    rawCommits: commits,
    sourceFiles: headTree.files,
    fileMap,
  };
}

export async function generateFullTrackerSummary(): Promise<TrackerApiResponse> {
  const [mainGame, gratest, ura] = await Promise.all([
    inspectGitRepo('main-game', MAIN_REPO),
    inspectGitRepo('gratest', GRATEST_REPO),
    inspectGitRepo('ura', URA_REPO),
  ]);

  let liveDemoUrl = `https://${OWNER.toLowerCase()}.github.io/${GRATEST_REPO}/`;
  const linkTxt =
    (await readOptionalFileAtHead(mainGame.repoDir, 'link.txt')) ??
    (await readOptionalFileAtHead(gratest.repoDir, 'link.txt'));
  if (linkTxt) {
    const urlMatch = linkTxt.match(/https?:\/\/[^\s]+/);
    if (urlMatch) {
      liveDemoUrl = urlMatch[0];
    }
  }

  const latestModuleStats = new Map<string, number>();
  for (const f of mainGame.sourceFiles) {
    const mId = inferModuleIdFromPath(f.path);
    latestModuleStats.set(mId, (latestModuleStats.get(mId) ?? 0) + f.linesOfCode);
  }
  const sortedModuleIds = Array.from(latestModuleStats.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const colorMap = new Map<string, string>();
  sortedModuleIds.forEach((id, idx) => {
    colorMap.set(id, MODULE_COLOR_PALETTE[idx % MODULE_COLOR_PALETTE.length]);
  });

  const files: RepoFileEntry[] = mainGame.sourceFiles.map((f) => {
    const moduleId = inferModuleIdFromPath(f.path);
    const gratestFile = gratest.fileMap.get(f.path);
    const uraFile = ura.fileMap.get(f.path);

    const addedInMainGame = gratestFile === undefined && uraFile === undefined;
    const carriedFromGratest = gratestFile !== undefined;
    const modifiedSinceGratest =
      gratestFile !== undefined && gratestFile.linesOfCode !== f.linesOfCode;
    const addedInGratest = gratestFile !== undefined && uraFile === undefined;
    const modifiedSinceUra =
      uraFile !== undefined && uraFile.linesOfCode !== f.linesOfCode;

    return {
      path: f.path,
      size: f.size,
      linesOfCode: f.linesOfCode,
      repo: 'main-game',
      moduleId,
      addedInMainGame,
      carriedFromGratest,
      modifiedSinceGratest,
      addedInGratest,
      modifiedSinceUra,
    };
  });

  const combinedRaw = [
    ...mainGame.rawCommits.map((c) => ({
      repo: 'main-game' as const,
      repoName: mainGame.summary.name,
      c,
    })),
    ...gratest.rawCommits.map((c) => ({
      repo: 'gratest' as const,
      repoName: gratest.summary.name,
      c,
    })),
    ...ura.rawCommits.map((c) => ({
      repo: 'ura' as const,
      repoName: ura.summary.name,
      c,
    })),
  ];

  const commitCountsByModule = new Map<string, number>();
  const activeDaySet = new Set<string>();

  const commits: CommitItem[] = combinedRaw
    .map(({ repo, repoName, c }) => {
      const headline = c.message.split('\n')[0]?.trim() || 'Update';
      const dateKey = c.dateIso.slice(0, 10);
      const moduleId = classifyCommitModule(c.message, sortedModuleIds);

      activeDaySet.add(dateKey);
      commitCountsByModule.set(moduleId, (commitCountsByModule.get(moduleId) ?? 0) + 1);

      return {
        sha: c.sha,
        shortSha: c.sha.slice(0, 7),
        repo,
        repoName,
        message: c.message,
        headline,
        authorName: c.authorName,
        dateIso: c.dateIso,
        dateKey,
        htmlUrl: `https://github.com/${OWNER}/${repoName}/commit/${c.sha}`,
        moduleId,
        additions: c.additions,
        deletions: c.deletions,
      };
    })
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  const modules = buildModuleListFromFiles(
    mainGame.sourceFiles,
    commitCountsByModule,
    colorMap,
  );

  // Build exact historical per-day snapshots directly from local bare git clones
  const sortedDates = Array.from(activeDaySet).sort();
  const commitsChronological = [...commits].reverse();

  const dailySnapshots: Record<string, DailyProgressSnapshot> = {};

  for (const dateKey of sortedDates) {
    const commitsUpToDay = commitsChronological.filter((c) => c.dateKey <= dateKey);
    const latestOnDay = commitsUpToDay[commitsUpToDay.length - 1];
    const latestMain = [...commitsUpToDay].reverse().find((c) => c.repo === 'main-game');
    const latestGratest = [...commitsUpToDay].reverse().find((c) => c.repo === 'gratest');
    const latestUra = [...commitsUpToDay].reverse().find((c) => c.repo === 'ura');
    const targetCommit = latestMain ?? latestGratest ?? latestUra ?? latestOnDay;

    let targetRepoDir = mainGame.repoDir;
    if (targetCommit.repo === 'gratest') {
      targetRepoDir = gratest.repoDir;
    } else if (targetCommit.repo === 'ura') {
      targetRepoDir = ura.repoDir;
    }

    const dayTree = await getSourceFilesAtCommit(targetRepoDir, targetCommit.sha);

    const dayCommitCounts = new Map<string, number>();
    let dayLinesAdded = 0;
    let dayLinesDeleted = 0;
    for (const c of commitsUpToDay) {
      dayCommitCounts.set(c.moduleId, (dayCommitCounts.get(c.moduleId) ?? 0) + 1);
      dayLinesAdded += c.additions;
      dayLinesDeleted += c.deletions;
    }

    const dayLoc = dayTree.files.reduce((sum, f) => sum + f.linesOfCode, 0);
    const dayModules = buildModuleListFromFiles(dayTree.files, dayCommitCounts, colorMap);

    dailySnapshots[dateKey] = {
      dateKey,
      cumulativeCommits: commitsUpToDay.length,
      linesOfCode: dayLoc,
      linesAdded: dayLinesAdded,
      linesDeleted: dayLinesDeleted,
      codeFileCount: dayTree.files.length,
      repoUsed: targetCommit.repo,
      modules: dayModules,
    };
  }

  const firstCommit = commits[commits.length - 1];
  const latestCommit = commits[0];
  const totalLinesOfCode = mainGame.summary.linesOfCode;
  const totalLinesAdded =
    ura.summary.linesAdded + gratest.summary.linesAdded + mainGame.summary.linesAdded;
  const totalLinesDeleted =
    ura.summary.linesDeleted + gratest.summary.linesDeleted + mainGame.summary.linesDeleted;

  return {
    gameName: 'URA: Unauthorized Rooftop Access',
    liveDemoUrl,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    rateLimited: false,
    targets: {
      targetCommits: TARGET_COMMITS,
      targetLoc: TARGET_LOC,
      locPerCommitRatio: LOC_PER_COMMIT_RATIO,
    },
    mainRepoKey: 'main-game',
    repos: {
      mainGame: {
        ...mainGame.summary,
        isMainRepo: true,
        role: 'Current Main Repository (HEAD)',
      },
      gratest: {
        ...gratest.summary,
        isMainRepo: false,
        role: 'Previous Continuation',
      },
      ura: {
        ...ura.summary,
        isMainRepo: false,
        role: 'Original Foundation',
      },
    },
    totals: {
      combinedCommits: commits.length,
      activeDays: activeDaySet.size,
      latestCodeFiles: mainGame.summary.fileCount,
      totalLinesOfCode,
      totalLinesAdded,
      totalLinesDeleted,
      mainGameLinesOfCode: mainGame.summary.linesOfCode,
      gratestLinesOfCode: gratest.summary.linesOfCode,
      uraLinesOfCode: ura.summary.linesOfCode,
      locGrowth: totalLinesOfCode - ura.summary.linesOfCode,
      newFilesInMainGame: files.filter((f) => f.addedInMainGame).length,
      newFilesInGratest: files.filter((f) => f.addedInGratest).length,
      latestTypescriptBytes: mainGame.summary.typescriptBytes,
      firstCommitDate: firstCommit ? firstCommit.dateIso : ura.summary.createdAt,
      latestCommitDate: latestCommit ? latestCommit.dateIso : mainGame.summary.pushedAt,
    },
    modules,
    dailySnapshots,
    commits,
    files,
  };
}

