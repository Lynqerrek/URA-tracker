import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { CommitItem, ModuleGroup } from '../types/tracker';

type HeatmapColorMode = 'green' | 'module' | 'repo';

interface ContributionHeatmapProps {
  commits: CommitItem[];
  modules: ModuleGroup[];
  selectedDateKey: string | null;
  onSelectDate: (dateKey: string | null) => void;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const AVAILABLE_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020];

interface DayCell {
  dateKey: string;
  count: number;
  commits: CommitItem[];
}

interface WeekColumn {
  weekIndex: number;
  monthLabel: string | null;
  days: (DayCell | null)[];
}

function getGreenIntensity(count: number): string {
  if (count >= 10) return '#00F5A0';
  if (count >= 5) return '#10B981';
  if (count >= 2) return '#059669';
  if (count >= 1) return '#065F46';
  return '#1A2333';
}

export function ContributionHeatmap({
  commits,
  modules,
  selectedDateKey,
  onSelectDate,
}: ContributionHeatmapProps) {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [colorMode, setColorMode] = useState<HeatmapColorMode>('green');

  const moduleMap = useMemo(() => {
    const map = new Map<string, ModuleGroup>();
    for (const m of modules) {
      map.set(m.id, m);
    }
    return map;
  }, [modules]);

  const commitsByDate = useMemo(() => {
    const map = new Map<string, CommitItem[]>();
    for (const c of commits) {
      const list = map.get(c.dateKey) ?? [];
      list.push(c);
      map.set(c.dateKey, list);
    }
    return map;
  }, [commits]);

  const yearContributionCount = useMemo(() => {
    const prefix = `${selectedYear}-`;
    return commits.filter((c) => c.dateKey.startsWith(prefix)).length;
  }, [commits, selectedYear]);

  const weeks = useMemo(() => {
    const cols: WeekColumn[] = [];
    const startDate = new Date(Date.UTC(selectedYear, 0, 1));
    const endDate = new Date(Date.UTC(selectedYear, 11, 31));

    const startSunday = new Date(startDate);
    startSunday.setUTCDate(startDate.getUTCDate() - startDate.getUTCDay());

    const cur = new Date(startSunday);
    let weekIdx = 0;
    let lastLabeledMonth = -1;
    let lastLabelCol = -4;

    while (cur <= endDate && weekIdx < 54) {
      const days: (DayCell | null)[] = [];
      let weekFirstValidMonth = -1;

      for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
        const y = cur.getUTCFullYear();
        const m = cur.getUTCMonth();
        const d = cur.getUTCDate();
        const dateKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

        if (y === selectedYear) {
          if (weekFirstValidMonth === -1) {
            weekFirstValidMonth = m;
          }
          const dayCommits = commitsByDate.get(dateKey) ?? [];
          days.push({
            dateKey,
            count: dayCommits.length,
            commits: dayCommits,
          });
        } else {
          days.push(null);
        }
        cur.setUTCDate(cur.getUTCDate() + 1);
      }

      let monthLabel: string | null = null;
      if (
        weekFirstValidMonth !== -1 &&
        weekFirstValidMonth !== lastLabeledMonth &&
        weekIdx - lastLabelCol >= 3
      ) {
        monthLabel = MONTH_NAMES[weekFirstValidMonth];
        lastLabeledMonth = weekFirstValidMonth;
        lastLabelCol = weekIdx;
      }

      cols.push({ weekIndex: weekIdx, monthLabel, days });
      weekIdx += 1;
    }

    return cols;
  }, [selectedYear, commitsByDate]);

  const getCommitColor = (dayCommits: CommitItem[]): string => {
    if (dayCommits.length === 0) return '#1A2333';
    if (colorMode === 'green') {
      return getGreenIntensity(dayCommits.length);
    }
    if (colorMode === 'repo') {
      const hasGratest = dayCommits.some((c) => c.repo === 'gratest');
      const hasUra = dayCommits.some((c) => c.repo === 'ura');
      if (hasGratest && hasUra) return '#00F5A0';
      return hasGratest ? '#00D2FF' : '#818CF8';
    }
    return moduleMap.get(dayCommits[0].moduleId)?.colorHex ?? '#00F5A0';
  };

  const inspectedDate =
    selectedDateKey ?? (commits[0]?.dateKey || '2026-12-10');
  const activeDayCommits = commitsByDate.get(inspectedDate) ?? [];

  return (
    <section id="activity" className="scroll-mt-20">
      <div className="rounded-2xl border border-slate-800/90 bg-[#0d121d] p-6 shadow-2xl sm:p-8">
        {/* Top Row matching Screenshot 1 */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl tabular-nums">
              {yearContributionCount} contributions
            </h2>
            <span className="font-display text-lg text-slate-500">
              in {selectedYear}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1 rounded-lg bg-[#141b2a] p-1 text-xs">
              {(
                [
                  { id: 'green', label: 'Intensity' },
                  { id: 'module', label: 'By Folder' },
                  { id: 'repo', label: 'By Repo' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setColorMode(mode.id)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                    colorMode === mode.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800/80 bg-[#141b2a] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>LESS</span>
              <span className="h-3 w-3 rounded-[2px] bg-[#1A2333]" />
              <span className="h-3 w-3 rounded-[2px] bg-[#065F46]" />
              <span className="h-3 w-3 rounded-[2px] bg-[#10B981]" />
              <span className="h-3 w-3 rounded-[2px] bg-[#00F5A0]" />
              <span>MORE</span>
            </div>
          </div>
        </div>

        {/* Aligned 53-Column Matrix */}
        <div className="mt-6 overflow-x-auto pb-2">
          <div className="inline-block min-w-full">
            <div className="mb-2 flex gap-[3px]">
              {weeks.map((week) => (
                <div
                  key={`mh-${week.weekIndex}`}
                  className="w-[13px] shrink-0 overflow-visible font-mono text-[11px] text-slate-500"
                >
                  {week.monthLabel ? (
                    <span className="whitespace-nowrap">{week.monthLabel}</span>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="flex gap-[3px]">
              {weeks.map((week) => (
                <div
                  key={week.weekIndex}
                  className="flex w-[13px] shrink-0 flex-col gap-[3px]"
                >
                  {week.days.map((day, dayIdx) => {
                    if (!day) {
                      return (
                        <div
                          key={`empty-${week.weekIndex}-${dayIdx}`}
                          className="h-[13px] w-[13px]"
                        />
                      );
                    }

                    const isSelected = selectedDateKey === day.dateKey;
                    const color = getCommitColor(day.commits);

                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() =>
                          onSelectDate(isSelected ? null : day.dateKey)
                        }
                        title={`${day.dateKey}: ${day.count} ${day.count === 1 ? 'commit' : 'commits'} (click to view progress on this date)`}
                        style={{ backgroundColor: color }}
                        className={`h-[13px] w-[13px] rounded-[3px] transition-transform hover:scale-125 focus-visible:outline-1 focus-visible:outline-cyan-400 ${
                          isSelected
                            ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0d121d]'
                            : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Color Legend for Module / Repo modes */}
        {colorMode === 'module' && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
            {modules.map((m) => (
              <div key={m.id} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-[2px]"
                  style={{ backgroundColor: m.colorHex }}
                />
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        )}

        {colorMode === 'repo' && (
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#818CF8]" />
              <span>URA-Unauthorized-Rooftop-Access</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#00D2FF]" />
              <span>gratest</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#00F5A0]" />
              <span>Both Repos</span>
            </div>
          </div>
        )}

        {/* Bottom Year Selector Strip matching Screenshot 1 */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5 border-t border-slate-800/80 pt-5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#141b2a] p-1">
            {AVAILABLE_YEARS.map((year) => {
              const isActive = selectedYear === year;
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => setSelectedYear(year)}
                  className={`min-h-[34px] rounded-lg px-4 py-1 font-display text-sm font-bold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {year}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Inspector */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#111726]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-white">
                {new Date(inspectedDate).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-xs font-semibold text-[#00F5A0] tabular-nums">
                {activeDayCommits.length}{' '}
                {activeDayCommits.length === 1 ? 'commit' : 'commits'}
              </span>
            </div>

            {selectedDateKey && (
              <button
                type="button"
                onClick={() => onSelectDate(null)}
                className="font-mono text-[11px] text-cyan-400 hover:underline"
              >
                Clear date selection
              </button>
            )}
          </div>

          {activeDayCommits.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No commits recorded on this date.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-800/80">
              {activeDayCommits.map((c) => {
                const mod = moduleMap.get(c.moduleId);
                return (
                  <li key={c.sha} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-xs"
                          style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-100 truncate">
                            {c.headline}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400">
                            <span>{mod?.label ?? c.moduleId}</span>
                            <span>·</span>
                            <span className="text-slate-300">
                              {c.repo === 'ura' ? 'URA' : 'gratest'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={c.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 hover:text-[#00F5A0] shrink-0"
                      >
                        <span>{c.shortSha}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
