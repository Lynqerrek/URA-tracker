import { useState } from 'react';
import { Calendar, ExternalLink, Play, RotateCcw } from 'lucide-react';
import type { ModuleGroup } from '../types/tracker';

type TrackingMetric = 'loc' | 'commits';

interface PortwatchProgressBarProps {
  linesOfCode: number;
  targetLoc: number;
  locPerCommitRatio: number;
  commitCount: number;
  targetCommits: number;
  codeFileCount: number;
  liveDemoUrl: string;
  modules: ModuleGroup[];
  selectedModule: string | null;
  onSelectModule: (id: string | null) => void;
  selectedDateKey: string | null;
  onResetToLatest: () => void;
}

const SCALE_MILESTONES = [
  { percent: 5, label: 'Foundation', sub: '50K LOC · 50 commits' },
  { percent: 25, label: 'Core Loop', sub: '250K LOC · 250 commits' },
  { percent: 50, label: 'Halfway', sub: '500K LOC · 500 commits' },
  { percent: 75, label: 'Late Stage', sub: '750K LOC · 750 commits' },
  { percent: 100, label: 'Complete', sub: '1M LOC · 1,000 commits' },
];

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function PortwatchProgressBar({
  linesOfCode,
  targetLoc,
  locPerCommitRatio,
  commitCount,
  targetCommits,
  codeFileCount,
  liveDemoUrl,
  modules,
  selectedModule,
  onSelectModule,
  selectedDateKey,
  onResetToLatest,
}: PortwatchProgressBarProps) {
  const [metric, setMetric] = useState<TrackingMetric>('loc');

  const locPercent = Math.min(100, (linesOfCode / targetLoc) * 100);
  const commitPercent = Math.min(100, (commitCount / targetCommits) * 100);
  const activePercent = metric === 'loc' ? locPercent : commitPercent;

  return (
    <section id="progress" className="scroll-mt-20">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#101726] p-6 shadow-2xl sm:p-8 lg:p-10">
        {/* Subtle ambient corner glow */}
        <div className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-[#00F5A0]/8 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-sky-500/8 blur-3xl" />

        {/* Header & Hero Metrics */}
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-300">
              <span className="font-mono font-semibold tracking-wider text-slate-200 uppercase">
                Overall Progress
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-400">
                100% = 1,000,000 lines of code / 1,000 commits
              </span>
              {selectedDateKey && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#00F5A0]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Snapshot: {formatReadableDate(selectedDateKey)}</span>
                  </span>
                </>
              )}
            </div>

            {/* Big Readable Percentage + Metric Toggle */}
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <span className="font-display text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#00F5A0] via-[#22D3EE] to-[#3B82F6] sm:text-7xl tabular-nums">
                {activePercent.toFixed(2)}%
              </span>

              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#172033] p-1">
                <button
                  type="button"
                  onClick={() => setMetric('loc')}
                  className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    metric === 'loc'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Lines of Code
                </button>
                <button
                  type="button"
                  onClick={() => setMetric('commits')}
                  className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    metric === 'commits'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Commits
                </button>
              </div>
            </div>

            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
              {metric === 'loc' ? (
                <>
                  Currently at{' '}
                  <strong className="font-mono font-semibold text-white">
                    {linesOfCode.toLocaleString('en-US')}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-mono font-semibold text-white">
                    {targetLoc.toLocaleString('en-US')}
                  </strong>{' '}
                  lines of code across{' '}
                  <strong className="font-mono font-semibold text-white">
                    {codeFileCount}
                  </strong>{' '}
                  source files ({locPerCommitRatio.toLocaleString('en-US')} lines = 0.1%).
                </>
              ) : (
                <>
                  Currently at{' '}
                  <strong className="font-mono font-semibold text-white">
                    {commitCount.toLocaleString('en-US')}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-mono font-semibold text-white">
                    {targetCommits.toLocaleString('en-US')}
                  </strong>{' '}
                  combined commits across{' '}
                  <span className="font-mono text-slate-100">
                    URA-Unauthorized-Rooftop-Access
                  </span>{' '}
                  and <span className="font-mono text-slate-100">gratest</span> (1 commit =
                  0.1%).
                </>
              )}
            </p>
          </div>

          {/* Right KPI Stat Tiles */}
          <div className="grid grid-cols-3 gap-3 shrink-0 lg:min-w-[380px]">
            <div className="rounded-xl border border-slate-800 bg-[#172033]/80 p-4">
              <div className="text-xs font-medium text-slate-400">Lines of Code</div>
              <div className="mt-1.5 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
                {linesOfCode.toLocaleString('en-US')}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#172033]/80 p-4">
              <div className="text-xs font-medium text-slate-400">Total Commits</div>
              <div className="mt-1.5 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
                {commitCount.toLocaleString('en-US')}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#172033]/80 p-4">
              <div className="text-xs font-medium text-slate-400">Source Files</div>
              <div className="mt-1.5 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
                {codeFileCount}
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Segmented Progress Track */}
        <div className="relative mt-9">
          <div className="relative h-8 w-full overflow-hidden rounded-full bg-[#172033] ring-1 ring-slate-700/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] via-[#22D3EE] to-[#3B82F6] transition-all duration-500 ease-out"
              style={{
                width: `${activePercent > 0 ? Math.max(1.2, activePercent) : 0}%`,
              }}
            />

            {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((tick) => (
              <div
                key={tick}
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#101726]"
                style={{ left: `${tick}%` }}
              />
            ))}
          </div>

          {/* Clean 5-Column Milestone Scale */}
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
            {SCALE_MILESTONES.map((stage) => {
              const reached = activePercent >= stage.percent;
              return (
                <div
                  key={stage.percent}
                  className="flex flex-col border-t border-slate-800 pt-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        reached ? 'bg-[#00F5A0]' : 'bg-slate-700'
                      }`}
                    />
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        reached ? 'text-[#00F5A0]' : 'text-slate-300'
                      }`}
                    >
                      {stage.percent}%
                    </span>
                    <span
                      className={`text-sm font-semibold truncate ${
                        reached ? 'text-white' : 'text-slate-300'
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                  <span className="mt-1 pl-[18px] font-mono text-xs text-slate-400">
                    {stage.sub}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Strip */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={liveDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F5A0] to-[#22D3EE] px-4 py-2 text-xs font-bold text-slate-950 transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-slate-950" />
              <span>Play Live 3D Build</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {selectedDateKey && (
              <button
                type="button"
                onClick={onResetToLatest}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#00F5A0]/40 bg-[#00F5A0]/10 px-4 py-2 text-xs font-semibold text-[#00F5A0] transition-colors hover:bg-[#00F5A0]/20 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Return to Latest Progress</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-400">
            Select any block in the calendar below to view progress as of that date
          </span>
        </div>

        {/* Dynamic Codebase Split by Repository Folder */}
        <div className="mt-7 border-t border-slate-800 pt-7">
          <div className="mb-3.5 flex items-center justify-between gap-3">
            <h2 className="font-display text-sm font-bold tracking-wide text-slate-200 uppercase">
              Codebase Breakdown by Folder ({linesOfCode.toLocaleString('en-US')} lines)
            </h2>
            {selectedModule && (
              <button
                type="button"
                onClick={() => onSelectModule(null)}
                className="text-xs font-semibold text-[#22D3EE] hover:underline"
              >
                Clear folder filter
              </button>
            )}
          </div>

          {modules.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#172033]/50 px-5 py-6 text-center text-sm text-slate-400">
              No source code files existed yet on this date.
            </div>
          ) : (
            <>
              <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-[#172033]">
                {modules.map((mod) => {
                  const isSelected = selectedModule === mod.id;
                  const isDimmed = selectedModule !== null && !isSelected;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(isSelected ? null : mod.id)}
                      title={`${mod.label}: ${mod.linesOfCode.toLocaleString('en-US')} lines (${mod.sharePercent.toFixed(1)}% of current code)`}
                      style={{
                        width: `${Math.max(1.5, mod.sharePercent)}%`,
                        backgroundColor: mod.colorHex,
                      }}
                      className={`h-full transition-opacity ${
                        isDimmed ? 'opacity-25 hover:opacity-75' : 'opacity-100'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {modules.map((mod) => {
                  const isSelected = selectedModule === mod.id;
                  const contributionPts = (
                    (mod.linesOfCode / targetLoc) *
                    100
                  ).toFixed(2);

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(isSelected ? null : mod.id)}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        isSelected
                          ? 'border-[#22D3EE] bg-[#172033]'
                          : 'border-slate-800 bg-[#141c2e] hover:border-slate-700 hover:bg-[#172033]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-bold text-white truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: mod.colorHex }}
                          />
                          <span className="truncate">{mod.label}</span>
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#00F5A0] tabular-nums shrink-0">
                          +{contributionPts}%
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(3, mod.sharePercent)}%`,
                            backgroundColor: mod.colorHex,
                          }}
                        />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-xs text-slate-300 tabular-nums">
                        <span>{mod.linesOfCode.toLocaleString('en-US')} lines</span>
                        <span className="text-slate-400">
                          {mod.fileCount} {mod.fileCount === 1 ? 'file' : 'files'} ·{' '}
                          {mod.sharePercent.toFixed(0)}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
