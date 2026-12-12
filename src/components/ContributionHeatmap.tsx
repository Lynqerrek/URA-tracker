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

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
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
  return 'rgba(255, 255, 255, 0.05)';
}

function formatInspectDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function ContributionHeatmap({
  commits,
  modules,
  selectedDateKey,
  onSelectDate,
}: ContributionHeatmapProps) {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [colorMode, setColorMode] = useState<HeatmapColorMode>('green');
  const [hoveredDay, setHoveredDay] = useState<DayCell | null>(null);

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
    if (dayCommits.length === 0) return 'rgba(255, 255, 255, 0.05)';
    if (colorMode === 'green') {
      return getGreenIntensity(dayCommits.length);
    }
    if (colorMode === 'repo') {
      const hasMain = dayCommits.some((c) => c.repo === 'main-game');
      const hasGratest = dayCommits.some((c) => c.repo === 'gratest');
      const hasUra = dayCommits.some((c) => c.repo === 'ura');
      if (hasMain) return '#00F5A0';
      if (hasGratest) return '#38BDF8';
      if (hasUra) return '#818CF8';
      return '#00F5A0';
    }
    return moduleMap.get(dayCommits[0].moduleId)?.colorHex ?? '#00F5A0';
  };

  const inspectedDate =
    selectedDateKey ?? (commits[0]?.dateKey || '2026-12-10');
  const activeDayCommits = commitsByDate.get(inspectedDate) ?? [];

  return (
    <section id="activity" className="scroll-mt-20">
      <div className="minimal-panel rounded-[14px] p-5 sm:p-7">
        {/* Top Row */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-white tabular-nums sm:text-2xl">
              {yearContributionCount} contributions
            </h2>
            <span className="font-display text-sm font-medium text-slate-400">
              in {selectedYear}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1 rounded-[8px] border border-white/[0.08] bg-white/[0.03] p-0.5 text-xs">
              {(
                [
                  { id: 'green', label: 'Intensity' },
                  { id: 'module', label: 'Folder' },
                  { id: 'repo', label: 'Repo' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setColorMode(mode.id)}
                  className={`min-h-[32px] rounded-[6px] px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                    colorMode === mode.id
                      ? 'bg-white/[0.12] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-[2px] bg-white/[0.06]" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#065F46]" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#059669]" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#10B981]" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#00F5A0]" />
              <span>More</span>
            </div>
          </div>
        </div>

        {/* Full-Width Responsive Contribution Matrix */}
        <div className="mt-5 overflow-x-auto pb-2">
          <div className="min-w-[720px]">
            <div className="flex items-start gap-2.5">
              <div className="mt-[22px] grid w-7 shrink-0 grid-rows-7 gap-[4px] font-mono text-[10px] text-slate-500">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div
                    key={i}
                    className="flex h-[14px] items-center justify-end pr-0.5 leading-none"
                  >
                    {label}
                  </div>
                ))}
              </div>

              <div className="flex-1">
                <div
                  className="mb-1.5 grid gap-[4px]"
                  style={{
                    gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
                  }}
                >
                  {weeks.map((week) => (
                    <div
                      key={`mh-${week.weekIndex}`}
                      className="overflow-visible font-mono text-[10px] text-slate-400"
                    >
                      {week.monthLabel ? (
                        <span className="whitespace-nowrap">{week.monthLabel}</span>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div
                  className="grid gap-[4px]"
                  style={{
                    gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
                  }}
                >
                  {weeks.map((week) => (
                    <div
                      key={week.weekIndex}
                      className="grid grid-rows-7 gap-[4px]"
                    >
                      {week.days.map((day, dayIdx) => {
                        if (!day) {
                          return (
                            <div
                              key={`empty-${week.weekIndex}-${dayIdx}`}
                              className="aspect-square w-full"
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
                            onMouseEnter={() => setHoveredDay(day)}
                            onMouseLeave={() => setHoveredDay(null)}
                            onFocus={() => setHoveredDay(day)}
                            onBlur={() => setHoveredDay(null)}
                            aria-label={`${day.dateKey}: ${day.count} ${day.count === 1 ? 'commit' : 'commits'}`}
                            title={`${day.dateKey}: ${day.count} ${day.count === 1 ? 'commit' : 'commits'}`}
                            style={{ backgroundColor: color }}
                            className={`aspect-square w-full rounded-[2px] transition-transform duration-150 hover:scale-125 focus-visible:outline-2 focus-visible:outline-white ${
                              isSelected
                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0D1017]'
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
          </div>
        </div>

        {/* Live Hover Readout + Mode Legend */}
        <div className="mt-2.5 flex min-h-[22px] flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-400">
            {colorMode === 'module' &&
              modules.map((m) => (
                <div key={m.id} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-[2px]"
                    style={{ backgroundColor: m.colorHex }}
                  />
                  <span>{m.label}</span>
                </div>
              ))}

            {colorMode === 'repo' && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#00F5A0]" />
                  <span className="font-medium text-slate-200">Main Game</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#38BDF8]" />
                  <span>gratest</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#818CF8]" />
                  <span>URA</span>
                </div>
              </>
            )}
          </div>

          <div className="font-mono text-xs text-slate-500 tabular-nums">
            {hoveredDay ? (
              <span className="text-slate-200">
                {formatInspectDate(hoveredDay.dateKey)} —{' '}
                <strong className="text-[#00F5A0]">
                  {hoveredDay.count} {hoveredDay.count === 1 ? 'commit' : 'commits'}
                </strong>
              </span>
            ) : (
              <span>Select a day to filter progress</span>
            )}
          </div>
        </div>

        {/* Year Switcher + Inline Day Inspector */}
        <div className="mt-5 border-t border-white/[0.07] pt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-semibold text-white">
                {formatInspectDate(inspectedDate)}
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs font-medium text-[#00F5A0] tabular-nums">
                {activeDayCommits.length}{' '}
                {activeDayCommits.length === 1 ? 'commit' : 'commits'}
              </span>
              {selectedDateKey && (
                <>
                  <span className="text-white/20" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectDate(null)}
                    className="text-xs font-medium text-[#38BDF8] hover:underline"
                  >
                    Clear date
                  </button>
                </>
              )}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 self-start rounded-[8px] border border-white/[0.08] bg-white/[0.03] p-0.5 sm:self-auto">
              {AVAILABLE_YEARS.map((year) => {
                const isActive = selectedYear === year;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setSelectedYear(year)}
                    className={`min-h-[32px] rounded-[6px] px-3 py-1 font-display text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-[#07090F]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          </div>

          {activeDayCommits.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No commits recorded on this date.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {activeDayCommits.map((c) => {
                const mod = moduleMap.get(c.moduleId);
                return (
                  <li key={c.sha} className="py-2.5 first:pt-1 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: mod?.colorHex ?? '#00F5A0' }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-snug text-slate-200">
                            {c.headline}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                            <span>{mod?.label ?? c.moduleId}</span>
                            <span aria-hidden="true">·</span>
                            <span>{c.repo === 'ura' ? 'URA' : 'gratest'}</span>
                            {(c.additions !== undefined || c.deletions !== undefined) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#00F5A0]">
                                  +{(c.additions ?? 0).toLocaleString('en-US')}
                                </span>
                                <span className="text-[#FB7185]">
                                  -{(c.deletions ?? 0).toLocaleString('en-US')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <a
                        href={c.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 transition-colors hover:text-white shrink-0"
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
