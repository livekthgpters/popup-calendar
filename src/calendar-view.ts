import { Platform } from 'obsidian';
import type { Moment } from 'moment';
import { buildCalendarDays, dateKey } from './date-utils';
import { bindLongPress } from './mobile';
import type { CalendarCallbacks, OpenMode, PluginSettings } from './types';

export class CalendarView {
  private containerEl: HTMLElement;
  private settings: PluginSettings;
  private callbacks: CalendarCallbacks;
  private selectedDate: Moment;
  private visibleMonth: Moment;
  private existingNotes: Set<string>;
  private selectedDateKeys: Set<string>;
  private selectionMode: boolean;
  private selectedButton: HTMLButtonElement | null = null;

  constructor(
    containerEl: HTMLElement,
    settings: PluginSettings,
    selectedDate: Moment,
    visibleMonth: Moment,
    existingNotes: Set<string>,
    selectedDateKeys: Set<string>,
    selectionMode: boolean,
    callbacks: CalendarCallbacks,
  ) {
    this.containerEl = containerEl;
    this.settings = settings;
    this.selectedDate = selectedDate;
    this.visibleMonth = visibleMonth;
    this.existingNotes = existingNotes;
    this.selectedDateKeys = selectedDateKeys;
    this.selectionMode = selectionMode;
    this.callbacks = callbacks;
  }

  update(
    selectedDate: Moment,
    visibleMonth: Moment,
    existingNotes: Set<string>,
    selectedDateKeys: Set<string>,
    selectionMode: boolean,
  ): void {
    this.selectedDate = selectedDate;
    this.visibleMonth = visibleMonth;
    this.existingNotes = existingNotes;
    this.selectedDateKeys = selectedDateKeys;
    this.selectionMode = selectionMode;
    this.render();
  }

  focusSelected(): void {
    window.setTimeout(() => this.selectedButton?.focus(), 0);
  }

  render(): void {
    this.containerEl.empty();
    this.selectedButton = null;

    const header = this.containerEl.createDiv({ cls: 'popup-calendar-header' });
    const previous = header.createEl('button', { cls: 'clickable-icon popup-calendar-nav', attr: { 'aria-label': 'Previous month' } });
    previous.createSpan({ text: '‹' });
    previous.addEventListener('click', () => this.callbacks.onMoveMonth(-1));

    header.createEl('div', {
      cls: 'popup-calendar-title',
      text: this.visibleMonth.format('MMMM YYYY'),
      attr: { 'aria-live': 'polite' },
    });

    const next = header.createEl('button', { cls: 'clickable-icon popup-calendar-nav', attr: { 'aria-label': 'Next month' } });
    next.createSpan({ text: '›' });
    next.addEventListener('click', () => this.callbacks.onMoveMonth(1));

    const weekdays = this.weekdayLabels();
    const weekdayRow = this.containerEl.createDiv({ cls: 'popup-calendar-weekdays', attr: { role: 'row' } });
    for (const day of weekdays) {
      weekdayRow.createDiv({ cls: 'popup-calendar-weekday', text: day, attr: { role: 'columnheader' } });
    }

    const grid = this.containerEl.createDiv({ cls: 'popup-calendar-grid', attr: { role: 'grid' } });
    const days = buildCalendarDays(this.visibleMonth, this.selectedDate, this.settings.showExistingNoteDot ? this.existingNotes : new Set(), this.settings.weekStartsOn);

    for (const day of days) {
      const isInSelection = this.selectedDateKeys.has(day.key);
      const button = grid.createEl('button', {
        cls: this.classesForDay(day, isInSelection),
        attr: {
          type: 'button',
          role: 'gridcell',
          'aria-label': day.date.format('dddd, MMMM D, YYYY'),
          'aria-selected': String(isInSelection),
          tabindex: day.isSelected ? '0' : '-1',
        },
      });

      if (day.isToday) {
        button.setAttr('aria-current', 'date');
      }

      button.createSpan({ cls: 'popup-calendar-day-number', text: String(day.dayNumber) });
      if (day.hasNote) {
        button.createSpan({ cls: 'popup-calendar-dot', attr: { 'aria-hidden': 'true' } });
      }

      button.addEventListener('click', (event) => {
        if (event.shiftKey) {
          this.callbacks.onSelectDate(day.date, 'range');
          return;
        }

        if (event.metaKey || event.ctrlKey || this.selectionMode) {
          this.callbacks.onSelectDate(day.date, 'toggle');
          return;
        }

        this.callbacks.onSelectDate(day.date, 'single');
        if (Platform.isMobile && !this.selectionMode) {
          void this.callbacks.onOpenDate(day.date, this.settings.mobileOpenMode);
        }
      });
      button.addEventListener('dblclick', () => void this.callbacks.onOpenDate(day.date, 'current'));

      if (Platform.isMobile) {
        bindLongPress(
          button,
          day.date,
          (date, mode) => this.callbacks.onOpenDate(date, mode),
          (date) => {
            this.callbacks.onSetSelectionMode(true);
            this.callbacks.onSelectDate(date, 'toggle');
          },
        );
      }

      if (day.isSelected) {
        this.selectedButton = button;
      }
    }

    if (Platform.isMobile) {
      const actions = this.containerEl.createDiv({ cls: 'popup-calendar-mobile-actions' });
      const selectionCount = this.selectedDateKeys.size;
      actions.createEl('button', {
        text: this.selectionMode ? 'Done' : 'Select',
      }).addEventListener('click', () => this.callbacks.onSetSelectionMode(!this.selectionMode));
      actions.createEl('button', {
        text: selectionCount > 1 ? `Open ${selectionCount}` : 'Open',
        cls: 'mod-cta',
      }).addEventListener('click', () => {
        if (selectionCount > 1) {
          void this.callbacks.onOpenSelectedDates(this.settings.mobileOpenMode);
          return;
        }
        void this.callbacks.onOpenDate(this.selectedDate, this.settings.mobileOpenMode);
      });
      actions.createEl('button', { text: 'New tab' }).addEventListener('click', () => {
        if (selectionCount > 1) {
          void this.callbacks.onOpenSelectedDates(this.settings.mobileLongPressOpenMode);
          return;
        }
        void this.callbacks.onOpenDate(this.selectedDate, this.settings.mobileLongPressOpenMode);
      });
    }
  }

  private weekdayLabels(): string[] {
    const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (this.settings.weekStartsOn === 'monday') {
      return [...labels.slice(1), labels[0]];
    }
    return labels;
  }

  private classesForDay(day: { key: string; isSelected: boolean; isToday: boolean; isOutsideMonth: boolean; hasNote: boolean }, isInSelection: boolean): string {
    const classes = ['popup-calendar-day'];
    if (day.isSelected) {
      classes.push('is-selected');
    }
    if (isInSelection) {
      classes.push('is-in-selection');
    }
    if (isInSelection && day.key !== dateKey(this.selectedDate)) {
      classes.push('is-secondary-selected');
    }
    if (day.isToday) {
      classes.push('is-today');
    }
    if (day.isOutsideMonth) {
      classes.push('is-outside-month');
    }
    if (day.hasNote) {
      classes.push('has-note');
    }
    return classes.join(' ');
  }
}
