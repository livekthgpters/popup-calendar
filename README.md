# Popup Calendar

Obsidian plugin that opens a compact calendar modal and opens or creates Daily notes from the selected date.

## Features

- Command palette command: `Open popup calendar`
- Mobile-only command: `Calendar`
- Ribbon fallback with the `calendar-days` icon
- Keyboard navigation: arrows, PageUp/PageDown, Shift+PageUp/PageDown, Home/End, `T`
- Multi-select: `Shift+Arrow` or `Shift+Click` selects a date range, and `Mod+Click` toggles separate dates
- Open actions: `Enter`, `Mod+Enter`, `Mod+Shift+Enter`
- Multi-open: press an open action after selecting multiple dates to open all selected Daily notes
- Stacked tabs support: when the popout-window action is used from a stacked tab group, the Daily note opens as a new tab immediately to the right of the active tab in the same group
- Existing Daily note dot markers for files matching the configured date format
- Missing Daily note creation from a template file
- Mobile tap, selection mode, long press action menu, and month swipe
- Settings tab for folder, format, template, open modes, week start, and dot marker

No default hotkey is registered to avoid conflicts with Journals or editor commands. Recommended hotkeys are `Mod+Alt+D` or `Mod+Alt+C`.

## Local Defaults

The plugin starts with these defaults, then overlays detected Core Daily Notes and Journals settings, then overlays saved plugin settings:

- Folder: `Notes/Daily Notes`
- Format: `YYYY-MM-DD-ddd`
- Template: `Notes/Templates/00 Daily Note Template.md`
- `Enter`: current leaf
- `Mod+Enter`: popout window, or the next tab to the right when the active group uses stacked tabs
- `Mod+Shift+Enter`: split
- Week starts on Monday

Core Daily Notes template paths with or without `.md` are supported.

## Build

```bash
npm install
npm run build
```

Deploy to the currently open Obsidian vault:

```bash
npm run deploy
```

Or manually copy/symlink the built plugin files into the vault plugin directory:

```text
<vault>/.obsidian/plugins/popup-calendar
```

Obsidian needs `manifest.json`, `main.js`, and `styles.css`.
