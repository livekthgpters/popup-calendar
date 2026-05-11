import { App, Notice, PluginSettingTab, Setting, normalizePath } from 'obsidian';
import type PopupCalendarPlugin from './main';
import type { OpenMode, PluginSettings, WeekStart } from './types';

export const DEFAULT_SETTINGS: PluginSettings = {
  dailyNoteFolder: 'Notes/Daily Notes',
  dateFormat: 'YYYY-MM-DD-ddd',
  templatePath: 'Notes/Templates/00 Daily Note Template.md',
  createMissingDailyNote: true,
  confirmBeforeCreate: false,
  weekStartsOn: 'monday',
  openWithEnter: 'current',
  openWithModEnter: 'window',
  openWithModShiftEnter: 'split',
  showExistingNoteDot: true,
  mobileOpenMode: 'current',
  mobileLongPressOpenMode: 'tab',
};

type JsonObject = Record<string, unknown>;

const OPEN_MODES: OpenMode[] = ['current', 'tab', 'split', 'window'];
const WEEK_STARTS: WeekStart[] = ['monday', 'sunday'];

export async function loadSettingsWithDetectedDefaults(plugin: PopupCalendarPlugin): Promise<PluginSettings> {
  const detected = await detectDailyNoteDefaults(plugin.app);
  const saved = (await plugin.loadData()) as Partial<PluginSettings> | null;
  return {
    ...DEFAULT_SETTINGS,
    ...detected,
    ...saved,
  };
}

export async function detectDailyNoteDefaults(app: App): Promise<Partial<PluginSettings>> {
  const configDir = app.vault.configDir;
  const adapter = app.vault.adapter;
  const detected: Partial<PluginSettings> = {};

  const dailyNotes = await readJson(adapter, `${configDir}/daily-notes.json`);
  if (dailyNotes) {
    if (typeof dailyNotes.folder === 'string') {
      detected.dailyNoteFolder = dailyNotes.folder;
    }
    if (typeof dailyNotes.format === 'string') {
      detected.dateFormat = dailyNotes.format;
    }
    if (typeof dailyNotes.template === 'string') {
      detected.templatePath = normalizeTemplatePath(dailyNotes.template);
    }
  }

  const journals = await readJson(adapter, `${configDir}/plugins/journals/data.json`);
  if (journals) {
    const journalTemplate = findStringByKey(journals, ['template', 'templatePath']);
    const journalTemplateFromArray = findFirstStringArrayValueByKey(journals, ['templates']);
    const journalFolder = findStringByKey(journals, ['folder']);
    const journalDateFormat = findStringByKey(journals, ['dateFormat']);
    const autoCreate = findBooleanByKey(journals, ['autoCreate']);
    const confirmCreation = findBooleanByKey(journals, ['confirmCreation']);

    if (!detected.dailyNoteFolder && journalFolder) {
      detected.dailyNoteFolder = journalFolder;
    }
    if (!detected.dateFormat && journalDateFormat) {
      detected.dateFormat = journalDateFormat;
    }
    if (!detected.templatePath && (journalTemplate || journalTemplateFromArray)) {
      detected.templatePath = normalizeTemplatePath(journalTemplate ?? journalTemplateFromArray ?? '');
    }
    if (typeof autoCreate === 'boolean') {
      detected.createMissingDailyNote = autoCreate;
    }
    if (typeof confirmCreation === 'boolean') {
      detected.confirmBeforeCreate = confirmCreation;
    }
  }

  return detected;
}

function normalizeTemplatePath(path: string): string {
  return normalizePath(path.endsWith('.md') ? path : `${path}.md`);
}

