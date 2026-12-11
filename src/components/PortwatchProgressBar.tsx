import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Minus,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { ModuleGroup } from '../types/tracker';

interface PortwatchProgressBarProps {
  linesOfCode: number;
  linesAdded: number;
  linesDeleted: number;
  targetLoc: number;
  locPerCommitRatio: number;
  commitCount: number;
  codeFileCount: number;
  liveDemoUrl: string;
  modules: ModuleGroup[];
  selectedModule: string | null;
  onSelectModule: (id: string | null) => void;
  selectedDateKey: string | null;
  onResetToLatest: () => void;
}

const SEGMENT_DIVIDERS = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95,
];

const SCALE_MILESTONES = [
  { percent: 5, label: 'Foundation', locSub: '50K', row: 1 },
  { percent: 15, label: 'Core Physics', locSub: '150K', row: 2 },
  { percent: 25, label: 'Core Loop', locSub: '250K', row: 1 },
  { percent: 50, label: 'Halfway', locSub: '500K', row: 1 },
  { percent: 75, label: 'Late Stage', locSub: '750K', row: 1 },
  { percent: 100, label: 'Complete', locSub: '1M', row: 1 },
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

const LOCKED_TARGET_LOC = 1_000_000;

export function PortwatchProgressBar({
  linesOfCode,
  linesAdded,
  linesDeleted,
  targetLoc = LOCKED_TARGET_LOC,
  locPerCommitRatio,
  commitCount,
  codeFileCount,
  liveDemoUrl,
  modules,
  selectedModule,
  onSelectModule,
  selectedDateKey,
  onResetToLatest,
}: PortwatchProgressBarProps) {
  // Strictly enforce 1,000,000 LOC target scale
  const activeTargetLoc = LOCKED_TARGET_LOC;
  const targetPercent = Math.min(100, (linesOfCode / activeTargetLoc) * 100);
  const [animatedPercent, setAnimatedPercent] = useState<number>(0);
  const animatedPercentRef = useRef<number>(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (prefersReducedMotion) {
      animatedPercentRef.current = targetPercent;
      setAnimatedPercent(targetPercent);
      return;
    }

    const startValue = animatedPercentRef.current;
    if (Math.abs(targetPercent - startValue) < 0.00001) {
      animatedPercentRef.current = targetPercent;
      setAnimatedPercent(targetPercent);
      return;
    }

    let rafId = 0;
    const durationMs = startValue === 0 ? 1350 : 650;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3.6);
      const next = startValue + (targetPercent - startValue) * eased;
      animatedPercentRef.current = next;
      setAnimatedPercent(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        animatedPercentRef.current = targetPercent;
        setAnimatedPercent(targetPercent);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [targetPercent]);

  const progressRatio =
    targetPercent > 0 ? Math.min(1, animatedPercent / targetPercent) : 0;
  const animatedLoc = Math.round(linesOfCode * progressRatio);
  const animatedAdded = Math.round(linesAdded * progressRatio);
  const animatedDeleted = Math.round(linesDeleted * progressRatio);

  const barFillWidth = animatedPercent > 0 ? Math.max(0.4, animatedPercent) : 0;
  const pinAnchorLeft = Math.min(93, Math.max(7, barFillWidth));
  const pinLabel = `${animatedLoc.toLocaleString('en-US')} LOC · ${animatedPercent.toFixed(3)}%`;

  return (
    <section id="progress" className="scroll-mt-20">
      <div className="minimal-panel rounded-[14px] p-5 sm:p-7 lg:p-8">
        {/* Minimal Hero Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-400">
              <span className="text-slate-300">Overall Progress</span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <span className="font-mono tabular-nums">1,000,000 LOC target</span>
              {selectedDateKey && (
                <>
                  <span aria-hidden="true" className="text-white/20">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[#38BDF8]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{formatReadableDate(selectedDateKey)}</span>
                  </span>
                </>
              )}
            </div>

            <div className="mt-3 flex items-start font-display font-bold tracking-tight tabular-nums leading-none">
              <span className="bg-gradient-to-r from-[#00F5A0] via-[#38BDF8] to-[#EC4899] bg-clip-text text-6xl text-transparent sm:text-7xl lg:text-[84px]">
                {animatedPercent.toFixed(3)}
              </span>
              <span className="ml-1 mt-1 text-3xl font-semibold text-slate-400 sm:text-4xl">
                %
              </span>
            </div>

            <p className="mt-2.5 text-sm text-slate-400">
              <strong className="font-mono font-medium text-slate-200 tabular-nums">
                {linesOfCode.toLocaleString('en-US')}
              </strong>{' '}
              of{' '}
              <strong className="font-mono font-medium text-slate-200 tabular-nums">
                {activeTargetLoc.toLocaleString('en-US')}
              </strong>{' '}
              lines across{' '}
              <strong className="font-mono font-medium text-slate-200 tabular-nums">
                {codeFileCount}
              </strong>{' '}
              files ({locPerCommitRatio.toLocaleString('en-US')} LOC = 0.100%).
            </p>
          </div>

          {/* Minimal Hairline-Divided Metric Strip */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-t border-white/[0.08] pt-4 lg:border-t-0 lg:pt-0 lg:min-w-[360px]">
            <div className="pr-4">
              <div className="text-[11px] font-medium text-slate-400">
                Current LOC
              </div>
              <div className="mt-1 font-display text-xl font-semibold text-white tabular-nums sm:text-2xl">
                {linesOfCode.toLocaleString('en-US')}
              </div>
            </div>

            <div className="px-4">
              <div className="text-[11px] font-medium text-slate-400">
                Commits
              </div>
              <div className="mt-1 font-display text-xl font-semibold text-white tabular-nums sm:text-2xl">
                {commitCount.toLocaleString('en-US')}
              </div>
            </div>

            <div className="pl-4">
              <div className="text-[11px] font-medium text-slate-400">
                Source Files
              </div>
              <div className="mt-1 font-display text-xl font-semibold text-white tabular-nums sm:text-2xl">
                {codeFileCount}
              </div>
            </div>
          </div>
        </div>

        {/* Wide Colorful Liquid Glass Progress Bar Flanked at Screen Sides by Lines Added & Deleted */}
        <div className="mt-8 grid grid-cols-2 items-center gap-4 lg:flex lg:items-center lg:gap-6">
          {/* Far Left Side: Overall Lines Added */}
          <div className="order-2 lg:order-1 lg:w-40 lg:shrink-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Plus className="h-3.5 w-3.5 text-[#00F5A0]" />
              <span>Lines Added</span>
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-[#00F5A0] tabular-nums sm:text-[28px]">
              +{animatedAdded.toLocaleString('en-US')}
            </div>
          </div>

          {/* Center: Continuous Blocky Colorful Liquid Glass Bar */}
          <div className="col-span-2 order-1 min-w-0 lg:order-2 lg:flex-1">
            {/* Callout Flag Above Bar Tip */}
            <div className="relative mb-2 h-7 w-full">
              <div
                className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
                style={{ left: `${pinAnchorLeft}%` }}
              >
                <span className="rounded-[5px] border border-white/20 bg-[#111622] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white whitespace-nowrap tabular-nums">
                  {pinLabel}
                </span>
                <span className="h-1.5 w-0.5 bg-[#00F5A0]" />
              </div>
            </div>

            {/* Colorful Liquid Glass Bar Track (Only Liquid Glass Element) */}
            <div
              role="progressbar"
              aria-valuenow={Number(targetPercent.toFixed(3))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Development completion progress"
              className="colorful-glass-track relative h-14 sm:h-16 w-full overflow-hidden rounded-[8px]"
            >
              {/* Continuous Colorful Liquid Glass Fill */}
              <div
                className="colorful-glass-fill h-full rounded-r-[4px]"
                style={{ width: `${barFillWidth}%` }}
              />

              {/* Subtle Vertical Block Slice Dividers */}
              {SEGMENT_DIVIDERS.map((tick) => (
                <div
                  key={tick}
                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-[2px] bg-[#07090F]/55"
                  style={{ left: `${tick}%` }}
                />
              ))}
            </div>

            {/* Desktop Staggered Milestones */}
            <div className="relative mt-3 hidden h-12 md:block">
              {SCALE_MILESTONES.map((stage) => {
                const reached = animatedPercent >= stage.percent;
                const isRightEdge = stage.percent === 100;
                const isLeftEdge = stage.percent === 5;
                const isRow2 = stage.row === 2;

                return (
                  <div
                    key={stage.percent}
                    style={{
                      ...(isRightEdge ? { right: 0 } : { left: `${stage.percent}%` }),
                      top: isRow2 ? '24px' : '0px',
                    }}
                    className={`absolute flex flex-col ${
                      isRightEdge
                        ? 'items-end text-right'
                        : isLeftEdge
                          ? 'items-start text-left'
                          : '-translate-x-1/2 items-center text-center'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-[1px] ${
                          reached
                            ? 'bg-[#00F5A0]'
                            : 'border border-white/30 bg-transparent'
                        }`}
                      />
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          reached ? 'text-[#00F5A0]' : 'text-slate-400'
                        }`}
                      >
                        {stage.percent}%
                      </span>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap ${
                          reached ? 'text-slate-100' : 'text-slate-400'
                        }`}
                      >
                        {stage.label}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap tabular-nums">
                        {stage.locSub}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile Milestones */}
            <div className="mt-4 grid grid-cols-2 gap-3 md:hidden">
              {SCALE_MILESTONES.map((stage) => {
                const reached = animatedPercent >= stage.percent;
                return (
                  <div
                    key={stage.percent}
                    className="border-t border-white/[0.07] pt-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-[1px] ${
                          reached
                            ? 'bg-[#00F5A0]'
                            : 'border border-white/30 bg-transparent'
                        }`}
                      />
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          reached ? 'text-[#00F5A0]' : 'text-slate-400'
                        }`}
                      >
                        {stage.percent}%
                      </span>
                      <span className="text-xs font-medium text-slate-200">
                        {stage.label}
                      </span>
                    </div>
                    <div className="mt-0.5 pl-3 font-mono text-[11px] text-slate-500 tabular-nums">
                      {stage.locSub}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Far Right Side: Overall Lines Deleted */}
          <div className="order-3 text-right lg:w-40 lg:shrink-0">
            <div className="inline-flex items-center justify-end gap-1.5 text-xs font-medium text-slate-400">
              <Minus className="h-3.5 w-3.5 text-[#FB7185]" />
              <span>Lines Deleted</span>
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-[#FB7185] tabular-nums sm:text-[28px]">
              -{animatedDeleted.toLocaleString('en-US')}
            </div>
          </div>
        </div>

        {/* Minimal Action Row */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={liveDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-[8px] bg-white px-4 py-1.5 text-xs font-semibold text-[#07090F] transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-[#07090F]" />
              <span>Play Live Build</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {selectedDateKey && (
              <button
                type="button"
                onClick={onResetToLatest}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.09] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset to Latest</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500">
            Click any calendar day below to inspect historical progress
          </span>
        </div>

        {/* Minimal Codebase Split */}
        <div className="mt-6 border-t border-white/[0.07] pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-sm font-semibold text-slate-200">
                Codebase Breakdown
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {modules.length} folders
              </span>
            </div>

            {selectedModule && (
              <button
                type="button"
                onClick={() => onSelectModule(null)}
                className="text-xs font-medium text-[#38BDF8] hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          {modules.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-500">
              No source files existed on this date.
            </div>
          ) : (
            <>
              <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-[5px] bg-white/[0.05] p-0.5">
                {modules.map((mod) => {
                  const isSelected = selectedModule === mod.id;
                  const isDimmed = selectedModule !== null && !isSelected;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(isSelected ? null : mod.id)}
                      title={`${mod.label}: ${mod.linesOfCode.toLocaleString('en-US')} lines (${mod.sharePercent.toFixed(3)}%)`}
                      style={{
                        width: `${Math.max(1.5, mod.sharePercent)}%`,
                        backgroundColor: mod.colorHex,
                      }}
                      className={`h-full rounded-[2px] transition-opacity ${
                        isDimmed ? 'opacity-25 hover:opacity-75' : 'opacity-100'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2.5 lg:grid-cols-4">
                {modules.map((mod) => {
                  const isSelected = selectedModule === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectModule(isSelected ? null : mod.id)}
                      className={`flex items-center justify-between gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? 'bg-white/[0.08] text-white'
                          : 'text-slate-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-xs font-medium truncate">
                        <span
                          className="h-2 w-2 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: mod.colorHex }}
                        />
                        <span className="truncate">{mod.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {mod.linesOfCode.toLocaleString('en-US')} ({mod.sharePercent.toFixed(3)}%)
                      </span>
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
