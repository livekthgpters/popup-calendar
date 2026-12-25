import type { Moment } from 'moment';

export type OpenMode = 'current' | 'tab' | 'split' | 'window';
export type WeekStart = 'sunday' | 'monday';

export interface PluginSettings {
  dailyNoteFolder: string;
  dateFormat: string;
  templatePath: string;
  createMissingDailyNote: boolean;
  confirmBeforeCreate: boolean;
  weekStartsOn: WeekStart;
  openWithEnter: OpenMode;
  openWithModEnter: OpenMode;
  openWithModShiftEnter: OpenMode;
  showExistingNoteDot: boolean;
  mobileOpenMode: OpenMode;
  mobileLongPressOpenMode: OpenMode;
}

export interface CalendarDay {
  date: Moment;
  key: string;
  dayNumber: number;
  isToday: boolean;
  isSelected: boolean;
  isOutsideMonth: boolean;
  hasNote: boolean;
}

export interface CalendarCallbacks {
  onSelectDate: (date: Moment, action: DateSelectionAction) => void;
  onOpenDate: (date: Moment, mode: OpenMode) => Promise<void>;
  onOpenSelectedDates: (mode: OpenMode) => Promise<void>;
  onMoveMonth: (delta: number) => void;
  onSetSelectionMode: (enabled: boolean) => void;
}

export type DateSelectionAction = 'single' | 'range' | 'toggle';
