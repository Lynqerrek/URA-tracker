import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { CommitLedger } from './components/CommitLedger';
import { ContributionHeatmap } from './components/ContributionHeatmap';
import { PortwatchProgressBar } from './components/PortwatchProgressBar';
import { TopBar } from './components/TopBar';
import { loadTrackerData } from './services/githubTracker';
import type { ModuleGroup, TrackerApiResponse } from './types/tracker';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function App() {
  const [data, setData] = useState<TrackerApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const fetchSummary = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) {
          setSyncing(true);
        } else {
          setLoading(true);
        }
        setError(null);
        const payload = await loadTrackerData(forceRefresh, data);
        setData(payload);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach GitHub API';
        setError(msg);
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [data],
  );

  useEffect(() => {
    loadTrackerData(false, null)
      .then((payload) => setData(payload))
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to reach GitHub API');
      })
      .finally(() => setLoading(false));
  }, []);

  // Compute progress metrics for either latest HEAD or the clicked calendar date
  const activeView = useMemo(() => {
    if (!data) return null;

    if (!selectedDateKey) {
      return {
        linesOfCode: data.totals.totalLinesOfCode,
        commitCount: data.totals.combinedCommits,
        codeFileCount: data.totals.latestCodeFiles,
        modules: data.modules,
        commitsUpToDate: data.commits,
      };
    }

    const availableDates = Object.keys(data.dailySnapshots ?? {}).sort();
    const matchingDates = availableDates.filter((d) => d <= selectedDateKey);

    if (matchingDates.length === 0) {
      return {
        linesOfCode: 0,
        commitCount: 0,
        codeFileCount: 0,
        modules: [] as ModuleGroup[],
        commitsUpToDate: [],
      };
    }

    const snapshotDate = matchingDates[matchingDates.length - 1];
    const snapshot = data.dailySnapshots[snapshotDate];

    return {
      linesOfCode: snapshot.linesOfCode,
      commitCount: snapshot.cumulativeCommits,
      codeFileCount: snapshot.codeFileCount,
      modules: snapshot.modules,
      commitsUpToDate: data.commits.filter((c) => c.dateKey <= selectedDateKey),
    };
  }, [data, selectedDateKey]);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 selection:bg-cyan-500 selection:text-black">
      <TopBar
        syncing={syncing}
        onSync={() => fetchSummary(true)}
        liveDemoUrl={data?.liveDemoUrl ?? 'https://lynqerrek.github.io/gratest/'}
      />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {error && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-900/60 bg-red-950/40 px-5 py-4 sm:flex-row sm:items-center">
            <div className="text-xs text-red-300">
              <strong className="font-semibold text-red-200">GitHub sync warning:</strong>{' '}
              {error}
            </div>
            <button
              type="button"
              onClick={() => fetchSummary(true)}
              className="rounded-lg bg-red-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 shrink-0"
            >
              Retry Sync
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-[#0d121d]" />
            <div className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-[#0d121d]" />
          </div>
        ) : (
          data &&
          activeView && (
            <>
              <PortwatchProgressBar
                linesOfCode={activeView.linesOfCode}
                targetLoc={data.targets.targetLoc}
                locPerCommitRatio={data.targets.locPerCommitRatio}
                commitCount={activeView.commitCount}
                targetCommits={data.targets.targetCommits}
                codeFileCount={activeView.codeFileCount}
                liveDemoUrl={data.liveDemoUrl}
                modules={activeView.modules}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                selectedDateKey={selectedDateKey}
                onResetToLatest={() => setSelectedDateKey(null)}
              />

              <ContributionHeatmap
                commits={data.commits}
                modules={data.modules}
                selectedDateKey={selectedDateKey}
                onSelectDate={setSelectedDateKey}
              />

              {/* Universal Repository Comparison */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#0d121d] p-6">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-indigo-400">
                          <span className="h-2 w-2 rounded-xs bg-indigo-500" />
                          <span>Repository 1 · Original</span>
                        </div>
                        <h3 className="mt-1 font-display text-lg font-bold text-white">
                          {data.repos.ura.name}
                        </h3>
                      </div>
                      <a
                        href={data.repos.ura.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 hover:text-white shrink-0"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-4 font-mono text-xs text-slate-400 tabular-nums">
                    <span className="font-semibold text-slate-200">
                      {data.repos.ura.commitCount} commits
                    </span>
                    <span>·</span>
                    <span>{data.repos.ura.linesOfCode.toLocaleString('en-US')} lines</span>
                    <span>·</span>
                    <span>{data.repos.ura.fileCount} source files</span>
                    <span>·</span>
                    <span>
                      {formatDate(data.repos.ura.createdAt)} –{' '}
                      {formatDate(data.repos.ura.pushedAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#0d121d] p-6">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-[#00F5A0]">
                          <span className="h-2 w-2 rounded-xs bg-[#00F5A0]" />
                          <span>Repository 2 · Active</span>
                          <ArrowRight className="h-3 w-3 text-slate-500" />
                          <span className="font-mono text-cyan-400">Current HEAD</span>
                        </div>
                        <h3 className="mt-1 font-display text-lg font-bold text-white">
                          {data.repos.gratest.name}
                        </h3>
                      </div>
                      <a
                        href={data.repos.gratest.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 hover:text-white shrink-0"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-4 font-mono text-xs text-slate-400 tabular-nums">
                    <span className="font-semibold text-slate-200">
                      {data.repos.gratest.commitCount} commits
                    </span>
                    <span>·</span>
                    <span>
                      {data.repos.gratest.linesOfCode.toLocaleString('en-US')} lines (+
                      {data.totals.locGrowth.toLocaleString('en-US')})
                    </span>
                    <span>·</span>
                    <span>{data.repos.gratest.fileCount} source files</span>
                    <span>·</span>
                    <span>Updated {formatDate(data.repos.gratest.pushedAt)}</span>
                  </div>
                </div>
              </div>

              <CommitLedger
                commits={activeView.commitsUpToDate}
                files={data.files}
                modules={activeView.modules.length > 0 ? activeView.modules : data.modules}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                uraCommitCount={data.repos.ura.commitCount}
                gratestCommitCount={data.repos.gratest.commitCount}
              />
            </>
          )
        )}
      </main>
    </div>
  );
}
