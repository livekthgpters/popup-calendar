import { App, Notice, Platform, TFile, TFolder, normalizePath } from 'obsidian';
import type { Moment } from 'moment';
import type { WorkspaceLeaf, WorkspaceSplit } from 'obsidian';
import { dailyNotePath, dateKey, parseDailyNoteDateFromPath, possibleTemplatePaths } from './date-utils';
import type { OpenMode, PluginSettings } from './types';

type WorkspaceTabsWithInternals = WorkspaceLeaf['parent'] & {
  children?: WorkspaceLeaf[];
  stacked?: boolean;
  containerEl?: HTMLElement;
};

export class DailyNoteService {
  private app: App;
  private settings: PluginSettings;
  private existingNoteKeys = new Set<string>();

  constructor(app: App, settings: PluginSettings) {
    this.app = app;
    this.settings = settings;
  }

  setSettings(settings: PluginSettings): void {
    this.settings = settings;
  }

  getExistingNoteKeys(): Set<string> {
    return new Set(this.existingNoteKeys);
  }

  async indexExistingNotes(): Promise<Set<string>> {
    const keys = new Set<string>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      const key = parseDailyNoteDateFromPath(file.path, this.settings);
      if (key) {
        keys.add(key);
      }
    }

    this.existingNoteKeys = keys;
    return this.getExistingNoteKeys();
  }

  async openDailyNote(date: Moment, mode: OpenMode): Promise<void> {
    try {
      const file = await this.getOrCreateDailyNote(date);
      if (!file) {
        return;
      }

      await this.openFile(file, this.normalizeOpenMode(mode));
      this.existingNoteKeys.add(dateKey(date));
    } catch (error) {
      new Notice(`Could not open Daily note: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }

  async openDailyNotes(dates: Moment[], mode: OpenMode): Promise<void> {
    const sortedDates = [...dates].sort((a, b) => a.valueOf() - b.valueOf());
    for (const [index, date] of sortedDates.entries()) {
      const effectiveMode = mode === 'current' && index > 0 ? 'tab' : mode;
      await this.openDailyNote(date, effectiveMode);
    }
  }

  private async getOrCreateDailyNote(date: Moment): Promise<TFile | null> {
    const path = dailyNotePath(date, this.settings);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      return existing;
    }

    if (existing) {
      new Notice(`Daily note path exists but is not a file: ${path}`);
      return null;
    }

    if (!this.settings.createMissingDailyNote) {
      new Notice(`Daily note does not exist: ${path}`);
      return null;
    }

    if (this.settings.confirmBeforeCreate) {
      const confirmed = window.confirm(`Create Daily note?\n${path}`);
      if (!confirmed) {
        return null;
      }
    }

    await this.ensureFolderForPath(path);
    const content = await this.readTemplateContent();
    return this.app.vault.create(path, content);
  }

  private async ensureFolderForPath(path: string): Promise<void> {
    const parts = normalizePath(path).split('/');
    parts.pop();

    let current = '';
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (existing instanceof TFolder) {
        continue;
      }
      if (existing) {
        throw new Error(`Cannot create folder because a file exists at ${current}`);
      }
      await this.app.vault.createFolder(current);
    }
  }

  private async readTemplateContent(): Promise<string> {
    const paths = possibleTemplatePaths(this.settings.templatePath);
    if (paths.length === 0) {
      return '';
    }

    for (const path of paths) {
      const template = this.app.vault.getAbstractFileByPath(path);
      if (template instanceof TFile) {
        return this.app.vault.read(template);
      }
    }

    new Notice(`Daily note template not found: ${paths[0]}`);
    return '';
  }

  private normalizeOpenMode(mode: OpenMode): OpenMode {
    if (Platform.isMobile && mode === 'window') {
      return 'tab';
    }

    return mode;
  }

  private async openFile(file: TFile, mode: OpenMode): Promise<void> {
    try {
      const leaf = mode === 'window'
        ? this.getStackedTabLeafToRight() ?? this.app.workspace.getLeaf('window')
        : this.app.workspace.getLeaf(mode === 'current' ? false : mode);

      await leaf.openFile(file, { active: true });
    } catch (error) {
      if (mode === 'window') {
        const fallbackLeaf = this.app.workspace.getLeaf('tab');
        await fallbackLeaf.openFile(file, { active: true });
        return;
      }
      throw error;
    }
  }

  private getStackedTabLeafToRight(): WorkspaceLeaf | null {
    const activeLeaf = this.app.workspace.getMostRecentLeaf(this.app.workspace.rootSplit);
    if (!activeLeaf) {
      return null;
    }

    const parent = activeLeaf.parent as WorkspaceTabsWithInternals;
    if (!this.isStackedTabGroup(parent)) {
      return null;
    }

    const activeIndex = parent.children?.indexOf(activeLeaf) ?? -1;
    if (activeIndex < 0) {
      return null;
    }

    return this.app.workspace.createLeafInParent(parent as unknown as WorkspaceSplit, activeIndex + 1);
  }

  private isStackedTabGroup(parent: WorkspaceTabsWithInternals): boolean {
    return parent.stacked === true || parent.containerEl?.classList.contains('mod-stacked') === true;
  }
}
