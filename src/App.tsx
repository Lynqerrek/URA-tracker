import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { CommitLedger } from './components/CommitLedger';
import { ContributionHeatmap } from './components/ContributionHeatmap';
import { PortwatchProgressBar } from './components/PortwatchProgressBar';
import { TopBar } from './components/TopBar';
import {
  loadCachedSnapshot,
  loadTrackerData,
  resetToBundledSnapshot,
} from './services/githubTracker';
import type { ModuleGroup, TrackerApiResponse } from './types/tracker';

const AUTO_SYNC_STORAGE_KEY = 'ura_auto_sync';
const CALM_AUTO_SYNC_MS = 15 * 60 * 1000; // 15 minutes if user explicitly enables auto-sync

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
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [autoSync, setAutoSync] = useState(() => {
    try {
      return localStorage.getItem(AUTO_SYNC_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const dataRef = useRef<TrackerApiResponse | null>(null);
  dataRef.current = data;
  const inFlightSyncRef = useRef<Promise<void> | null>(null);

  const fetchSummary = useCallback(async (forceRefresh = false) => {
    if (inFlightSyncRef.current) {
      return inFlightSyncRef.current;
    }

    const run = (async () => {
      try {
        if (!dataRef.current) {
          setLoading(true);
        }
        setSyncing(true);
        const payload = await loadTrackerData(forceRefresh, dataRef.current);
        dataRef.current = payload;
        setData(payload);
      } catch {
        if (!dataRef.current) {
          try {
            const fallbackPayload = await loadTrackerData(false, null);
            dataRef.current = fallbackPayload;
            setData(fallbackPayload);
          } catch {
            // Keep silent; local snapshot fallback
          }
        }
      } finally {
        setLoading(false);
        setSyncing(false);
        inFlightSyncRef.current = null;
      }
    })();

    inFlightSyncRef.current = run;
    return run;
  }, []);

  // On mount: hydrate fast from local snapshot if available, then immediately sync live stats via backend Git engine
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!dataRef.current) {
        const snapshot = await loadCachedSnapshot();
        if (!cancelled && snapshot && !dataRef.current) {
          dataRef.current = snapshot;
          setData(snapshot);
          setLoading(false);
        }
      }
      if (!cancelled) {
        void fetchSummary(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchSummary]);

  // Optional calm background sync: only runs if user explicitly toggled it ON
  useEffect(() => {
    if (!autoSync) return;

    const intervalId = window.setInterval(() => {
      void fetchSummary(false);
    }, CALM_AUTO_SYNC_MS);

    return () => window.clearInterval(intervalId);
  }, [autoSync, fetchSummary]);

  const handleToggleAutoSync = () => {
    setAutoSync((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_SYNC_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleResetSnapshot = useCallback(async () => {
    try {
      setLoading(true);
      const payload = await resetToBundledSnapshot();
      dataRef.current = payload;
      setData(payload);
    } finally {
      setLoading(false);
    }
  }, []);

  const activeView = useMemo(() => {
    if (!data) return null;

    if (!selectedDateKey) {
      return {
        linesOfCode: data.totals.totalLinesOfCode,
        linesAdded: data.totals.totalLinesAdded ?? 0,
        linesDeleted: data.totals.totalLinesDeleted ?? 0,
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
        linesAdded: 0,
        linesDeleted: 0,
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
      linesAdded: snapshot.linesAdded ?? 0,
      linesDeleted: snapshot.linesDeleted ?? 0,
      commitCount: snapshot.cumulativeCommits,
      codeFileCount: snapshot.codeFileCount,
      modules: snapshot.modules,
      commitsUpToDate: data.commits.filter((c) => c.dateKey <= selectedDateKey),
    };
  }, [data, selectedDateKey]);

  return (
    <div className="min-h-screen bg-[#07090F] text-slate-100 selection:bg-[#00F5A0] selection:text-slate-950">
      <TopBar
        syncing={syncing}
        onSync={() => fetchSummary(true)}
        liveDemoUrl={data?.liveDemoUrl ?? 'https://lynqerrek.github.io/gratest/'}
        rateLimitInfo={data?.rateLimitInfo}
        rateLimited={data?.rateLimited}
        autoSync={autoSync}
        onToggleAutoSync={handleToggleAutoSync}
        onResetSnapshot={handleResetSnapshot}
        lastSyncedText={data?.fetchedAt ? new Date(data.fetchedAt).toLocaleTimeString() : undefined}
      />

      <main className="mx-auto w-full max-w-[1640px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {data?.rateLimited && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🛡️</span>
              <span>
                <strong>GitHub Rate Limit Safe Mode:</strong> Operating cleanly from local snapshot. Your GitHub quota for other projects is fully protected.
              </span>
            </div>
            <div className="text-[11px] text-amber-300/80">
              {data.errorMessage ?? '0 API calls used while browsing'}
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-5">
            <div className="h-[440px] animate-pulse rounded-[14px] border border-white/[0.06] bg-[#0D1017]" />
            <div className="h-40 animate-pulse rounded-[14px] border border-white/[0.06] bg-[#0D1017]" />
            <div className="h-80 animate-pulse rounded-[14px] border border-white/[0.06] bg-[#0D1017]" />
          </div>
        ) : (
          data &&
          activeView && (
            <>
              <PortwatchProgressBar
                linesOfCode={activeView.linesOfCode}
                linesAdded={activeView.linesAdded}
                linesDeleted={activeView.linesDeleted}
                targetLoc={data.targets.targetLoc}
                locPerCommitRatio={data.targets.locPerCommitRatio}
                commitCount={activeView.commitCount}
                codeFileCount={activeView.codeFileCount}
                liveDemoUrl={data.liveDemoUrl}
                modules={activeView.modules}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                selectedDateKey={selectedDateKey}
                onResetToLatest={() => setSelectedDateKey(null)}
              />

              {/* Minimal Repository Lineage Split */}
              <section id="repositories" className="scroll-mt-20">
                <div className="minimal-panel grid grid-cols-1 divide-y divide-white/[0.07] rounded-[14px] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  <div className="flex flex-col justify-between p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                          <span className="h-2 w-2 rounded-[2px] bg-indigo-400" />
                          <span>Original Repository</span>
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-white">
                          {data.repos.ura.name}
                        </h3>
                      </div>
                      <a
                        href={data.repos.ura.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 transition-colors hover:text-white shrink-0"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-3.5 sm:grid-cols-4">
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.ura.commitCount}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Commits</div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.ura.linesOfCode.toLocaleString('en-US')}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums">
                          <span className="text-[#00F5A0]">
                            +{(data.repos.ura.linesAdded ?? 0).toLocaleString('en-US')}
                          </span>{' '}
                          <span className="text-[#FB7185]">
                            -{(data.repos.ura.linesDeleted ?? 0).toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.ura.fileCount}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Files</div>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] text-slate-300 tabular-nums leading-snug">
                          {formatDate(data.repos.ura.createdAt)}
                          <br />
                          <span className="text-slate-500">
                            {formatDate(data.repos.ura.pushedAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Window</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                          <span className="h-2 w-2 rounded-[2px] bg-[#00F5A0]" />
                          <span>Active Continuation</span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                          <span className="font-mono text-slate-300">HEAD</span>
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-white">
                          {data.repos.gratest.name}
                        </h3>
                      </div>
                      <a
                        href={data.repos.gratest.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 transition-colors hover:text-white shrink-0"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-3.5 sm:grid-cols-4">
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.gratest.commitCount}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Commits</div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.gratest.linesOfCode.toLocaleString('en-US')}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums">
                          <span className="text-[#00F5A0]">
                            +{(data.repos.gratest.linesAdded ?? 0).toLocaleString('en-US')}
                          </span>{' '}
                          <span className="text-[#FB7185]">
                            -{(data.repos.gratest.linesDeleted ?? 0).toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-semibold text-white tabular-nums">
                          {data.repos.gratest.fileCount}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Files</div>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] text-slate-300 tabular-nums leading-snug">
                          {formatDate(data.repos.gratest.pushedAt)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">Updated</div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <ContributionHeatmap
                commits={data.commits}
                modules={data.modules}
                selectedDateKey={selectedDateKey}
                onSelectDate={setSelectedDateKey}
              />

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
