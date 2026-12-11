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
  { percent: 5, label: 'Early Base', sub: '35K LOC · 50 commits' },
  { percent: 25, label: 'Quarter Mark', sub: '175K LOC · 250 commits' },
  { percent: 50, label: 'Halfway', sub: '350K LOC · 500 commits' },
  { percent: 75, label: 'Late Stage', sub: '525K LOC · 750 commits' },
  { percent: 100, label: 'Complete', sub: '700K LOC · 1,000 commits' },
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
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0d121d] p-6 shadow-2xl sm:p-8 lg:p-10">
        {/* Ambient backdrop glow */}
        <div className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#00F5A0]/8 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl" />

        {/* Header Row */}
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400">
              <span className="font-semibold tracking-wider text-slate-300 uppercase">
                Overall Progress
              </span>
              <span aria-hidden="true">·</span>
              <span>
                100% = {targetCommits.toLocaleString('en-US')} commits /{' '}
                {(targetLoc / 1000).toFixed(0)}k lines of code
              </span>
              {selectedDateKey && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#00F5A0]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>As of {formatReadableDate(selectedDateKey)}</span>
                  </span>
                </>
              )}
            </div>

            {/* Large Gradient Percentage */}
            <div className="mt-3 flex flex-wrap items-baseline gap-4">
              <span className="font-display text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#00F5A0] via-[#00D2FF] to-[#3B82F6] sm:text-7xl tabular-nums">
                {activePercent.toFixed(1)}%
              </span>

              <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#141b2a] p-1">
                <button
                  type="button"
                  onClick={() => setMetric('loc')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    metric === 'loc'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Lines of Code
                </button>
                <button
                  type="button"
                  onClick={() => setMetric('commits')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    metric === 'commits'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Commits
                </button>
              </div>
            </div>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
              {metric === 'loc' ? (
                <>
                  Tracking{' '}
                  <span className="font-mono text-slate-200">
                    {linesOfCode.toLocaleString('en-US')}
                  </span>{' '}
                  of{' '}
                  <span className="font-mono text-slate-200">
                    {targetLoc.toLocaleString('en-US')}
                  </span>{' '}
                  target lines across{' '}
                  <span className="font-mono text-slate-200">{codeFileCount}</span> source
                  files ({locPerCommitRatio} lines = 0.1%).
                </>
              ) : (
                <>
                  Tracking{' '}
                  <span className="font-mono text-slate-200">{commitCount}</span> of{' '}
                  <span className="font-mono text-slate-200">
                    {targetCommits.toLocaleString('en-US')}
                  </span>{' '}
                  combined commits across{' '}
                  <span className="font-mono text-slate-200">URA</span> and{' '}
                  <span className="font-mono text-slate-200">gratest</span> (1 commit =
                  0.1%).
                </>
              )}
            </p>
          </div>

          {/* Right Metric Cards */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-xl border border-slate-800 bg-[#111726]/90 px-4 py-3">
              <div className="font-display text-lg font-bold text-white tabular-nums sm:text-xl">
                {linesOfCode.toLocaleString('en-US')}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                Lines of code
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#111726]/90 px-4 py-3">
              <div className="font-display text-lg font-bold text-white tabular-nums sm:text-xl">
                {commitCount}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                Total commits
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#111726]/90 px-4 py-3">
              <div className="font-display text-lg font-bold text-white tabular-nums sm:text-xl">
                {codeFileCount}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                Source files
              </div>
            </div>
          </div>
        </div>

        {/* Portwatch Continuous Gradient Track */}
        <div className="relative mt-8">
          <div className="relative h-7 w-full overflow-hidden rounded-full bg-[#141b2a] ring-1 ring-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] via-[#00D2FF] to-[#3B82F6] transition-all duration-500 ease-out"
              style={{ width: `${activePercent > 0 ? Math.max(1.5, activePercent) : 0}%` }}
            />

            {/* Evenly spaced segment dividers inside the track */}
            {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((tick) => (
              <div
                key={tick}
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#0d121d]/80"
                style={{ left: `${tick}%` }}
              />
            ))}
          </div>

          {/* Non-overlapping 5-column Milestone Row */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {SCALE_MILESTONES.map((stage) => {
              const reached = activePercent >= stage.percent;
              return (
                <div
                  key={stage.percent}
                  className="flex flex-col border-t border-slate-800/80 pt-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        reached ? 'bg-[#00F5A0]' : 'bg-slate-700'
                      }`}
                    />
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        reached ? 'text-[#00F5A0]' : 'text-slate-400'
                      }`}
                    >
                      {stage.percent}%
                    </span>
                    <span
                      className={`text-xs font-semibold truncate ${
                        reached ? 'text-slate-100' : 'text-slate-400'
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                  <span className="mt-0.5 pl-4 font-mono text-[11px] text-slate-500">
                    {stage.sub}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions Bar */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={liveDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F5A0] to-[#00D2FF] px-4 py-2 text-xs font-bold text-slate-950 transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-slate-950" />
              <span>Play Live Build</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            {selectedDateKey && (
              <button
                type="button"
                onClick={onResetToLatest}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-3.5 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-950/60 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Return to Latest Progress</span>
              </button>
            )}
          </div>

          <span className="font-mono text-[11px] text-slate-500">
            Click any block in the calendar below to view progress on that date
          </span>
        </div>

        {/* Universal Dynamic Codebase Split Bar & Folder Cards */}
        <div className="mt-6 border-t border-slate-800/80 pt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Codebase Split by Folder ({linesOfCode.toLocaleString('en-US')} total lines)
            </span>
            {selectedModule && (
              <button
                type="button"
                onClick={() => onSelectModule(null)}
                className="text-xs font-semibold text-cyan-400 hover:underline"
              >
                Show all folders
              </button>
            )}
          </div>

          {modules.length === 0 ? (
            <div className="rounded-xl border border-slate-800/70 bg-[#111726]/40 px-4 py-5 text-center font-mono text-xs text-slate-500">
              No source code files existed yet on this date.
            </div>
          ) : (
            <>
              <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-[#141b2a]">
                {modules.map((mod) => {
                  const isSelected = selectedModule === mod.id;
                  const isDimmed = selectedModule !== null && !isSelected;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(isSelected ? null : mod.id)}
                      title={`${mod.label}: ${mod.linesOfCode.toLocaleString('en-US')} lines (${mod.sharePercent.toFixed(1)}%)`}
                      style={{
                        width: `${Math.max(1.5, mod.sharePercent)}%`,
                        backgroundColor: mod.colorHex,
                      }}
                      className={`h-full transition-opacity ${
                        isDimmed ? 'opacity-30 hover:opacity-75' : 'opacity-100'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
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
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'border-cyan-400 bg-cyan-950/20'
                          : 'border-slate-800 bg-[#111726]/70 hover:border-slate-700 hover:bg-[#111726]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-xs font-bold text-slate-100 truncate">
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

                      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>{mod.linesOfCode.toLocaleString('en-US')} lines</span>
                        <span>
                          {mod.fileCount} {mod.fileCount === 1 ? 'file' : 'files'}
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
