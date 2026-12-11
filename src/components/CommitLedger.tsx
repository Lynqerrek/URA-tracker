import { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import type { CommitItem, ModuleGroup, RepoFileEntry, RepoKey } from '../types/tracker';

interface CommitLedgerProps {
  commits: CommitItem[];
  files: RepoFileEntry[];
  modules: ModuleGroup[];
  selectedModule: string | null;
  onSelectModule: (id: string | null) => void;
  uraCommitCount: number;
  gratestCommitCount: number;
}

type ViewTab = 'commits' | 'files';

export function CommitLedger({
  commits,
  files,
  modules,
  selectedModule,
  onSelectModule,
  uraCommitCount,
  gratestCommitCount,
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
      <div className="rounded-2xl border border-slate-800 bg-[#101726] p-6 shadow-2xl sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              Codebase & Commit Explorer
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
              Live line counts from{' '}
              <span className="font-mono text-white">gratest</span> and combined commit
              history across{' '}
              <span className="font-mono text-white">{uraCommitCount} URA</span> and{' '}
              <span className="font-mono text-white">{gratestCommitCount} gratest</span>{' '}
              commits.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#172033] p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('files');
                setShowAllRows(false);
              }}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'files'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Source Files ({files.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('commits');
                setShowAllRows(false);
              }}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'commits'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Commits ({commits.length})
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'commits'
                  ? 'Search commit message or SHA…'
                  : 'Filter file path…'
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-700/80 bg-[#172033] pr-3.5 pl-10 text-sm text-white placeholder:text-slate-400 focus:border-[#00F5A0] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'commits' && (
              <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#172033] p-1">
                {(
                  [
                    { key: 'all', label: 'All Repos' },
                    { key: 'ura', label: 'URA' },
                    { key: 'gratest', label: 'gratest' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRepoFilter(item.key)}
                    className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      repoFilter === item.key
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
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
              className="min-h-[42px] rounded-xl border border-slate-700/80 bg-[#172033] px-3.5 py-2 text-xs font-semibold text-white focus:border-[#00F5A0] focus:outline-none"
            >
              <option value="all">All Folders</option>
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.label} ({mod.linesOfCode.toLocaleString('en-US')} lines)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* High-Legibility Data Table */}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#141c2e]">
          {activeTab === 'files' ? (
            filteredFiles.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-400">
                No source files match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#172033] font-mono text-xs tracking-wider text-slate-300 uppercase">
                      <th className="py-3 pr-3 pl-5">Folder</th>
                      <th className="px-3 py-3">File Path</th>
                      <th className="px-3 py-3">History</th>
                      <th className="py-3 pr-5 pl-3 text-right">Lines of Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {displayedFiles.map((file) => {
                      const mod = moduleMap.get(file.moduleId);
                      const statusLabel = file.addedInGratest
                        ? 'Added in gratest'
                        : file.modifiedSinceUra
                          ? 'Updated since URA'
                          : 'Unchanged from URA';
                      const statusColor = file.addedInGratest
                        ? 'text-[#00F5A0]'
                        : file.modifiedSinceUra
                          ? 'text-sky-300'
                          : 'text-slate-400';

                      return (
                        <tr
                          key={file.path}
                          className="h-12 transition-colors hover:bg-[#1a243b]"
                        >
                          <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-200">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                                style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                              />
                              <span>{mod?.label ?? file.moduleId}</span>
                            </span>
                          </td>
                          <td className="px-3 py-3 font-mono text-[13px] text-slate-100">
                            {file.path}
                          </td>
                          <td className={`px-3 py-3 text-xs font-medium whitespace-nowrap ${statusColor}`}>
                            {statusLabel}
                          </td>
                          <td className="py-3 pr-5 pl-3 text-right font-mono text-sm font-bold text-white whitespace-nowrap tabular-nums">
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
            <div className="px-6 py-12 text-center text-sm text-slate-400">
              No commits match your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#172033] font-mono text-xs tracking-wider text-slate-300 uppercase">
                    <th className="py-3 pr-3 pl-5">Folder</th>
                    <th className="px-3 py-3">Commit Message</th>
                    <th className="px-3 py-3">Repo</th>
                    <th className="px-3 py-3 text-right">SHA</th>
                    <th className="py-3 pr-5 pl-3 text-right">Date (UTC)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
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
                        className="h-12 transition-colors hover:bg-[#1a243b]"
                      >
                        <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-semibold text-slate-200">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-xs"
                              style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                            />
                            <span>{mod?.label ?? commit.moduleId}</span>
                          </span>
                        </td>
                        <td className="max-w-md px-3 py-3 font-medium text-slate-100">
                          <span className="line-clamp-1">{commit.headline}</span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-300 whitespace-nowrap">
                          {commit.repo === 'ura' ? 'URA' : 'gratest'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                          <a
                            href={commit.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#00F5A0]"
                          >
                            <span>{commit.shortSha}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </td>
                        <td className="py-3 pr-5 pl-3 text-right font-mono text-xs text-slate-400 whitespace-nowrap tabular-nums">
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
            <div className="flex items-center justify-between border-t border-slate-800 bg-[#172033]/70 px-5 py-3 text-xs text-slate-300">
              <span className="tabular-nums">
                Showing{' '}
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
                className="min-h-[34px] rounded-lg border border-slate-700 bg-[#101726] px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-slate-800"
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
