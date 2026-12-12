import { useMemo, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import type { CommitItem, ModuleGroup, RepoFileEntry, RepoKey } from '../types/tracker';

interface CommitLedgerProps {
  commits: CommitItem[];
  files: RepoFileEntry[];
  modules: ModuleGroup[];
  selectedModule: string | null;
  onSelectModule: (id: string | null) => void;
  mainGameCommitCount: number;
  gratestCommitCount: number;
  uraCommitCount: number;
}

type ViewTab = 'commits' | 'files';

export function CommitLedger({
  commits,
  files,
  modules,
  selectedModule,
  onSelectModule,
  mainGameCommitCount,
  gratestCommitCount,
  uraCommitCount,
}: CommitLedgerProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('files');
  const [searchQuery, setSearchQuery] = useState('');
  const [repoFilter, setRepoFilter] = useState<'all' | RepoKey>('all');
  const [showAllRows, setShowAllRows] = useState(false);

  const moduleMap = useMemo(() => {
    const map = new Map<string, ModuleGroup>();
    for (const m of modules) {
      map.set(m.id, m);
    }
    return map;
  }, [modules]);

  const filteredCommits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return commits.filter((c) => {
      if (repoFilter !== 'all' && c.repo !== repoFilter) return false;
      if (selectedModule && c.moduleId !== selectedModule) return false;
      if (
        q &&
        !c.headline.toLowerCase().includes(q) &&
        !c.shortSha.toLowerCase().includes(q) &&
        !c.repoName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [commits, repoFilter, selectedModule, searchQuery]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files
      .filter((f) => {
        if (selectedModule && f.moduleId !== selectedModule) return false;
        if (q && !f.path.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.linesOfCode - a.linesOfCode);
  }, [files, selectedModule, searchQuery]);

  const displayedCommits = showAllRows
    ? filteredCommits
    : filteredCommits.slice(0, 20);
  const displayedFiles = showAllRows ? filteredFiles : filteredFiles.slice(0, 20);

  return (
    <section id="commits" className="scroll-mt-20">
      <div className="minimal-panel rounded-[14px] p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              Explorer
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              <span className="font-mono text-slate-200 tabular-nums">
                {files.length}
              </span>{' '}
              source files ·{' '}
              <span className="font-mono font-medium text-[#00F5A0] tabular-nums">
                {mainGameCommitCount}
              </span>{' '}
              main-game +{' '}
              <span className="font-mono font-medium text-[#38BDF8] tabular-nums">
                {gratestCommitCount}
              </span>{' '}
              gratest +{' '}
              <span className="font-mono font-medium text-[#818CF8] tabular-nums">
                {uraCommitCount}
              </span>{' '}
              URA commits
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Explorer view"
            className="flex items-center gap-1 self-start rounded-[8px] border border-white/[0.08] bg-white/[0.03] p-0.5 sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'files'}
              onClick={() => {
                setActiveTab('files');
                setShowAllRows(false);
              }}
              className={`min-h-[34px] rounded-[6px] px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'files'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Files ({files.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'commits'}
              onClick={() => {
                setActiveTab('commits');
                setShowAllRows(false);
              }}
              className={`min-h-[34px] rounded-[6px] px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'commits'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Commits ({commits.length})
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'commits'
                  ? 'Search commits or SHA…'
                  : 'Search file paths…'
              }
              aria-label={
                activeTab === 'commits' ? 'Search commits' : 'Search file paths'
              }
              className="min-h-[40px] w-full rounded-[8px] border border-white/[0.08] bg-white/[0.03] pr-10 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-white/25 focus:outline-none"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[5px] bg-white/10 text-slate-300 transition-colors hover:bg-white/20"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'commits' && (
              <div className="flex items-center gap-1 rounded-[8px] border border-white/[0.08] bg-white/[0.03] p-0.5">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'main-game', label: 'Main Game' },
                    { key: 'gratest', label: 'gratest' },
                    { key: 'ura', label: 'URA' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRepoFilter(item.key)}
                    className={`min-h-[32px] rounded-[6px] px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      repoFilter === item.key
                        ? 'bg-white/[0.12] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <select
              aria-label="Filter by folder"
              value={selectedModule ?? 'all'}
              onChange={(e) =>
                onSelectModule(e.target.value === 'all' ? null : e.target.value)
              }
              className="min-h-[40px] rounded-[8px] border border-white/[0.08] bg-[#121620] px-3.5 py-1.5 text-xs font-medium text-slate-200 focus:border-white/25 focus:outline-none"
            >
              <option value="all">All Folders</option>
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.label} ({mod.linesOfCode.toLocaleString('en-US')})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Minimal Hairline Table */}
        <div className="mt-5 border-t border-white/[0.08]">
          {activeTab === 'files' ? (
            filteredFiles.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                No source files match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] font-mono text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                      <th className="py-3 pr-3">Folder</th>
                      <th className="px-3 py-3">File Path</th>
                      <th className="px-3 py-3">Provenance / Status</th>
                      <th className="py-3 pl-3 text-right">LOC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {displayedFiles.map((file) => {
                      const mod = moduleMap.get(file.moduleId);
                      const statusLabel = file.addedInMainGame
                        ? 'New in Main Game'
                        : file.modifiedSinceGratest
                          ? 'Updated in Main'
                          : file.addedInGratest
                            ? 'From gratest'
                            : 'URA Base';
                      const statusColor = file.addedInMainGame
                        ? 'text-[#00F5A0] font-semibold'
                        : file.modifiedSinceGratest
                          ? 'text-[#38BDF8]'
                          : file.addedInGratest
                            ? 'text-indigo-300'
                            : 'text-slate-500';

                      return (
                        <tr
                          key={file.path}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                              <span
                                className="h-2 w-2 shrink-0 rounded-[2px]"
                                style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                              />
                              <span>{mod?.label ?? file.moduleId}</span>
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[13px] text-slate-200">
                            {file.path}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap ${statusColor}`}
                          >
                            {statusLabel}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-sm font-medium text-white whitespace-nowrap tabular-nums">
                            {file.linesOfCode.toLocaleString('en-US')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredCommits.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No commits match your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] font-mono text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                    <th className="py-3 pr-3">Folder</th>
                    <th className="px-3 py-3">Commit</th>
                    <th className="px-3 py-3">Repo</th>
                    <th className="px-3 py-3 text-right">Changes</th>
                    <th className="px-3 py-3 text-right">SHA</th>
                    <th className="py-3 pl-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {displayedCommits.map((commit) => {
                    const mod = moduleMap.get(commit.moduleId);
                    const formattedDate = new Date(commit.dateIso).toLocaleString(
                      'en-US',
                      {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                        timeZone: 'UTC',
                      },
                    );

                    return (
                      <tr
                        key={commit.sha}
                        className="transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="py-2.5 pr-3 whitespace-nowrap align-top">
                          <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                            <span
                              className="h-2 w-2 shrink-0 rounded-[2px]"
                              style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                            />
                            <span>{mod?.label ?? commit.moduleId}</span>
                          </span>
                        </td>
                        <td className="max-w-lg px-3 py-2.5 font-medium leading-snug text-slate-200">
                          <span className="line-clamp-2">{commit.headline}</span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap align-top">
                          {commit.repo === 'main-game' ? (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#00F5A0]/30 bg-[#00F5A0]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#00F5A0]">
                              Main Game
                            </span>
                          ) : commit.repo === 'gratest' ? (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-300">
                              gratest
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 text-[11px] font-medium text-indigo-300">
                              URA
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums align-top">
                          <span className="text-[#00F5A0]">
                            +{(commit.additions ?? 0).toLocaleString('en-US')}
                          </span>{' '}
                          <span className="text-[#FB7185]">
                            -{(commit.deletions ?? 0).toLocaleString('en-US')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums align-top">
                          <a
                            href={commit.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-300 transition-colors hover:text-[#38BDF8]"
                          >
                            <span>{commit.shortSha}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums align-top">
                          {formattedDate}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {(activeTab === 'commits' ? filteredCommits.length : filteredFiles.length) >
            20 && (
            <div className="flex items-center justify-between border-t border-white/[0.07] pt-3.5 text-xs text-slate-400">
              <span className="font-mono tabular-nums">
                {activeTab === 'commits'
                  ? displayedCommits.length
                  : displayedFiles.length}{' '}
                of{' '}
                {activeTab === 'commits'
                  ? filteredCommits.length
                  : filteredFiles.length}
              </span>
              <button
                type="button"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="min-h-[34px] rounded-[6px] border border-white/[0.12] bg-white/[0.05] px-3.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.10]"
              >
                {showAllRows ? 'Show 20' : 'Show All'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
