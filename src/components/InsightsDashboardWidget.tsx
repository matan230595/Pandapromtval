import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Layers,
  Tag,
  TrendingUp,
  ArrowUpRight,
  Star,
  BarChart2,
} from 'lucide-react';
import { Prompt, PlatformConfig, Folder, Category } from '../types';
import { Language } from '../i18n';

export interface InsightsDashboardWidgetProps {
  prompts: Prompt[];
  platforms: Record<string, PlatformConfig>;
  folders: Folder[];
  categories?: Category[];
  language?: Language;
  powerSaveMode?: boolean;
  onSelectPrompt?: (promptId: string) => void;
  onOpenFullInsights?: () => void;
  compact?: boolean;
}

const CATEGORY_PALETTE = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#f97316',
  '#14b8a6',
];

const PLATFORM_COLORS: Record<string, string> = {
  ChatGPT: '#10a37f',
  Claude: '#d97706',
  Gemini: '#2563eb',
  Midjourney: '#a855f7',
  Universal: '#6366f1',
  DALL_E: '#ec4899',
  Perplexity: '#06b6d4',
};

const cleanCategoryLabel = (raw: string) => raw.replace(/\s*\([^)]*\)/, '').trim();

export const InsightsDashboardWidget: React.FC<InsightsDashboardWidgetProps> = ({
  prompts,
  platforms,
  folders,
  categories = [],
  language = 'he',
  powerSaveMode = false,
  onSelectPrompt,
  onOpenFullInsights,
  compact = false,
}) => {
  const isHe = language !== 'en';
  const [metricMode, setMetricMode] = useState<'usage' | 'count'>('usage');

  const totalUses = useMemo(
    () => prompts.reduce((sum, p) => sum + (p.useCount || 0), 0),
    [prompts]
  );

  // If the workspace has 0 tracked runs yet, automatically show count when in 'usage' fallback so charts are never empty
  const effectiveMetric: 'usage' | 'count' =
    metricMode === 'usage' && totalUses === 0 ? 'count' : metricMode;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color: string; uses: number; count: number }
    >();

    prompts.forEach((p) => {
      const promptUses = p.useCount || 0;
      const catList =
        p.categories && p.categories.length > 0
          ? p.categories
          : p.topic
            ? [p.topic]
            : [
                folders.find((f) => f.id === p.folder)?.name ||
                  (isHe ? 'כללי' : 'General'),
              ];

      catList.forEach((catKey) => {
        const matched = categories.find(
          (c) => c.id === catKey || c.name === catKey
        );
        const id = matched?.id || catKey;
        const name = cleanCategoryLabel(matched?.name || catKey);
        const existing = map.get(id);
        if (existing) {
          existing.uses += promptUses;
          existing.count += 1;
        } else {
          const color =
            matched?.color ||
            CATEGORY_PALETTE[map.size % CATEGORY_PALETTE.length];
          map.set(id, {
            id,
            name,
            color,
            uses: promptUses,
            count: 1,
          });
        }
      });
    });

    const items = Array.from(map.values())
      .map((item) => ({
        ...item,
        value: effectiveMetric === 'usage' ? item.uses : item.count,
      }))
      .sort((a, b) => b.value - a.value || b.count - a.count)
      .slice(0, compact ? 6 : 8);

    const sumVal = items.reduce((acc, i) => acc + i.value, 0) || 1;
    return items.map((item) => ({
      ...item,
      share: Math.round((item.value / sumVal) * 100),
    }));
  }, [prompts, categories, folders, effectiveMetric, compact, isHe]);

  const platformBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color: string; uses: number; count: number }
    >();

    prompts.forEach((p) => {
      const platKey = p.platform || 'Universal';
      const displayName = platforms[platKey]?.name || platKey;
      const color =
        PLATFORM_COLORS[platKey] ||
        CATEGORY_PALETTE[map.size % CATEGORY_PALETTE.length];
      const existing = map.get(platKey);
      if (existing) {
        existing.uses += p.useCount || 0;
        existing.count += 1;
      } else {
        map.set(platKey, {
          id: platKey,
          name: displayName,
          color,
          uses: p.useCount || 0,
          count: 1,
        });
      }
    });

    const items = Array.from(map.values())
      .map((item) => ({
        ...item,
        value: effectiveMetric === 'usage' ? item.uses : item.count,
      }))
      .sort((a, b) => b.value - a.value || b.count - a.count);

    const sumVal = items.reduce((acc, i) => acc + i.value, 0) || 1;
    return items.map((item) => ({
      ...item,
      share: Math.round((item.value / sumVal) * 100),
    }));
  }, [prompts, platforms, effectiveMetric]);

  const topValuablePrompts = useMemo(() => {
    return [...prompts]
      .sort((a, b) => {
        const scoreA = (a.useCount || 0) * 3 + (a.favorite ? 5 : 0);
        const scoreB = (b.useCount || 0) * 3 + (b.favorite ? 5 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 3);
  }, [prompts]);

  const topCategory = categoryBreakdown[0];
  const topPlatform = platformBreakdown[0];
  const centerTotal =
    effectiveMetric === 'usage' ? totalUses : prompts.length;

  return (
    <section
      className="rounded-3xl bg-white dark:bg-[#151515] border border-slate-200/80 dark:border-white/10 shadow-xs overflow-hidden"
      dir={isHe ? 'rtl' : 'ltr'}
    >
      {/* Widget Header */}
      <div className="px-5 py-4 sm:px-6 border-b border-slate-100 dark:border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shrink-0">
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                {isHe
                  ? 'תובנות שימוש: קטגוריות ופלטפורמות מובילות'
                  : 'Insights Widget: Most Used Categories & Platforms'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe
                ? 'זהה אילו קטגוריות ומודלי AI מניבים עבורך את הערך הגבוה ביותר בספרייה'
                : 'Spot which prompt categories and AI platforms drive the most value across your vault'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Segmented Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
            <button
              type="button"
              onClick={() => setMetricMode('usage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                metricMode === 'usage'
                  ? 'bg-white dark:bg-[#222226] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isHe ? 'תדירות שימוש' : 'Usage Frequency'}
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                metricMode === 'count'
                  ? 'bg-white dark:bg-[#222226] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isHe ? 'כמות פרומפטים' : 'Prompt Count'}
            </button>
          </div>

          {onOpenFullInsights && (
            <button
              type="button"
              onClick={onOpenFullInsights}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
            >
              <span>{isHe ? 'לדשבורד המלא' : 'Full Insights'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary Callout Strip */}
      {prompts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-100 dark:divide-white/5 bg-slate-50/60 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/5 text-xs">
          <div className="px-5 py-3 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              {isHe ? 'קטגוריה מובילה' : 'Top Category'}
            </span>
            <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
              {topCategory && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: topCategory.color }}
                />
              )}
              <span className="truncate">{topCategory?.name || '—'}</span>
              {topCategory && (
                <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                  ({topCategory.share}%)
                </span>
              )}
            </span>
          </div>

          <div className="px-5 py-3 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              {isHe ? 'פלטפורמה מובילה' : 'Top Platform'}
            </span>
            <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
              {topPlatform && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: topPlatform.color }}
                />
              )}
              <span className="truncate">{topPlatform?.name || '—'}</span>
              {topPlatform && (
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ({topPlatform.share}%)
                </span>
              )}
            </span>
          </div>

          <div className="px-5 py-3 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              {effectiveMetric === 'usage'
                ? isHe
                  ? 'סה״כ הרצות מתועדות'
                  : 'Total Tracked Runs'
                : isHe
                  ? 'סה״כ פרומפטים מנותחים'
                  : 'Total Analyzed Prompts'}
            </span>
            <span className="font-mono font-extrabold text-slate-900 dark:text-white tabular-nums">
              {centerTotal.toLocaleString()}
            </span>
          </div>
        </div>
      )}

      {/* Dual Recharts Breakdown */}
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 1. Categories Frequency Bar Chart */}
        <div className="lg:col-span-7 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHe
                  ? 'קטגוריות בשימוש הגבוה ביותר'
                  : 'Most Frequently Used Categories'}
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              {effectiveMetric === 'usage'
                ? isHe
                  ? 'לפי מספר הרצות'
                  : 'By total runs'
                : isHe
                  ? 'לפי מספר פרומפטים'
                  : 'By prompt count'}
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="h-60 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-xs text-slate-400">
              {isHe
                ? 'הוסף או הרץ פרומפטים כדי לראות פילוח קטגוריות'
                : 'Create or run prompts to see category breakdown'}
            </div>
          ) : (
            <div className="h-64 w-full min-h-0" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="rgba(148, 163, 184, 0.16)"
                  />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    width={108}
                    tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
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
                    formatter={(_val: any, _name: any, item: any) => {
                      const payload = item?.payload;
                      if (!payload) return [_val, ''];
                      return [
                        isHe
                          ? `${payload.uses} הרצות · ${payload.count} פרומפטים (${payload.share}%)`
                          : `${payload.uses} runs · ${payload.count} prompts (${payload.share}%)`,
                        payload.name,
                      ];
                    }}
                  />
                  <Bar
                    dataKey="value"
                    radius={[0, 7, 7, 0]}
                    maxBarSize={24}
                    isAnimationActive={!powerSaveMode}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={`cat-bar-${entry.id}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. Platforms Frequency Donut Chart + Breakdown List */}
        <div className="lg:col-span-5 flex flex-col min-w-0 lg:border-s border-slate-100 dark:border-white/5 lg:ps-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHe
                  ? 'פלטפורמות AI מובילות'
                  : 'Most Frequently Used Platforms'}
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              {platformBreakdown.length}{' '}
              {isHe ? 'פלטפורמות' : 'platforms'}
            </span>
          </div>

          {platformBreakdown.length === 0 ? (
            <div className="h-60 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-xs text-slate-400">
              {isHe ? 'אין נתוני פלטפורמות עדיין' : 'No platform data yet'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 items-center gap-4 flex-1">
              <div className="relative h-48 w-full min-h-0" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={platformBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="transparent"
                      cornerRadius={5}
                      isAnimationActive={!powerSaveMode}
                    >
                      {platformBreakdown.map((entry) => (
                        <Cell key={`plat-pie-${entry.id}`} fill={entry.color} />
                      ))}
                    </Pie>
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
                      formatter={(_val: any, _name: any, item: any) => {
                        const payload = item?.payload;
                        if (!payload) return [_val, ''];
                        return [
                          isHe
                            ? `${payload.uses} הרצות · ${payload.count} פרומפטים (${payload.share}%)`
                            : `${payload.uses} runs · ${payload.count} prompts (${payload.share}%)`,
                          payload.name,
                        ];
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-slate-900 dark:text-white tabular-nums leading-none">
                    {centerTotal}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 mt-1">
                    {effectiveMetric === 'usage'
                      ? isHe
                        ? 'הרצות'
                        : 'runs'
                      : isHe
                        ? 'פרומפטים'
                        : 'prompts'}
                  </span>
                </div>
              </div>

              {/* Crisp Tabular Legend */}
              <div className="space-y-2">
                {platformBreakdown.slice(0, 6).map((plat) => (
                  <div
                    key={plat.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100/80 dark:border-white/5 last:border-b-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: plat.color }}
                      />
                      <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                        {plat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {effectiveMetric === 'usage' ? plat.uses : plat.count}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 w-8 text-end">
                        {plat.share}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* High-Value Prompts Spotlight */}
      {topValuablePrompts.length > 0 && (
        <div className="px-5 py-4 sm:px-6 border-t border-slate-100 dark:border-white/5 bg-slate-50/40 dark:bg-white/[0.015]">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
              <span>
                {isHe
                  ? 'הפרומפטים בעלי הערך הגבוה ביותר שלך'
                  : 'Your Highest-Value Prompts'}
              </span>
            </div>
            {metricMode === 'usage' && totalUses === 0 && (
              <span className="text-[11px] text-slate-400">
                {isHe
                  ? 'מציג לפי כמות עד שיתועדו הרצות'
                  : 'Showing prompt count until runs are recorded'}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {topValuablePrompts.map((p, idx) => {
              const platName = platforms[p.platform]?.name || p.platform || 'Universal';
              const primaryCatId = p.categories?.[0];
              const primaryCat = categories.find(
                (c) => c.id === primaryCatId || c.name === primaryCatId
              );
              const catLabel = primaryCat
                ? cleanCategoryLabel(primaryCat.name)
                : p.topic || (isHe ? 'כללי' : 'General');

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPrompt?.(p.id)}
                  className="text-start p-3 rounded-2xl bg-white dark:bg-[#1a1a1d] border border-slate-200/70 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-500/60 transition-colors flex items-center justify-between gap-2.5 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-bold text-slate-400 tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {p.title}
                      </span>
                      {p.favorite && (
                        <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {platName} · {catLabel}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                    {p.useCount || 0} {isHe ? 'הרצות' : 'runs'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
