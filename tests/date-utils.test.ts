import { describe, expect, it } from 'vitest';
import moment from 'moment';
import {
  buildCalendarDays,
  dailyNotePath,
  moveDate,
  moveToWeekEdge,
  parseDailyNoteDateFromPath,
  possibleTemplatePaths,
  startOfCalendarGrid,
} from '../src/date-utils';
import type { PluginSettings } from '../src/types';

const settings: Pick<PluginSettings, 'dailyNoteFolder' | 'dateFormat'> = {
  dailyNoteFolder: 'Notes/Daily Notes',
  dateFormat: 'YYYY-MM-DD-ddd',
};

describe('date utilities', () => {
  it('builds local Daily note paths with weekday format', () => {
    expect(dailyNotePath(moment('2026-05-11'), settings)).toBe('Notes/Daily Notes/2026-05-11-Mon.md');
  });

  it('supports vault root fallback paths', () => {
    expect(dailyNotePath(moment('2026-05-11'), { ...settings, dailyNoteFolder: '' })).toBe('2026-05-11-Mon.md');
  });

  it('resolves template candidates with and without .md', () => {
    expect(possibleTemplatePaths('Notes/Templates/00 Daily Note Template')).toEqual([
      'Notes/Templates/00 Daily Note Template',
      'Notes/Templates/00 Daily Note Template.md',
    ]);
    expect(possibleTemplatePaths('Notes/Templates/00 Daily Note Template.md')).toEqual([
      'Notes/Templates/00 Daily Note Template.md',
    ]);
  });

  it('starts Monday calendars on the Monday before the visible month', () => {
    expect(startOfCalendarGrid(moment('2026-05-01'), 'monday').format('YYYY-MM-DD')).toBe('2026-04-27');
  });

  it('starts Sunday calendars on the Sunday before the visible month', () => {
    expect(startOfCalendarGrid(moment('2026-05-01'), 'sunday').format('YYYY-MM-DD')).toBe('2026-04-26');
  });

  it('builds a fixed 6x7 grid and marks existing notes only by parsed daily filenames', () => {
    const days = buildCalendarDays(moment('2026-05-01'), moment('2026-05-11'), new Set(['2026-05-11']), 'monday');

    expect(days).toHaveLength(42);
    expect(days[0].date.format('YYYY-MM-DD')).toBe('2026-04-27');
    expect(days.find((day) => day.key === '2026-05-11')?.hasNote).toBe(true);
    expect(days.find((day) => day.key === '2026-05-12')?.hasNote).toBe(false);
  });

  it('moves by day, week, month, and year', () => {
    const base = moment('2024-02-29');

    expect(moveDate(base, 'ArrowRight', false).format('YYYY-MM-DD')).toBe('2024-03-01');
    expect(moveDate(base, 'ArrowUp', false).format('YYYY-MM-DD')).toBe('2024-02-22');
    expect(moveDate(base, 'PageDown', false).format('YYYY-MM-DD')).toBe('2024-03-29');
    expect(moveDate(base, 'PageDown', true).format('YYYY-MM-DD')).toBe('2025-02-28');
  });

  it('moves to configured week edges', () => {
    const base = moment('2026-05-13');

    expect(moveToWeekEdge(base, 'monday', 'start').format('YYYY-MM-DD')).toBe('2026-05-11');
    expect(moveToWeekEdge(base, 'monday', 'end').format('YYYY-MM-DD')).toBe('2026-05-17');
    expect(moveToWeekEdge(base, 'sunday', 'start').format('YYYY-MM-DD')).toBe('2026-05-10');
  });

  it('parses only matching Daily note files in the configured folder', () => {
    expect(parseDailyNoteDateFromPath('Notes/Daily Notes/2026-05-11-Mon.md', settings)).toBe('2026-05-11');
    expect(parseDailyNoteDateFromPath('Notes/Daily Notes/2026-W20.md', settings)).toBeNull();
    expect(parseDailyNoteDateFromPath('Notes/Daily Notes/Monthly/2026-05-11-Mon.md', settings)).toBeNull();
    expect(parseDailyNoteDateFromPath('Other/2026-05-11-Mon.md', settings)).toBeNull();
  });
});
