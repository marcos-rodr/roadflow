import type { DailyActivity } from '../types/state';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function formatDateBR(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getLastNDays(n: number): string[] {
  const today = new Date();
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    result.push(toDateKey(dt));
  }
  return result;
}

export interface HeatmapCell {
  date: string;
  inRange: boolean;
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  weekIndex: number;
}

export function buildHeatmapGrid(year: number | 'rolling'): HeatmapCell[][] {
  const today = new Date();
  let startDate: Date;
  let endDate: Date;

  if (year === 'rolling') {
    endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - 364);
  } else {
    startDate = new Date(year, 0, 1);
    endDate = new Date(year, 11, 31);
  }

  // Align start to Sunday
  const gridStart = new Date(startDate);
  gridStart.setDate(startDate.getDate() - startDate.getDay());

  const weeks: HeatmapCell[][] = [];
  const cursor = new Date(gridStart);
  let weekIdx = 0;

  while (cursor <= endDate || weekIdx < 53) {
    const week: HeatmapCell[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const key = toDateKey(cursor);
      const inRange = cursor >= startDate && cursor <= endDate;
      week.push({
        date: key,
        inRange,
        dayOfWeek: dow,
        weekIndex: weekIdx,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
    weekIdx++;
    if (cursor > endDate && weeks.length >= 52) break;
  }

  return weeks;
}

export function calculateStreaks(activity: Record<string, DailyActivity>): {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
} {
  const activeDates = Object.values(activity)
    .filter((a) => a.topicsCompleted > 0 || a.sessions > 0 || a.minutes > 0)
    .map((a) => a.date)
    .sort();

  const totalActiveDays = activeDates.length;
  if (totalActiveDays === 0) {
    return { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 };
  }

  const activeSet = new Set(activeDates);
  const todayKey = getTodayKey();
  const yesterdayKey = addDays(todayKey, -1);

  let currentStreak = 0;
  let cursor = activeSet.has(todayKey) ? todayKey : activeSet.has(yesterdayKey) ? yesterdayKey : '';
  while (cursor && activeSet.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prev = '';
  for (const d of activeDates) {
    if (!prev || addDays(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = d;
  }

  return { currentStreak, longestStreak, totalActiveDays };
}

export function daysSince(isoDate?: string): number | null {
  if (!isoDate) return null;
  const diff = Date.now() - new Date(isoDate).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}
