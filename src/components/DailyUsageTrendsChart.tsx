import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Calendar, TrendingUp, Flame, Activity } from 'lucide-react';
import { Prompt } from '../types';
import { Language } from '../i18n';

interface DailyUsageTrendsChartProps {
  prompts: Prompt[];
  language?: Language;
  powerSaveMode?: boolean;
}

interface DayPoint {
  dateKey: string;
  label: string;
  fullDateLabel: string;
  weekdayIndex: number;
  runs: number;
  movingAvg7d: number;
  cumulative: number;
}

const WEEKDAYS_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DailyUsageTrendsChart: React.FC<DailyUsageTrendsChartProps> = ({
  prompts,
  language = 'he',
  powerSaveMode = false,
}) => {
  const isHe = language !== 'en';
  const [viewMode, setViewMode] = useState<'daily' | 'cumulative'>('daily');

  const { dailyData, summary } = useMemo(() => {
    const days = 30;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Pre-bucket all recorded prompt activity by YYYY-MM-DD
    const countsByDate = new Map<string, number>();
    const addToDate = (isoOrDate: string | undefined, amount = 1) => {
      if (!isoOrDate) return;
      const d = new Date(isoOrDate);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      countsByDate.set(key, (countsByDate.get(key) || 0) + amount);
    };

    prompts.forEach((p) => {
      if (Array.isArray(p.usageHistory) && p.usageHistory.length > 0) {
        p.usageHistory.forEach((ts) => addToDate(ts, 1));
      } else if ((p.useCount || 0) > 0 && p.lastUsedAt) {
        addToDate(p.lastUsedAt, p.useCount);
      } else if (p.lastUsedAt) {
        addToDate(p.lastUsedAt, 1);
      }
    });

    const rawPoints: Omit<DayPoint, 'movingAvg7d' | 'cumulative'>[] = [];
    const locale = isHe ? 'he-IL' : 'en-US';

    for (let offset = days - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
      const fullDateLabel = d.toLocaleDateString(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      rawPoints.push({
        dateKey,
        label,
        fullDateLabel,
        weekdayIndex: d.getDay(),
        runs: countsByDate.get(dateKey) || 0,
      });
    }

    let runningCumulative = 0;
    const points: DayPoint[] = rawPoints.map((pt, idx) => {
      runningCumulative += pt.runs;
      const windowStart = Math.max(0, idx - 6);
      const slice = rawPoints.slice(windowStart, idx + 1);
      const avg7 =
        slice.reduce((acc, item) => acc + item.runs, 0) / slice.length;
      return {
        ...pt,
        movingAvg7d: Number(avg7.toFixed(1)),
        cumulative: runningCumulative,
      };
    });

    const totalRuns30d = runningCumulative;
    const avgPerDay = Number((totalRuns30d / days).toFixed(1));
    const activeDays = points.filter((p) => p.runs > 0).length;

    const peakDay = points.reduce(
      (best, curr) => (curr.runs > best.runs ? curr : best),
      points[0]
    );

    // Weekday pattern detection
    const weekdayTotals = Array(7).fill(0) as number[];
    points.forEach((pt) => {
      weekdayTotals[pt.weekdayIndex] += pt.runs;
    });
    const bestWeekdayIdx = weekdayTotals.reduce(
      (bestIdx, val, idx, arr) => (val > arr[bestIdx] ? idx : bestIdx),
      0
    );
    const hasWeekdaySignal = weekdayTotals[bestWeekdayIdx] > 0;

    // Last 7 days vs prior 7 days momentum
    const last7 = points.slice(-7).reduce((s, p) => s + p.runs, 0);
    const prev7 = points.slice(-14, -7).reduce((s, p) => s + p.runs, 0);
    const deltaPct =
      prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : last7 > 0 ? 100 : 0;

    return {
      dailyData: points,
      summary: {
        totalRuns30d,
        avgPerDay,
        activeDays,
        peakDay,
        topWeekday: hasWeekdaySignal
          ? (isHe ? WEEKDAYS_HE[bestWeekdayIdx] : WEEKDAYS_EN[bestWeekdayIdx])
          : '—',
        deltaPct,
      },
    };
  }, [prompts, isHe]);

  return (
    <section
      className="bg-white dark:bg-[#151515] border border-slate-200/80 dark:border-white/10 rounded-3xl shadow-xs overflow-hidden"
      dir={isHe ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <div className="px-5 py-4 sm:px-6 border-b border-slate-100 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
              {isHe
                ? 'מגמות שימוש יומיות ב-30 הימים האחרונים'
                : 'Daily Prompt Usage Trends (Last 30 Days)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe
                ? 'מעקב יומי אחר הרצות פרומפטים, ממוצע נע ל-7 ימים וזיהוי ימי השיא בעבודת ה-AI שלך'
                : 'Day-by-day prompt runs with a 7-day moving average to spot workflow rhythm and peak days'}
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'daily'
                ? 'bg-white dark:bg-[#222226] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isHe ? 'יומי + ממוצע נע' : 'Daily + 7d Avg'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cumulative')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'cumulative'
                ? 'bg-white dark:bg-[#222226] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isHe ? 'מגמה מצטברת' : 'Cumulative'}
          </button>
        </div>
      </div>

      {/* Compact KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-slate-100 dark:divide-white/5 bg-slate-50/60 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/5">
        <div className="px-5 py-3">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {isHe ? 'סה״כ ב-30 ימים' : '30-Day Runs'}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
              {summary.totalRuns30d}
            </span>
            {summary.deltaPct !== 0 && (
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  summary.deltaPct > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
                dir="ltr"
              >
                {summary.deltaPct > 0 ? `+${summary.deltaPct}%` : `${summary.deltaPct}%`} (7d)
              </span>
            )}
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {isHe ? 'ממוצע יומי' : 'Daily Average'}
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
            {summary.avgPerDay}{' '}
            <span className="text-xs font-medium text-slate-400">
              {isHe ? 'הרצות/יום' : 'runs/day'}
            </span>
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Flame className="w-3 h-3 text-amber-500" />
            <span>{isHe ? 'יום שיא' : 'Peak Day'}</span>
          </div>
          <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums mt-1 truncate">
            {summary.peakDay && summary.peakDay.runs > 0
              ? `${summary.peakDay.fullDateLabel} (${summary.peakDay.runs})`
              : isHe
                ? 'אין פעילות עדיין'
                : 'No runs yet'}
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Activity className="w-3 h-3 text-indigo-500" />
            <span>{isHe ? 'יום פעיל ביותר בשבוע' : 'Most Active Weekday'}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {summary.topWeekday}
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
              {summary.activeDays}/30 {isHe ? 'ימים' : 'days'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Recharts Canvas */}
      <div className="p-5 sm:p-6">
        <div className="h-72 w-full min-h-0" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === 'daily' ? (
              <ComposedChart
                data={dailyData}
                margin={{ top: 12, right: 12, left: -18, bottom: 2 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.16)"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  interval={4}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    fontSize: '12px',
                    textAlign: isHe ? 'right' : 'left',
                    direction: isHe ? 'rtl' : 'ltr',
                  }}
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullDateLabel || _label
                  }
                  formatter={(value: any, name: any) => {
                    if (name === 'runs') {
                      return [
                        `${value} ${isHe ? 'הרצות' : 'runs'}`,
                        isHe ? 'שימוש יומי' : 'Daily Runs',
                      ];
                    }
                    return [
                      `${value} ${isHe ? 'הרצות' : 'runs'}`,
                      isHe ? 'ממוצע נע (7 ימים)' : '7-Day Avg',
                    ];
                  }}
                />
                {summary.avgPerDay > 0 && (
                  <ReferenceLine
                    y={summary.avgPerDay}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.6}
                  />
                )}
                <Bar
                  dataKey="runs"
                  name="runs"
                  fill="#6366f1"
                  fillOpacity={0.82}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={18}
                  isAnimationActive={!powerSaveMode}
                />
                <Line
                  type="monotone"
                  dataKey="movingAvg7d"
                  name="movingAvg7d"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#0ea5e9', stroke: '#fff', strokeWidth: 2 }}
                  isAnimationActive={!powerSaveMode}
                />
              </ComposedChart>
            ) : (
              <AreaChart
                data={dailyData}
                margin={{ top: 12, right: 12, left: -18, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="cumulative30dGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.16)"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  interval={4}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    fontSize: '12px',
                    textAlign: isHe ? 'right' : 'left',
                    direction: isHe ? 'rtl' : 'ltr',
                  }}
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullDateLabel || _label
                  }
                  formatter={(value: any) => [
                    `${value} ${isHe ? 'הרצות מצטברות' : 'cumulative runs'}`,
                    isHe ? 'סה״כ מצטבר' : 'Cumulative',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  fill="url(#cumulative30dGrad)"
                  isAnimationActive={!powerSaveMode}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Clean Chart Legend Footer */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            {viewMode === 'daily' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />
                  <span>{isHe ? 'הרצות יומיות' : 'Daily Runs'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0.5 rounded-full bg-sky-500" />
                  <span>{isHe ? 'ממוצע נע ל-7 ימים' : '7-Day Moving Avg'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 border-t border-dashed border-slate-400" />
                  <span>{isHe ? 'ממוצע 30 ימים' : '30-Day Baseline'}</span>
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-sky-500" />
                <span>
                  {isHe
                    ? 'צמיחה מצטברת של שימוש בפרומפטים ב-30 הימים האחרונים'
                    : 'Cumulative prompt run growth across the last 30 days'}
                </span>
              </span>
            )}
          </div>
          {summary.totalRuns30d === 0 && (
            <span className="text-slate-400">
              {isHe
                ? 'העתק או הרץ פרומפטים בספרייה כדי למלא את מגמת 30 הימים'
                : 'Copy or run prompts to populate your 30-day workflow trend'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
