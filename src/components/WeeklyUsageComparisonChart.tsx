import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { BarChart3, TrendingUp, TrendingDown, Minus, ArrowLeft } from 'lucide-react';
import { Prompt } from '../types';
import { Language } from '../i18n';

interface Props {
  prompts: Prompt[];
  language?: Language;
  powerSaveMode?: boolean;
  onNavigateToLibrary?: () => void;
}

interface DayComparisonPoint {
  dayIndex: number;
  label: string;
  fullLabel: string;
  thisWeek: number;
  lastWeek: number;
  isToday: boolean;
}

const HE_DAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const HE_DAY_FULL = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
const EN_DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export const WeeklyUsageComparisonChart: React.FC<Props> = ({
  prompts,
  language = 'he',
  powerSaveMode = false,
  onNavigateToLibrary,
}) => {
  const isHe = language !== 'en';

  const { chartData, thisWeekTotal, lastWeekTotal, deltaPct, peakDay } = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayDayOfWeek = todayStart.getDay(); // 0 (Sun) .. 6 (Sat)

    // Current week starts on Sunday 00:00:00 local time
    const thisWeekStart = new Date(todayStart);
    thisWeekStart.setDate(todayStart.getDate() - todayDayOfWeek);

    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(thisWeekStart.getDate() - 7);

    const nextWeekStart = new Date(thisWeekStart);
    nextWeekStart.setDate(thisWeekStart.getDate() + 7);

    const thisWeekCounts = [0, 0, 0, 0, 0, 0, 0];
    const lastWeekCounts = [0, 0, 0, 0, 0, 0, 0];

    const recordTimestamp = (iso: string) => {
      const ts = new Date(iso);
      if (Number.isNaN(ts.getTime())) return;
      if (ts >= thisWeekStart && ts < nextWeekStart) {
        thisWeekCounts[ts.getDay()] += 1;
      } else if (ts >= lastWeekStart && ts < thisWeekStart) {
        lastWeekCounts[ts.getDay()] += 1;
      }
    };

    prompts.forEach((p) => {
      if (Array.isArray(p.usageHistory) && p.usageHistory.length > 0) {
        p.usageHistory.forEach(recordTimestamp);
      } else if (p.lastUsedAt) {
        // Fallback when only lastUsedAt exists on older prompts
        recordTimestamp(p.lastUsedAt);
      }
    });

    const data: DayComparisonPoint[] = Array.from({ length: 7 }, (_, dayIndex) => ({
      dayIndex,
      label: isHe ? HE_DAY_SHORT[dayIndex] : EN_DAY_SHORT[dayIndex],
      fullLabel: isHe ? HE_DAY_FULL[dayIndex] : EN_DAY_FULL[dayIndex],
      thisWeek: thisWeekCounts[dayIndex],
      lastWeek: lastWeekCounts[dayIndex],
      isToday: dayIndex === todayDayOfWeek,
    }));

    const thisTotal = thisWeekCounts.reduce((acc, n) => acc + n, 0);
    const lastTotal = lastWeekCounts.reduce((acc, n) => acc + n, 0);

    let pct: number | null = null;
    if (lastTotal > 0) {
      pct = Math.round(((thisTotal - lastTotal) / lastTotal) * 100);
    } else if (thisTotal > 0) {
      pct = 100;
    }

    const peak = data.reduce<DayComparisonPoint | null>((best, curr) => {
      if (curr.thisWeek === 0) return best;
      if (!best || curr.thisWeek > best.thisWeek) return curr;
      return best;
    }, null);

    return {
      chartData: data,
      thisWeekTotal: thisTotal,
      lastWeekTotal: lastTotal,
      deltaPct: pct,
      peakDay: peak,
    };
  }, [prompts, isHe]);

  const hasAnyData = thisWeekTotal > 0 || lastWeekTotal > 0;
  const deltaPositive = deltaPct !== null && deltaPct > 0;
  const deltaNegative = deltaPct !== null && deltaPct < 0;

  return (
    <section
      className="bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm"
      dir={isHe ? 'rtl' : 'ltr'}
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                {isHe ? 'שימוש בפרומפטים: השבוע לעומת שבוע שעבר' : 'Prompt Usage: This Week vs. Last Week'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHe
                  ? 'השוואה יומית (א׳–ש׳) של כמות ההרצות וההעתקות של פרומפטים בין השבוע הנוכחי לשבוע הקודם'
                  : 'Daily comparison (Sun–Sat) of prompt executions and copies between the current week and previous week'}
              </p>
            </div>
          </div>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="flex items-center gap-5 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0 self-start sm:self-center">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-xs bg-indigo-600 dark:bg-indigo-500" />
            <span>{isHe ? 'השבוע הנוכחי' : 'This week'}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-xs bg-slate-300 dark:bg-slate-600" />
            <span>{isHe ? 'שבוע שעבר' : 'Last week'}</span>
          </span>
        </div>
      </div>

      {/* Quantitative Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-100 dark:border-white/10">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isHe ? 'סה״כ השבוע' : 'This week total'}
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
            {thisWeekTotal}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isHe ? 'סה״כ שבוע שעבר' : 'Last week total'}
          </div>
          <div className="text-2xl font-black text-slate-700 dark:text-slate-200 tabular-nums mt-0.5">
            {lastWeekTotal}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isHe ? 'שינוי שבועי' : 'Week-over-week'}
          </div>
          <div
            className={`text-xl font-black tabular-nums mt-0.5 inline-flex items-center gap-1 ${
              deltaPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : deltaNegative
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {deltaPositive ? (
              <TrendingUp className="w-4 h-4 shrink-0" />
            ) : deltaNegative ? (
              <TrendingDown className="w-4 h-4 shrink-0" />
            ) : (
              <Minus className="w-4 h-4 shrink-0" />
            )}
            <span>
              {deltaPct === null
                ? '0%'
                : `${deltaPct > 0 ? '+' : ''}${deltaPct}%`}
            </span>
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isHe ? 'יום שיא השבוע' : 'Peak day this week'}
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1 truncate tabular-nums">
            {peakDay
              ? `${peakDay.fullLabel} (${peakDay.thisWeek})`
              : isHe
                ? 'טרם נרשם'
                : 'None yet'}
          </div>
        </div>
      </div>

      {/* Grouped Bar Chart or Empty State */}
      {!hasAnyData ? (
        <div className="mt-5 py-10 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] text-center flex flex-col items-center justify-center gap-2">
          <BarChart3 className="w-8 h-8 text-slate-400 opacity-60" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {isHe ? 'עדיין לא נרשמו שימושים בשבועיים האחרונים' : 'No prompt usage recorded in the past two weeks'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            {isHe
              ? 'העתק או הרץ פרומפטים מהספרייה כדי לראות כאן השוואה שבועית בזמן אמת.'
              : 'Copy or run prompts from your library to populate the weekly comparison chart.'}
          </p>
          {onNavigateToLibrary && (
            <button
              type="button"
              onClick={onNavigateToLibrary}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              <span>{isHe ? 'פתח את הספרייה' : 'Open Library'}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="h-64 w-full mt-5" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
              barGap={6}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#94a3b8"
                opacity={0.18}
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: '#64748b', fontWeight: 600 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0].payload as DayComparisonPoint;
                  const diff = point.thisWeek - point.lastWeek;
                  return (
                    <div
                      dir={isHe ? 'rtl' : 'ltr'}
                      className="bg-slate-900 dark:bg-black text-white px-3.5 py-2.5 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1.5 min-w-[160px]"
                    >
                      <div className="font-bold text-slate-100 border-b border-white/10 pb-1 flex items-center justify-between gap-2">
                        <span>{point.fullLabel}</span>
                        {point.isToday && (
                          <span className="text-[10px] font-semibold text-indigo-300">
                            {isHe ? 'היום' : 'Today'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-4 tabular-nums">
                        <span className="text-indigo-300">{isHe ? 'השבוע:' : 'This week:'}</span>
                        <strong className="font-mono text-white">{point.thisWeek}</strong>
                      </div>
                      <div className="flex items-center justify-between gap-4 tabular-nums">
                        <span className="text-slate-400">{isHe ? 'שבוע שעבר:' : 'Last week:'}</span>
                        <strong className="font-mono text-slate-200">{point.lastWeek}</strong>
                      </div>
                      <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-4 tabular-nums text-[11px]">
                        <span className="text-slate-400">{isHe ? 'פער:' : 'Diff:'}</span>
                        <span
                          className={
                            diff > 0
                              ? 'text-emerald-400 font-bold'
                              : diff < 0
                                ? 'text-rose-400 font-bold'
                                : 'text-slate-400'
                          }
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="lastWeek"
                name={isHe ? 'שבוע שעבר' : 'Last week'}
                fill="#94a3b8"
                radius={[5, 5, 0, 0]}
                maxBarSize={24}
                isAnimationActive={!powerSaveMode}
              />
              <Bar
                dataKey="thisWeek"
                name={isHe ? 'השבוע הנוכחי' : 'This week'}
                fill="#4f46e5"
                radius={[5, 5, 0, 0]}
                maxBarSize={24}
                isAnimationActive={!powerSaveMode}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