async function readJson(adapter: App['vault']['adapter'], path: string): Promise<JsonObject | null> {
  try {
    if (!(await adapter.exists(path))) {
      return null;
    }
    const text = await adapter.read(path);
    const parsed = JSON.parse(text) as unknown;
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findStringByKey(value: unknown, keys: string[]): string | null {
  if (!isObject(value)) {
    return null;
  }

  for (const [key, child] of Object.entries(value)) {
    if (keys.includes(key) && typeof child === 'string') {
      return child;
    }

    const nested = findStringByKey(child, keys);
    if (nested) {
      return nested;
    }
  }

  return null;
}

function findBooleanByKey(value: unknown, keys: string[]): boolean | null {
  if (!isObject(value)) {
    return null;
  }

  for (const [key, child] of Object.entries(value)) {
    if (keys.includes(key) && typeof child === 'boolean') {
      return child;
    }

    const nested = findBooleanByKey(child, keys);
    if (typeof nested === 'boolean') {
      return nested;
    }
  }

  return null;
}

function findFirstStringArrayValueByKey(value: unknown, keys: string[]): string | null {
  if (!isObject(value)) {
    return null;
  }

  for (const [key, child] of Object.entries(value)) {
    if (keys.includes(key) && Array.isArray(child)) {
      const first = child.find((item): item is string => typeof item === 'string');
      if (first) {
        return first;
      }
    }

    const nested = findFirstStringArrayValueByKey(child, keys);
    if (nested) {
      return nested;
    }
  }

  return null;
}

export class PopupCalendarSettingTab extends PluginSettingTab {
  plugin: PopupCalendarPlugin;

  constructor(app: App, plugin: PopupCalendarPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Popup Calendar' });
    containerEl.createEl('p', {
      text: 'Recommended hotkeys: Mod+Alt+D or Mod+Alt+C. No default hotkey is registered to avoid conflicts.',
      cls: 'popup-calendar-settings-help',
    });

    new Setting(containerEl)
      .setName('Daily note folder')
      .setDesc('Leave empty to create Daily notes at the vault root.')
      .addText((text) =>
        text
          .setPlaceholder('Notes/Daily Notes')
          .setValue(this.plugin.settings.dailyNoteFolder)
          .onChange(async (value) => {
            this.plugin.settings.dailyNoteFolder = normalizePath(value.trim());
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Date format')
      .setDesc('Moment format used for Daily note filenames.')
      .addText((text) =>
        text
          .setPlaceholder('YYYY-MM-DD-ddd')
          .setValue(this.plugin.settings.dateFormat)
          .onChange(async (value) => {
            this.plugin.settings.dateFormat = value.trim() || DEFAULT_SETTINGS.dateFormat;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Template path')
      .setDesc('Both paths with and without .md are resolved.')
      .addText((text) =>
        text
          .setPlaceholder('Notes/Templates/00 Daily Note Template.md')
          .setValue(this.plugin.settings.templatePath)
          .onChange(async (value) => {
            this.plugin.settings.templatePath = normalizePath(value.trim());
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName('Create missing Daily notes')
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.createMissingDailyNote).onChange(async (value) => {
          this.plugin.settings.createMissingDailyNote = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName('Confirm before creating')
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.confirmBeforeCreate).onChange(async (value) => {
          this.plugin.settings.confirmBeforeCreate = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName('Week starts on')
      .addDropdown((dropdown) => {
        for (const value of WEEK_STARTS) {
          dropdown.addOption(value, value === 'monday' ? 'Monday' : 'Sunday');
        }
        dropdown.setValue(this.plugin.settings.weekStartsOn).onChange(async (value) => {
          this.plugin.settings.weekStartsOn = value as WeekStart;
          await this.plugin.saveSettings();
        });
      });

    this.addOpenModeSetting(containerEl, 'Enter opens', 'openWithEnter');
    this.addOpenModeSetting(containerEl, 'Mod+Enter opens', 'openWithModEnter');
    this.addOpenModeSetting(containerEl, 'Mod+Shift+Enter opens', 'openWithModShiftEnter');

    new Setting(containerEl)
      .setName('Show existing note dot')
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showExistingNoteDot).onChange(async (value) => {
          this.plugin.settings.showExistingNoteDot = value;
          await this.plugin.saveSettings();
        }),
      );

    this.addOpenModeSetting(containerEl, 'Mobile tap opens', 'mobileOpenMode');
    this.addOpenModeSetting(containerEl, 'Mobile long press default', 'mobileLongPressOpenMode');
  }

  private addOpenModeSetting(containerEl: HTMLElement, name: string, key: keyof Pick<PluginSettings, 'openWithEnter' | 'openWithModEnter' | 'openWithModShiftEnter' | 'mobileOpenMode' | 'mobileLongPressOpenMode'>): void {
    new Setting(containerEl).setName(name).addDropdown((dropdown) => {
      for (const mode of OPEN_MODES) {
        dropdown.addOption(mode, mode);
      }

      dropdown.setValue(this.plugin.settings[key]).onChange(async (value) => {
        const mode = value as OpenMode;
        if (!OPEN_MODES.includes(mode)) {
          new Notice(`Unsupported open mode: ${value}`);
          return;
        }
        this.plugin.settings[key] = mode;
        await this.plugin.saveSettings();
      });
    });
  }
}
