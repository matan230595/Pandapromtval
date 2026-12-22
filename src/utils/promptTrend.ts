import { Prompt } from '../types';

export type TrendDirection = 'up' | 'down' | 'flat';

export interface PromptUsageTrend {
  /** Daily usage counts for the last 7 days, oldest (day -6) to newest (today). */
  dailyPoints: number[];
  /** Total uses during the last 7 days. */
  recent7d: number;
  /** Total uses during the previous 7-day window (days -13..-7). */
  previous7d: number;
  /** Directional trend based on recent activity. */
  direction: TrendDirection;
  /** Percentage delta vs previous period when computable, otherwise null. */
  deltaPercent: number | null;
  /** Human-readable Hebrew summary for tooltips and screen readers. */
  summary: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Computes a 7-day daily usage series and trend direction for a single prompt
 * from its `usageHistory` timestamps (with a clean fallback to `lastUsedAt` / `useCount`).
 */
export function computePromptUsageTrend(prompt: Prompt, nowMs: number = Date.now()): PromptUsageTrend {
  const todayStart = startOfLocalDay(new Date(nowMs));
  const dailyPoints = [0, 0, 0, 0, 0, 0, 0];
  let previous7d = 0;

  const rawHistory = Array.isArray(prompt.usageHistory) ? prompt.usageHistory : [];
  let validTimestampCount = 0;

  for (const iso of rawHistory) {
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) continue;
    validTimestampCount += 1;
    const eventDayStart = startOfLocalDay(new Date(ts));
    const daysAgo = Math.floor((todayStart - eventDayStart) / MS_PER_DAY);
    if (daysAgo >= 0 && daysAgo < 7) {
      dailyPoints[6 - daysAgo] += 1;
    } else if (daysAgo >= 7 && daysAgo < 14) {
      previous7d += 1;
    }
  }

  // Fallback for older prompts that recorded `lastUsedAt` / `useCount` before `usageHistory` existed
  if (validTimestampCount === 0 && (prompt.useCount || 0) > 0 && prompt.lastUsedAt) {
    const ts = Date.parse(prompt.lastUsedAt);
    if (!Number.isNaN(ts)) {
      const eventDayStart = startOfLocalDay(new Date(ts));
      const daysAgo = Math.floor((todayStart - eventDayStart) / MS_PER_DAY);
      if (daysAgo >= 0 && daysAgo < 7) {
        dailyPoints[6 - daysAgo] += 1;
      } else if (daysAgo >= 7 && daysAgo < 14) {
        previous7d += 1;
      }
    }
  }

  const recent7d = dailyPoints.reduce((acc, v) => acc + v, 0);

  let direction: TrendDirection = 'flat';
  let deltaPercent: number | null = null;

  if (previous7d > 0) {
    const diff = recent7d - previous7d;
    deltaPercent = Math.round((diff / previous7d) * 100);
    if (diff > 0) direction = 'up';
    else if (diff < 0) direction = 'down';
    else direction = 'flat';
  } else if (recent7d > 0) {
    // Compare momentum inside the current 7-day window: last 3 days vs earlier 4 days
    const earlierHalf = dailyPoints[0] + dailyPoints[1] + dailyPoints[2] + dailyPoints[3];
    const latestHalf = dailyPoints[4] + dailyPoints[5] + dailyPoints[6];
    if (latestHalf > earlierHalf) {
      direction = 'up';
      deltaPercent = earlierHalf > 0 ? Math.round(((latestHalf - earlierHalf) / earlierHalf) * 100) : 100;
    } else if (latestHalf < earlierHalf && latestHalf === 0) {
      direction = 'down';
      deltaPercent = -100;
    } else if (latestHalf >= earlierHalf) {
      direction = 'up';
      deltaPercent = null;
    }
  }

  let summary: string;
  if (recent7d === 0 && previous7d === 0) {
    summary = 'ללא שימוש ב-14 הימים האחרונים';
  } else if (direction === 'up') {
    const deltaText = deltaPercent !== null ? ` (+${Math.abs(deltaPercent)}%)` : '';
    summary = `מגמת עלייה בשימוש: ${recent7d} שימושים ב-7 הימים האחרונים${deltaText}`;
  } else if (direction === 'down') {
    const deltaText = deltaPercent !== null ? ` (-${Math.abs(deltaPercent)}%)` : '';
    summary = `מגמת ירידה בשימוש: ${recent7d} שימושים ב-7 הימים האחרונים לעומת ${previous7d} בשבוע הקודם${deltaText}`;
  } else {
    summary = `שימוש יציב: ${recent7d} שימושים ב-7 הימים האחרונים`;
  }

  return {
    dailyPoints,
    recent7d,
    previous7d,
    direction,
    deltaPercent,
    summary,
  };
}
