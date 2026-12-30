import type { ReadingSession } from '../types';
import { dayKey, startOfDay } from './utils';

export interface DailyReading {
  key: string;
  date: Date;
  ms: number;
  minutes: number;
  pages: number;
  words: number;
  sessions: number;
}

export function sessionsByDay(sessions: ReadingSession[]): Map<string, DailyReading> {
  const map = new Map<string, DailyReading>();
  for (const session of sessions) {
    const date = new Date(session.startedAt);
    const key = dayKey(date);
    const dayStart = startOfDay(date);
    const existing = map.get(key) ?? { key, date: new Date(dayStart), ms: 0, minutes: 0, pages: 0, words: 0, sessions: 0 };
    existing.ms += session.ms;
    existing.minutes = existing.ms / 60000;
    existing.pages += session.pagesTurned;
    existing.words += session.wordsRead;
    existing.sessions += 1;
    map.set(key, existing);
  }
  return map;
}

export function getLastDays(sessions: ReadingSession[], count: number, end = new Date()): DailyReading[] {
  const map = sessionsByDay(sessions);
  const result: DailyReading[] = [];
  const cursor = new Date(startOfDay(end));
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(cursor);
    date.setDate(cursor.getDate() - i);
    const key = dayKey(date);
    result.push(map.get(key) ?? { key, date, ms: 0, minutes: 0, pages: 0, words: 0, sessions: 0 });
  }
  return result;
}

export function getCurrentStreak(sessions: ReadingSession[], end = new Date()): number {
  const keys = new Set(sessions.map((s) => dayKey(s.startedAt)));
  let cursor = new Date(startOfDay(end));
  // A streak survives until the end of today; start counting from yesterday if today is still blank.
  if (!keys.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (keys.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getBestStreak(sessions: ReadingSession[]): number {
  const keys = Array.from(new Set(sessions.map((s) => dayKey(s.startedAt)))).sort();
  if (keys.length === 0) return 0;
  let best = 1;
  let current = 1;
  for (let i = 1; i < keys.length; i += 1) {
    const prev = new Date(`${keys[i - 1]}T00:00:00`);
    const curr = new Date(`${keys[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) current += 1;
    else current = 1;
    if (current > best) best = current;
  }
  return best;
}

export function getMonthGrid(year: number, monthIndex: number): Array<{ key?: string; day?: number; date?: Date }> {
  const first = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday-first calendar
  const cells: Array<{ key?: string; day?: number; date?: Date }> = [];
  for (let i = 0; i < offset; i += 1) cells.push({});
  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = new Date(year, monthIndex, d);
    cells.push({ key: dayKey(date), day: d, date });
  }
  while (cells.length % 7 !== 0) cells.push({});
  return cells;
}
