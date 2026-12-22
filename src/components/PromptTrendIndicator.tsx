import React, { useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Prompt } from '../types';
import { computePromptUsageTrend } from '../utils/promptTrend';

interface PromptTrendIndicatorProps {
  prompt: Prompt;
  className?: string;
}

export const PromptTrendIndicator: React.FC<PromptTrendIndicatorProps> = ({
  prompt,
  className = '',
}) => {
  const trend = useMemo(() => computePromptUsageTrend(prompt), [
    prompt.usageHistory,
    prompt.lastUsedAt,
    prompt.useCount,
  ]);

  const width = 30;
  const height = 14;
  const padY = 2;
  const maxVal = Math.max(...trend.dailyPoints, 1);
  const hasAnyActivity = trend.recent7d > 0;

  const coords = trend.dailyPoints.map((val, index) => {
    const x = (index / (trend.dailyPoints.length - 1)) * width;
    const normalized = hasAnyActivity ? val / maxVal : 0;
    const y = height - padY - normalized * (height - padY * 2);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const polylinePoints = coords.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const areaPath = `M ${coords[0].x} ${height} L ${coords
    .map((pt) => `${pt.x} ${pt.y}`)
    .join(' L ')} L ${coords[coords.length - 1].x} ${height} Z`;

  const tone =
    trend.direction === 'up'
      ? {
          text: 'text-emerald-600 dark:text-emerald-400',
          stroke: 'stroke-emerald-500 dark:stroke-emerald-400',
          fill: 'fill-emerald-500/15 dark:fill-emerald-400/15',
          dot: 'fill-emerald-500 dark:fill-emerald-400',
        }
      : trend.direction === 'down'
        ? {
            text: 'text-rose-600 dark:text-rose-400',
            stroke: 'stroke-rose-500 dark:stroke-rose-400',
            fill: 'fill-rose-500/15 dark:fill-rose-400/15',
            dot: 'fill-rose-500 dark:fill-rose-400',
          }
        : {
            text: 'text-slate-400 dark:text-slate-500',
            stroke: 'stroke-slate-400/70 dark:stroke-slate-500/70',
            fill: 'fill-slate-400/10 dark:fill-slate-500/10',
            dot: 'fill-slate-400 dark:fill-slate-500',
          };

  const lastPt = coords[coords.length - 1];

  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums shrink-0 ${tone.text} ${className}`}
      title={trend.summary}
      aria-label={trend.summary}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible shrink-0"
        aria-hidden="true"
      >
        {hasAnyActivity && <path d={areaPath} className={tone.fill} />}
        <polyline
          fill="none"
          points={polylinePoints}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={tone.stroke}
        />
        {hasAnyActivity && (
          <circle cx={lastPt.x} cy={lastPt.y} r={1.8} className={tone.dot} />
        )}
      </svg>

      {trend.direction === 'up' ? (
        <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : trend.direction === 'down' ? (
        <TrendingDown className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <Minus className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
      )}

      <span>{trend.recent7d}</span>
    </span>
  );
};
