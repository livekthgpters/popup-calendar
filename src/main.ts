import { Plugin } from 'obsidian';
import { CalendarModal } from './calendar-modal';
import { DailyNoteService } from './daily-note-service';
import { PopupCalendarSettingTab, loadSettingsWithDetectedDefaults } from './settings';
import type { PluginSettings } from './types';

export default class PopupCalendarPlugin extends Plugin {
  settings: PluginSettings;
  dailyNotes: DailyNoteService;

  async onload(): Promise<void> {
    this.settings = await loadSettingsWithDetectedDefaults(this);
    this.dailyNotes = new DailyNoteService(this.app, this.settings);

    this.addCommand({
      id: 'open-popup-calendar',
      name: 'Open popup calendar',
      callback: () => this.openCalendar(),
    });

    this.addCommand({
      id: 'open-popup-calendar-mobile',
      name: 'Calendar',
      mobileOnly: true,
      callback: () => this.openCalendar(),
    });

    this.addRibbonIcon('calendar-days', 'Calendar', () => this.openCalendar());
    this.addSettingTab(new PopupCalendarSettingTab(this.app, this));
  }

  openCalendar(): void {
    this.dailyNotes.setSettings(this.settings);
    new CalendarModal(this.app, this.settings, this.dailyNotes).open();
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.dailyNotes?.setSettings(this.settings);
  }
}
