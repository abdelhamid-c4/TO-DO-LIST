import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import Sidebar from './components/Sidebar';
import TaskModal from './components/TaskModal';
import CommandPalette from './components/CommandPalette';
import ConfirmModal from './components/ConfirmModal';
import FocusTimer from './components/FocusTimer';
import ToastStack from './components/ToastStack';
import Dashboard from './pages/Dashboard';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import ReviewPage from './pages/ReviewPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import { TaskActionsContext } from './context/TaskActions';
import useToasts from './hooks/useToasts';
import useTasks from './hooks/useTasks';
import usePersistence, { persistLocal } from './hooks/usePersistence';
import useReminders from './hooks/useReminders';
import useFocusTimer from './hooks/useFocusTimer';
import useDesktopBridge from './hooks/useDesktopBridge';
import {
  SESSIONS_MAX,
  THEMES,
  bootInfo,
  loadInitialProfile,
  loadInitialSessions,
  loadInitialSettings,
  normalizeProfile,
  normalizeSession,
  normalizeSettings,
  normalizeTask,
} from './utils/storage';
import { getToday } from './utils/dates';
import { formatMinutes } from './utils/stats';

const PAGE_META = {
  dashboard: { title: 'Dashboard', subtitle: 'Your daily command center' },
  tasks: { title: 'My Tasks', subtitle: 'Organize, filter, and prioritize everything' },
  calendar: { title: 'Calendar', subtitle: 'Your month at a glance' },
  upcoming: { title: 'Upcoming', subtitle: 'Scheduled activities on your horizon' },
  completed: { title: 'Completed', subtitle: 'Everything you have finished' },
  review: { title: 'Weekly Review', subtitle: 'What you finished, what slipped, and where your time went' },
  profile: { title: 'My Profile', subtitle: 'Personalize your studio identity' },
  settings: { title: 'Studio Settings', subtitle: 'Themes, categories, reminders, and backups' },
};

const isDesktop = Boolean(window.electronAPI);

