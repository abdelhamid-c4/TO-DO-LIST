<div align="center">

<img src="assets/icon.png" alt="Atelier To-Do icon" width="112" height="112">

# Atelier To-Do

**A calm desktop task studio: capture, plan, focus, and look back at your week.**

Built with Electron and React. Your data stays on your computer: no account, no server.

![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-61%20passing-2EA043)
![Platform](https://img.shields.io/badge/platform-Windows-0078D6?logo=windows&logoColor=white)
![Version](https://img.shields.io/badge/version-3.0.0-8B5CF6)

<img src="docs/screenshots/dashboard.png" alt="Atelier To-Do dashboard" width="860">

</div>

---

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Quick add syntax](#quick-add-syntax)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Data and backups](#data-and-backups)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Authors](#authors)

---

## Features

### Capture
- **Natural-language quick add**: type `Call mom tomorrow 6pm #Personal !high every week` and the date, time, category, priority and repeat are filled in for you.
- **Global quick add**: press `Ctrl + Shift + Space` from any app, even when Atelier is hidden in the tray.
- **Command palette** (`Ctrl + K`): find any task or page, switch theme or font, start a focus session.

### Plan
- **Due dates, times and reminders**: a Windows notification arrives before a task is due.
- **Repeating tasks**: daily, weekdays, weekly or monthly. Completing one schedules the next.
- **Calendar view**: a month grid. Drag a task to another day to reschedule it.
- **Subtasks** with a progress bar, **snooze**, **drag to reorder**, and **bulk actions** (complete, snooze, move, delete).
- **Custom categories** with your own colors.

### Focus
- **Focus timer (Pomodoro)**: start it from any task. Minutes are logged to the task and to your stats.

### Reflect
- **Weekly review**: what you finished, what slipped, on-time rate and where your focus time went.
- **Profile**: a year-long activity heatmap, a daily goal, weekly chart and 10 achievements.

### Desktop
- **System tray**, **start with Windows**, and **keep running in the tray** when the window is closed.
- **4 color themes × 4 font styles**, all fonts bundled for offline use.
- **Windows installer** built with electron-builder.

---

## Screenshots

| Dashboard | Tasks |
| :---: | :---: |
| <img src="docs/screenshots/dashboard.png" alt="Dashboard" width="420"> | <img src="docs/screenshots/tasks.png" alt="Tasks page" width="420"> |
| **Calendar** | **Weekly review** |
| <img src="docs/screenshots/calendar.png" alt="Calendar" width="420"> | <img src="docs/screenshots/weekly-review.png" alt="Weekly review" width="420"> |
| **Profile and activity heatmap** | **Focus timer and quick add** |
| <img src="docs/screenshots/profile.png" alt="Profile" width="420"> | <img src="docs/screenshots/focus-timer.png" alt="Focus timer" width="420"> |
| **Settings** | **Global quick add window** |
| <img src="docs/screenshots/settings.png" alt="Settings" width="420"> | <img src="docs/screenshots/quick-add-window.png" alt="Quick add window" width="420"> |

---

## Getting started

### Requirements

- [Node.js](https://nodejs.org/) **20 LTS or newer** (tested with Node 22 and npm 10)
- Windows 10 or 11 for the installer and desktop features. The app also runs on macOS and Linux from source.

### Install and run

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
npm start
```

`npm start` bundles the interface with Vite into `dist/` and launches Electron.

### Development with hot reload

```bash
npm run dev:app
```

Opens the app in Electron with hot reload. `F12` opens DevTools and `Ctrl + R` reloads.

### Build the Windows installer

```bash
npm run dist
```

The installer is written to `release/Atelier To-Do Setup 3.0.0.exe`.

> **Note:** the installer is not code-signed, so Windows SmartScreen shows a warning the first time.
> Click **More info → Run anyway**.

---

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm start` | Builds the interface and launches the desktop app. |
| `npm run dev:app` | Runs the app in Electron with hot reload. |
| `npm run dev` | Starts the Vite dev server only, in the browser (desktop features are off). |
| `npm test` | Runs the full test suite once. |
| `npm run test:watch` | Runs the tests in watch mode. |
| `npm run build` | Builds the interface into `dist/`. |
| `npm run launch` | Launches Electron with the existing `dist/` build, without rebuilding. |
| `npm run dist` | Builds the Windows installer into `release/`. |
| `npm run dist:dir` | Builds an unpacked app into `release/win-unpacked/` (faster, for testing). |
| `npm run icons` | Regenerates the app and tray icons in `assets/`. |
| `npm run check` | Syntax-checks the Electron main-process files. |

---

## Keyboard shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open the command palette |
| `Ctrl + N` | New task |
| `Ctrl + Shift + Space` | Global quick add, from any app |
| `Esc` | Close the open dialog or palette |

On macOS, use `Cmd` instead of `Ctrl`.

---

## Quick add syntax

Type a sentence in the quick add bar. Everything that is not a keyword becomes the title.

| You type | It sets |
| :--- | :--- |
| `today`, `tomorrow`, `friday`, `next week`, `in 3 days`, `dec 20` | Due date |
| `6pm`, `18:30`, `noon`, `tonight` | Due time |
| `#Work`, `#Personal` | Category |
| `!low`, `!medium`, `!high`, `!urgent`, or `!1` (urgent) to `!4` (low) | Priority |
| `daily`, `every weekday`, `every monday`, `every week`, `monthly` | Repeat |

Example: `Team sync every monday 9am #Work !medium`

---

## Architecture

```text
┌──────────────────────┐     ┌──────────────────────┐     ┌──────────────────────┐     ┌──────────────────────┐
│  Interface (React)   │ ──▶ │   Preload bridge     │ ──▶ │  Electron main       │ ──▶ │  atelier-data.json   │
│  pages, cards,       │     │   small, fixed list  │     │  windows, tray,      │     │  + 7 daily backups   │
│  calendar, timer     │     │   of safe calls      │     │  shortcut, saving    │     │  in AppData          │
└──────────────────────┘     └──────────────────────┘     └──────────────────────┘     └──────────────────────┘
```

- The interface runs **sandboxed** with **context isolation**. It has no direct access to Node.js or the file system.
- The preload script exposes a short list of named functions through `contextBridge`.
- The main process checks that every request comes from the app's own page before acting on it.
- The production build sets a **Content Security Policy**, so only the app's own code can run.

---

## Project structure

```text
├── main.js                 # Electron main process: windows, IPC handlers, app lifecycle
├── preload.js              # Safe bridge between the interface and the main process
├── electron/
│   ├── store.js            # File-backed data store: atomic writes, backups, recovery
│   ├── desktop.js          # Tray, quick add window, global shortcut, start with Windows
│   └── window-state.js     # Remembers window size and position
├── src/
│   ├── App.jsx             # Root component
│   ├── main.jsx            # Entry point (main window or quick add window)
│   ├── components/         # TaskCard, TaskModal, QuickAddBar, FocusTimer, Sidebar…
│   ├── pages/              # Dashboard, Tasks, Calendar, Review, Profile, Settings
│   ├── hooks/              # useTasks, useReminders, useFocusTimer, usePersistence…
│   ├── context/            # Shared task actions
│   ├── quick/              # The small global quick add window
│   ├── utils/              # Dates, quick add parser, repeats, stats, storage
│   └── styles/             # Design system and fonts
├── tests/                  # Vitest test suites
├── scripts/                # Dev runner and icon generator
├── assets/                 # App and tray icons
└── docs/screenshots/       # Images used in this README
```

---

## Data and backups

- Everything is saved automatically to `atelier-data.json` in the app's data folder:
  - Windows: `%APPDATA%\to-do-list`
  - macOS: `~/Library/Application Support/to-do-list`
- **Settings → Data & Backups → Open Folder** opens it.
- Saves are **atomic**: a temporary file is written, then swapped in, so a crash can't leave a half-written file.
- One backup per day is kept in `backups/` (the last 7 days). If the data file is damaged, it is set aside as `atelier-data.json.corrupt-*` and the newest backup is loaded automatically.
- **Settings → Data & Backups → Export / Import** moves your data between computers. An import can be undone from the notification that follows.
- Data from older versions (stored in `localStorage`) is migrated on first launch.

---

## Testing

```bash
npm test
```

61 tests in 5 suites, run with [Vitest](https://vitest.dev/) and [Testing Library](https://testing-library.com/):

| Suite | Covers |
| :--- | :--- |
| `quickAdd.test.js` | The natural-language quick add parser |
| `recurrence.test.js` | Repeating tasks and next-date rules |
| `stats.test.js` | Profile stats, achievements, heatmap and weekly review |
| `store.test.js` | The file store: atomic saves, backups and recovery |
| `app.test.jsx` | The main screens, rendered as a user would use them |

---

## Troubleshooting

- **Blank window after `npm run launch`**: run `npm run build` (or `npm start`) first so `dist/` exists.
- **Electron fails to start after copying `node_modules` from another computer**: delete `node_modules` and run `npm install` again.
- **The global shortcut doesn't work**: another app may already use `Ctrl + Shift + Space`. You can turn the shortcut off in **Settings → Desktop**.

---

## Roadmap

- [ ] Code-signed installer and automatic updates
- [ ] French and Arabic interfaces
- [ ] Optional, encrypted sync between computers

---

## Authors

Made by **Abdelhamid Bouhamdane** and **Youssef El Boudani**,
students at the **École Nationale Supérieure de l'Intelligence Artificielle et Sciences des Données – Taroudant**.

---

## License

No license has been chosen yet. Until one is added, all rights are reserved by the authors.
