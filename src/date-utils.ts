import moment, { type Moment } from 'moment';
import type { CalendarDay, PluginSettings, WeekStart } from './types';

export const ISO_DATE_FORMAT = 'YYYY-MM-DD';

export function today(): Moment {
  return moment().startOf('day');
}

export function dateKey(date: Moment): string {
  return date.clone().startOf('day').format(ISO_DATE_FORMAT);
}

export function startOfCalendarGrid(month: Moment, weekStartsOn: WeekStart): Moment {
  const start = month.clone().startOf('month');
  const desiredDow = weekStartsOn === 'monday' ? 1 : 0;

  while (start.day() !== desiredDow) {
    start.subtract(1, 'day');
  }

  return start;
}

export function buildCalendarDays(
  visibleMonth: Moment,
  selectedDate: Moment,
  existingNotes: Set<string>,
  weekStartsOn: WeekStart,
): CalendarDay[] {
  const first = startOfCalendarGrid(visibleMonth, weekStartsOn);
  const current = first.clone();
  const selectedKey = dateKey(selectedDate);
  const todayKey = dateKey(today());

  return Array.from({ length: 42 }, () => {
    const key = dateKey(current);
    const day: CalendarDay = {
      date: current.clone(),
      key,
      dayNumber: current.date(),
      isToday: key === todayKey,
      isSelected: key === selectedKey,
      isOutsideMonth: current.month() !== visibleMonth.month() || current.year() !== visibleMonth.year(),
      hasNote: existingNotes.has(key),
    };
    current.add(1, 'day');
    return day;
  });
}

export function moveDate(date: Moment, key: string, shiftKey: boolean): Moment {
  switch (key) {
    case 'ArrowLeft':
      return date.clone().subtract(1, 'day');
    case 'ArrowRight':
      return date.clone().add(1, 'day');
    case 'ArrowUp':
      return date.clone().subtract(7, 'day');
    case 'ArrowDown':
      return date.clone().add(7, 'day');
    case 'PageUp':
      return shiftKey ? date.clone().subtract(1, 'year') : date.clone().subtract(1, 'month');
    case 'PageDown':
      return shiftKey ? date.clone().add(1, 'year') : date.clone().add(1, 'month');
    default:
      return date.clone();
  }
}

export function moveToWeekEdge(date: Moment, weekStartsOn: WeekStart, edge: 'start' | 'end'): Moment {
  const result = date.clone();
  const startDow = weekStartsOn === 'monday' ? 1 : 0;

  while (result.day() !== startDow) {
    result.subtract(1, 'day');
  }

  if (edge === 'end') {
    result.add(6, 'day');
  }

  return result;
}

export function dailyNotePath(date: Moment, settings: Pick<PluginSettings, 'dailyNoteFolder' | 'dateFormat'>): string {
  const basename = date.clone().format(settings.dateFormat);
  const folder = settings.dailyNoteFolder.trim();
  return normalizePath(folder ? `${folder}/${basename}.md` : `${basename}.md`);
}

export function possibleTemplatePaths(templatePath: string): string[] {
  const normalized = normalizePath(templatePath.trim());
  if (!normalized) {
    return [];
  }

  if (normalized.toLowerCase().endsWith('.md')) {
    return [normalized];
  }

  return [normalized, `${normalized}.md`];
}

export function parseDailyNoteDateFromPath(path: string, settings: Pick<PluginSettings, 'dailyNoteFolder' | 'dateFormat'>): string | null {
  const normalizedPath = normalizePath(path);
  const folder = normalizePath(settings.dailyNoteFolder.trim());
  const prefix = folder ? `${folder}/` : '';

  if (prefix && !normalizedPath.startsWith(prefix)) {
    return null;
  }

  const relative = prefix ? normalizedPath.slice(prefix.length) : normalizedPath;
  if (relative.includes('/') || !relative.endsWith('.md')) {
    return null;
  }

  const basename = relative.slice(0, -3);
  const parsed = moment(basename, settings.dateFormat, true);
  if (!parsed.isValid()) {
    return null;
  }

  if (parsed.format(settings.dateFormat) !== basename) {
    return null;
  }

  return dateKey(parsed);
}

function normalizePath(path: string): string {
  return path
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/$/, '');
}