export default function App() {
  const [profile, setProfile] = useState(loadInitialProfile);
  const [settings, setSettings] = useState(loadInitialSettings);
  const [sessions, setSessions] = useState(loadInitialSessions);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [modal, setModal] = useState({ open: false, editing: null, defaults: null });
  const [commandOpen, setCommandOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const { toasts, pushToast, dismissToast } = useToasts();

  const notify = useCallback(
    (title, body) => {
      if (settings.notifications) window.electronAPI?.sendNotification?.(title, body);
    },
    [settings.notifications]
  );

  const taskStore = useTasks({ settings, profile, notify, pushToast });
  const { tasks } = taskStore;

  usePersistence({ tasks, profile, settings, sessions }, pushToast);

  useReminders({
    tasks,
    reminderLead: settings.reminderLead,
    notify,
    pushToast,
    markReminded: taskStore.markReminded,
  });

  /* ---------- Focus timer ---------- */
  const timer = useFocusTimer({
    focusLength: Number(settings.focusLength) || 25,
    breakLength: Number(settings.breakLength) || 5,
    onFocusDone: ({ taskId, title, minutes, partial }) => {
      taskStore.addFocusMinutes(taskId, minutes);
      setSessions((prev) => [...prev, normalizeSession({ taskId, title, minutes, endedAt: Date.now() })].slice(-SESSIONS_MAX));
      if (partial) {
        pushToast(`Logged ${formatMinutes(minutes)} of focus on "${title}"`);
      } else {
        pushToast(`Focus round done: ${formatMinutes(minutes)} on "${title}". Take a break.`);
        notify('Focus round complete', `${formatMinutes(minutes)} on "${title}". Time for a ${settings.breakLength} min break.`);
      }
    },
    onBreakDone: () => notify('Break is over', 'Ready for another focus round?'),
  });

  const startFocus = useCallback(
    (task) => {
      if (timer.focus?.taskId === task.id && timer.focus.phase === 'focus') return;
      if (timer.focus?.phase === 'focus') timer.stop(); // logs the time spent on the previous task
      timer.start(task);
    },
    [timer]
  );

  /* ---------- Theme & shortcuts ---------- */
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', settings.theme);
    html.setAttribute('data-font', settings.font);
    html.setAttribute('data-platform', window.electronAPI?.platform || 'web');
    const activeTheme = THEMES.find((t) => t.id === settings.theme);
    window.electronAPI?.updateTitleBarOverlay?.({ symbolColor: activeTheme?.symbolColor || '#d4d4d8' });
  }, [settings.theme, settings.font]);

  useEffect(() => {
    if (bootInfo.recoveredFrom) {
      pushToast(`Your data file was damaged, so it was restored from backup ${bootInfo.recoveredFrom}`);
    }
  }, [pushToast]);

  const openNewTask = useCallback((defaults = null) => {
    setModal({ open: true, editing: null, defaults });
  }, []);

  const openEditTask = useCallback((task) => {
    setModal({ open: true, editing: task, defaults: null });
  }, []);

  const closeModal = useCallback(() => setModal({ open: false, editing: null, defaults: null }), []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (key === 'n') {
        e.preventDefault();
        openNewTask();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openNewTask]);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  /* ---------- Desktop bridge (tray, quick add window, prefs) ---------- */
  useDesktopBridge({
    tasks,
    settings,
    onQuickAdd: (payload) => {
      const created = taskStore.saveTask(normalizeTask(payload));
      if (created) pushToast(`Quick-added "${created.title}"`);
    },
    onCommand: (cmd) => {
      if (cmd === 'new-task') openNewTask();
      else if (cmd.startsWith('navigate:')) setCurrentPage(cmd.slice(9));
    },
    onError: pushToast,
  });

  /* ---------- Tasks ---------- */
  const handleSaveTask = useCallback(
    (payload) => {
      taskStore.saveTask(payload);
      closeModal();
    },
    [taskStore, closeModal]
  );

  const categoryColor = useCallback(
    (name) => settings.categories.find((c) => c.name === name)?.color || 'var(--text-muted)',
    [settings.categories]
  );

  const taskActions = useMemo(
    () => ({
      toggle: taskStore.toggleTask,
      edit: openEditTask,
      remove: taskStore.deleteTask,
      toggleSubtask: taskStore.toggleSubtask,
      snooze: taskStore.snoozeTasks,
      startFocus,
      focusTaskId: timer.focus && timer.focus.phase !== 'ready' ? timer.focus.taskId : null,
      categoryColor,
    }),
    [taskStore, openEditTask, startFocus, timer.focus, categoryColor]
  );

  const bulk = useMemo(
    () => ({
      complete: taskStore.completeTasks,
      remove: taskStore.deleteTasks,
      snooze: taskStore.snoozeTasks,
      move: taskStore.moveToCategory,
    }),
    [taskStore]
  );

  /* ---------- Categories ---------- */
  const nameTaken = (name, except) =>
    settings.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.name !== except);

  const addCategory = ({ name, color }) => {
    if (nameTaken(name)) {
      pushToast(`A category called "${name}" already exists`);
      return false;
    }
    updateSettings({ categories: [...settings.categories, { name, color }] });
    return true;
  };

  const renameCategory = (from, to) => {
    if (nameTaken(to, from)) {
      pushToast(`A category called "${to}" already exists`);
      return false;
    }
    updateSettings({ categories: settings.categories.map((c) => (c.name === from ? { ...c, name: to } : c)) });
    taskStore.renameCategory(from, to);
    return true;
  };

  const recolorCategory = (name, color) =>
    updateSettings({ categories: settings.categories.map((c) => (c.name === name ? { ...c, color } : c)) });

  const deleteCategory = (name) => {
    const remaining = settings.categories.filter((c) => c.name !== name);
    if (!remaining.length) return;
    const moved = tasks.filter((t) => t.category === name).length;
    updateSettings({ categories: remaining });
    taskStore.renameCategory(name, remaining[0].name);
    pushToast(moved ? `Deleted "${name}" and moved ${moved} tasks to ${remaining[0].name}` : `Deleted "${name}"`);
  };

  /* ---------- Profile & backups ---------- */
  const handleSaveProfile = useCallback(
    (nextProfile) => {
      const normalized = normalizeProfile(nextProfile);
      // On desktop the data file has room for photos; in the browser localStorage is the only store.
      if (!persistLocal('profile', JSON.stringify(normalized)) && !bootInfo.desktop) {
        pushToast('Could not save: that photo is too large');
        return;
      }
      setProfile(normalized);
      pushToast('Profile saved');
    },
    [pushToast]
  );

  const handleExportBackup = async () => {
    const payload = { exportedAt: new Date().toISOString(), profile, settings, tasks, sessions };
    if (window.electronAPI?.exportBackup) {
      const res = await window.electronAPI.exportBackup(payload);
      if (res?.error) pushToast(`Export failed: ${res.error}`);
      else if (!res?.canceled) pushToast('Backup exported successfully');
      return;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-todo-backup-${getToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Backup downloaded');
  };

  const handleImportBackup = async () => {
    if (!window.electronAPI?.importBackup) {
      pushToast('Import is available in the desktop app');
      return;
    }
    const res = await window.electronAPI.importBackup();
    if (res?.error) {
      pushToast(res.error);
      return;
    }
    if (res?.canceled || !res?.data) return;

    const previous = { tasks, profile, settings, sessions };
    const { data } = res;
    taskStore.replaceTasks(data.tasks.map(normalizeTask));
    if (data.profile) setProfile(normalizeProfile({ ...profile, ...data.profile }));
    if (data.settings) setSettings(normalizeSettings({ ...settings, ...data.settings }));
    if (Array.isArray(data.sessions)) setSessions(data.sessions.map(normalizeSession).slice(-SESSIONS_MAX));

    pushToast(`Imported ${data.tasks.length} tasks`, () => {
      taskStore.replaceTasks(previous.tasks);
      setProfile(previous.profile);
      setSettings(previous.settings);
      setSessions(previous.sessions);
    });
  };

  /* ---------- Derived lists ---------- */
  const today = getToday();
  const counts = useMemo(() => {
    const completed = tasks.filter((t) => t.completed).length;
    return {
      completed,
      pending: tasks.length - completed,
      upcoming: tasks.filter((t) => !t.completed && t.date > today).length,
    };
  }, [tasks, today]);

  const upcomingTasks = useMemo(() => tasks.filter((t) => !t.completed && t.date > today), [tasks, today]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

  const meta = PAGE_META[currentPage] || PAGE_META.dashboard;
  const listProps = {
    categories: settings.categories,
    onNewTask: () => openNewTask(),
    onReorder: taskStore.reorderTask,
    bulk,
  };

  return (
    <TaskActionsContext.Provider value={taskActions}>
      <div className={`app-shell ${timer.focus ? 'has-focus' : ''}`}>
        <div className="titlebar-strip" />

        <Sidebar
          currentPage={currentPage}
          onNavigate={setCurrentPage}
          counts={counts}
          profile={profile}
          onOpenCommand={() => setCommandOpen(true)}
        />

        <main className="main-workspace">
          <header className="top-header">
            <div className="header-titles">
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>

            <div className="header-actions no-drag">
              <button type="button" className="search-trigger" onClick={() => setCommandOpen(true)}>
                <span className="search-trigger-left">
                  <Search size={14} />
                  <span>Search or command...</span>
                </span>
                <span className="kbd">Ctrl K</span>
              </button>

              <button type="button" className="btn-primary" onClick={() => openNewTask()}>
                <Plus size={16} strokeWidth={2.4} />
                New Task
              </button>
            </div>
          </header>

          <div className="page-scroll">
            {currentPage === 'dashboard' && (
              <Dashboard
                tasks={tasks}
                profile={profile}
                categories={settings.categories}
                onNewTask={() => openNewTask()}
                onQuickAdd={taskStore.saveTask}
                onNavigate={setCurrentPage}
              />
            )}

            {currentPage === 'tasks' && (
              <TasksPage
                {...listProps}
                title="All Tasks"
                subtitle="Filter, sort, drag to reorder, or select several at once."
                tasks={tasks}
                emptyTitle="Nothing here yet"
                emptyDesc="Add a task to start building your studio."
                showStatusFilter
                onQuickAdd={taskStore.saveTask}
              />
            )}

            {currentPage === 'calendar' && (
              <CalendarPage
                tasks={tasks}
                categories={settings.categories}
                onReschedule={taskStore.rescheduleTask}
                onNewTaskOn={(date) => openNewTask({ date })}
              />
            )}

            {currentPage === 'upcoming' && (
              <TasksPage
                {...listProps}
                title="Upcoming Horizon"
                subtitle="Tasks scheduled after today."
                tasks={upcomingTasks}
                emptyTitle="Your upcoming horizon is open"
                emptyDesc="Schedule tasks with future due dates to plan your week ahead."
              />
            )}

            {currentPage === 'completed' && (
              <TasksPage
                {...listProps}
                title="Completed Archive"
                subtitle="Review everything you have accomplished."
                tasks={completedTasks}
                allowCustomSort={false}
                emptyTitle="No completed tasks yet"
                emptyDesc="Check off tasks as you finish them to build your completion streak."
              />
            )}

            {currentPage === 'review' && <ReviewPage tasks={tasks} sessions={sessions} />}

            {currentPage === 'profile' && (
              <ProfilePage
                profile={profile}
                tasks={tasks}
                categories={settings.categories}
                sessions={sessions}
                onSaveProfile={handleSaveProfile}
                onNotify={pushToast}
              />
            )}

            {currentPage === 'settings' && (
              <SettingsPage
                settings={settings}
                tasks={tasks}
                isDesktop={isDesktop}
                onUpdateSettings={updateSettings}
                onAddCategory={addCategory}
                onRenameCategory={renameCategory}
                onRecolorCategory={recolorCategory}
                onDeleteCategory={deleteCategory}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onRequestDeleteAll={() => setConfirmClearOpen(true)}
                dataFile={bootInfo.dataFile}
                onOpenDataFolder={async () => {
                  const res = await window.electronAPI?.openDataFolder?.();
                  if (res?.error) pushToast(res.error);
                }}
              />
            )}
          </div>
        </main>

        <FocusTimer
          focus={timer.focus}
          remaining={timer.remaining}
          running={timer.running}
          onPause={timer.pause}
          onResume={timer.resume}
          onStop={timer.stop}
          onSkipBreak={timer.skipBreak}
        />

        <TaskModal
          isOpen={modal.open}
          editingTask={modal.editing}
          defaults={modal.defaults}
          categories={settings.categories}
          onClose={closeModal}
          onSave={handleSaveTask}
        />

        <CommandPalette
          isOpen={commandOpen}
          onClose={() => setCommandOpen(false)}
          onNavigate={setCurrentPage}
          onNewTask={() => openNewTask()}
          onSetTheme={(theme) => updateSettings({ theme })}
          onSetFont={(font) => updateSettings({ font })}
          tasks={tasks}
          onToggleTask={taskStore.toggleTask}
          onStartFocus={startFocus}
        />

        <ConfirmModal
          isOpen={confirmClearOpen}
          title="Delete all tasks?"
          message="This will permanently clear every task in your local studio. Export a JSON backup first if you want to keep a copy."
          confirmLabel="Delete Everything"
          onCancel={() => setConfirmClearOpen(false)}
          onConfirm={() => {
            const previous = tasks;
            taskStore.replaceTasks([]);
            setConfirmClearOpen(false);
            pushToast('All tasks cleared', () => taskStore.replaceTasks(previous));
          }}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </TaskActionsContext.Provider>
  );
}
