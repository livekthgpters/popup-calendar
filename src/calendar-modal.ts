import { Modal, Platform } from 'obsidian';
import type { Moment } from 'moment';
import { CalendarView } from './calendar-view';
import { dateKey, moveDate, moveToWeekEdge, today } from './date-utils';
import { bindSwipe } from './mobile';
import type { DailyNoteService } from './daily-note-service';
import type { OpenMode, PluginSettings } from './types';

export class CalendarModal extends Modal {
  private settings: PluginSettings;
  private dailyNotes: DailyNoteService;
  private selectedDate: Moment = today();
  private rangeAnchorDate: Moment = today();
  private visibleMonth: Moment = today().startOf('month');
  private existingNotes = new Set<string>();
  private selectedDateKeys = new Set<string>();
  private selectionMode = false;
  private view: CalendarView | null = null;

  constructor(app: ConstructorParameters<typeof Modal>[0], settings: PluginSettings, dailyNotes: DailyNoteService) {
    super(app);
    this.settings = settings;
    this.dailyNotes = dailyNotes;
  }

  async onOpen(): Promise<void> {
    this.modalEl.addClass('popup-calendar-modal');
    this.titleEl.setText('Calendar');
    this.selectedDate = today();
    this.rangeAnchorDate = this.selectedDate.clone();
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.existingNotes = await this.dailyNotes.indexExistingNotes();
    this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);

    const root = this.contentEl.createDiv({ cls: 'popup-calendar-root' });
    this.view = new CalendarView(root, this.settings, this.selectedDate, this.visibleMonth, this.existingNotes, this.selectedDateKeys, this.selectionMode, {
      onSelectDate: (date, action) => this.selectDate(date, action),
      onOpenDate: (date, mode) => this.openDate(date, mode),
      onOpenSelectedDates: (mode) => this.openSelectedDates(mode),
      onMoveMonth: (delta) => this.moveMonth(delta),
      onSetSelectionMode: (enabled) => this.setSelectionMode(enabled),
    });
    this.view.render();
    this.view.focusSelected();

    this.contentEl.addEventListener('keydown', (event) => this.handleKeyDown(event), true);

    if (Platform.isMobile) {
      bindSwipe(root, (delta) => this.moveMonth(delta));
    }
  }

  onClose(): void {
    this.contentEl.empty();
    this.view = null;
  }

  private selectDate(date: Moment, action: 'single' | 'range' | 'toggle' = 'single'): void {
    this.selectedDate = date.clone().startOf('day');
    this.visibleMonth = this.selectedDate.clone().startOf('month');

    if (action === 'range') {
      this.selectedDateKeys = this.rangeKeys(this.rangeAnchorDate, this.selectedDate);
    } else if (action === 'toggle') {
      const key = dateKey(this.selectedDate);
      if (this.selectedDateKeys.has(key) && this.selectedDateKeys.size > 1) {
        this.selectedDateKeys.delete(key);
      } else {
        this.selectedDateKeys.add(key);
      }
      this.rangeAnchorDate = this.selectedDate.clone();
    } else {
      this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
      this.rangeAnchorDate = this.selectedDate.clone();
    }

    this.refresh();
  }

  private moveMonth(delta: number): void {
    this.visibleMonth = this.visibleMonth.clone().add(delta, 'month').startOf('month');
    this.selectedDate = this.selectedDate.clone().add(delta, 'month');
    this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
    this.rangeAnchorDate = this.selectedDate.clone();
    this.refresh();
  }

  private async openDate(date: Moment, mode: OpenMode): Promise<void> {
    await this.dailyNotes.openDailyNote(date, mode);
    this.existingNotes.add(dateKey(date));
    this.close();
  }

  private async openSelectedDates(mode: OpenMode): Promise<void> {
    const dates = [...this.selectedDateKeys].map((key) => this.selectedDateForKey(key));
    await this.dailyNotes.openDailyNotes(dates, mode);
    for (const date of dates) {
      this.existingNotes.add(dateKey(date));
    }
    this.close();
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey) {
        this.handleOpen(event, this.settings.openWithModShiftEnter);
        return;
      }
      if (event.metaKey || event.ctrlKey) {
        this.handleOpen(event, this.settings.openWithModEnter);
        return;
      }
      this.handleOpen(event, this.settings.openWithEnter);
      return;
    }

    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) {
      this.handleNavigation(event, event.key);
      return;
    }

    if (event.key === 'Home') {
      this.handleWeekEdge(event, 'start');
      return;
    }

    if (event.key === 'End') {
      this.handleWeekEdge(event, 'end');
      return;
    }

    if (event.key.toLowerCase() === 't') {
      this.handleToday(event);
    }
  }

  private handleNavigation(event: KeyboardEvent, key: string): void {
    this.consume(event);
    const previousDate = this.selectedDate.clone();
    this.selectedDate = moveDate(this.selectedDate, key, event.shiftKey).startOf('day');
    this.visibleMonth = this.selectedDate.clone().startOf('month');

    if (event.shiftKey) {
      if (this.selectedDateKeys.size <= 1) {
        this.rangeAnchorDate = previousDate;
      }
      this.selectedDateKeys = this.rangeKeys(this.rangeAnchorDate, this.selectedDate);
    } else {
      this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
      this.rangeAnchorDate = this.selectedDate.clone();
    }

    this.refresh();
  }

  private handleWeekEdge(event: KeyboardEvent, edge: 'start' | 'end'): void {
    this.consume(event);
    this.selectedDate = moveToWeekEdge(this.selectedDate, this.settings.weekStartsOn, edge);
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
    this.rangeAnchorDate = this.selectedDate.clone();
    this.refresh();
  }

  private handleToday(event: KeyboardEvent): void {
    this.consume(event);
    this.selectedDate = today();
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
    this.rangeAnchorDate = this.selectedDate.clone();
    this.refresh();
  }

  private handleOpen(event: KeyboardEvent, mode: OpenMode): void {
    this.consume(event);
    if (this.selectedDateKeys.size > 1) {
      void this.openSelectedDates(mode);
      return;
    }
    void this.openDate(this.selectedDate, mode);
  }

  private consume(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  private refresh(): void {
    this.view?.update(this.selectedDate, this.visibleMonth, this.existingNotes, this.selectedDateKeys, this.selectionMode);
    this.view?.focusSelected();
  }

  private setSelectionMode(enabled: boolean): void {
    this.selectionMode = enabled;
    if (!enabled && this.selectedDateKeys.size === 0) {
      this.selectedDateKeys = new Set([dateKey(this.selectedDate)]);
      this.rangeAnchorDate = this.selectedDate.clone();
    }
    this.refresh();
  }

  private rangeKeys(start: Moment, end: Moment): Set<string> {
    const keys = new Set<string>();
    const step = start.isSameOrBefore(end, 'day') ? 1 : -1;
    const current = start.clone().startOf('day');
    const last = end.clone().startOf('day');

    while (true) {
      keys.add(dateKey(current));
      if (current.isSame(last, 'day')) {
        break;
      }
      current.add(step, 'day');
    }

    return keys;
  }

  private selectedDateForKey(key: string): Moment {
    return this.selectedDate.clone().year(Number(key.slice(0, 4))).month(Number(key.slice(5, 7)) - 1).date(Number(key.slice(8, 10))).startOf('day');
  }
}
