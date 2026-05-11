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
  private visibleMonth: Moment = today().startOf('month');
  private existingNotes = new Set<string>();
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
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.existingNotes = await this.dailyNotes.indexExistingNotes();

    const root = this.contentEl.createDiv({ cls: 'popup-calendar-root' });
    this.view = new CalendarView(root, this.settings, this.selectedDate, this.visibleMonth, this.existingNotes, {
      onSelectDate: (date) => this.selectDate(date),
      onOpenDate: (date, mode) => this.openDate(date, mode),
      onMoveMonth: (delta) => this.moveMonth(delta),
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

  private selectDate(date: Moment): void {
    this.selectedDate = date.clone().startOf('day');
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.refresh();
  }

  private moveMonth(delta: number): void {
    this.visibleMonth = this.visibleMonth.clone().add(delta, 'month').startOf('month');
    this.selectedDate = this.selectedDate.clone().add(delta, 'month');
    this.refresh();
  }

  private async openDate(date: Moment, mode: OpenMode): Promise<void> {
    await this.dailyNotes.openDailyNote(date, mode);
    this.existingNotes.add(dateKey(date));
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
    this.selectedDate = moveDate(this.selectedDate, key, event.shiftKey).startOf('day');
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.refresh();
  }

  private handleWeekEdge(event: KeyboardEvent, edge: 'start' | 'end'): void {
    this.consume(event);
    this.selectedDate = moveToWeekEdge(this.selectedDate, this.settings.weekStartsOn, edge);
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.refresh();
  }

  private handleToday(event: KeyboardEvent): void {
    this.consume(event);
    this.selectedDate = today();
    this.visibleMonth = this.selectedDate.clone().startOf('month');
    this.refresh();
  }

  private handleOpen(event: KeyboardEvent, mode: OpenMode): void {
    this.consume(event);
    void this.openDate(this.selectedDate, mode);
  }

  private consume(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  private refresh(): void {
    this.view?.update(this.selectedDate, this.visibleMonth, this.existingNotes);
    this.view?.focusSelected();
  }
}
