import React, { useState } from 'react';
import { Check, Download, FolderOpen, Keyboard, Plus, Trash2, Upload } from 'lucide-react';
import { CATEGORY_NAME_MAX, FONT_STYLES, REMINDER_LEADS, THEMES } from '../utils/storage';

const SWATCHES = ['#8b7cf6', '#38bdf8', '#f59e0b', '#34d399', '#f472b6', '#fb7185', '#a3e635', '#94a3b8'];

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  );
}

function CategoryRow({ category, count, canDelete, onRename, onColor, onDelete }) {
  const [name, setName] = useState(category.name);
  const commit = () => {
    const clean = name.trim();
    if (!clean || clean === category.name) {
      setName(category.name);
      return;
    }
    if (!onRename(category.name, clean)) setName(category.name);
  };

  return (
    <div className="category-row">
      <label className="color-dot-input" style={{ background: category.color }} title="Change color">
        <input
          type="color"
          value={category.color}
          onChange={(e) => onColor(category.name, e.target.value)}
          aria-label={`Color for ${category.name}`}
        />
      </label>
      <input
        className="inline-input category-name"
        value={name}
        maxLength={CATEGORY_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setName(category.name);
            e.currentTarget.blur();
          }
        }}
        aria-label="Category name"
      />
      <span className="category-count">{count} {count === 1 ? 'task' : 'tasks'}</span>
      <button
        type="button"
        className="icon-btn icon-btn-sm danger"
        onClick={() => onDelete(category.name)}
        disabled={!canDelete}
        title={canDelete ? 'Delete category' : 'Keep at least one category'}
        aria-label={`Delete ${category.name}`}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

export default function SettingsPage({
  settings,
  tasks,
  onUpdateSettings,
  onAddCategory,
  onRenameCategory,
  onRecolorCategory,
  onDeleteCategory,
  onExportBackup,
  onImportBackup,
  onRequestDeleteAll,
  dataFile,
  onOpenDataFolder,
  isDesktop,
}) {
  const [newCategory, setNewCategory] = useState('');
  const taskCount = tasks.length;
  const countFor = (name) => tasks.filter((t) => t.category === name).length;

  const addCategory = (e) => {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    const color = SWATCHES[settings.categories.length % SWATCHES.length];
    if (onAddCategory({ name, color })) setNewCategory('');
  };

  return (
    <div className="page-enter settings-stack">
      <section className="card-panel">
        <h2 className="panel-heading">Typography Studio</h2>
        <p className="panel-subheading">Select a bundled display & UI font pairing tailored for your workspace.</p>
        <div className="option-grid">
          {FONT_STYLES.map((font) => {
            const selected = settings.font === font.id;
            return (
              <button
                key={font.id}
                type="button"
                className={`choice-card ${selected ? 'selected' : ''}`}
                onClick={() => onUpdateSettings({ font: font.id })}
                aria-pressed={selected}
              >
                <div>
                  <span className="choice-title" style={{ fontFamily: font.previewFont, fontSize: 16 }}>
                    {font.name}
                  </span>
                  <span className="choice-sub">{font.subtitle}</span>
                </div>
                {selected && <Check size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card-panel">
        <h2 className="panel-heading">Visual Theme</h2>
        <p className="panel-subheading">Crafted color palettes with synced native window chrome.</p>
        <div className="option-grid">
          {THEMES.map((theme) => {
            const selected = settings.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`choice-card ${selected ? 'selected' : ''}`}
                onClick={() => onUpdateSettings({ theme: theme.id })}
                aria-pressed={selected}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="theme-swatch" style={{ background: theme.swatch }} />
                  <div>
                    <span className="choice-title">{theme.name}</span>
                    <span className="choice-sub">{theme.subtitle}</span>
                  </div>
                </div>
                {selected && <Check size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card-panel">
        <h2 className="panel-heading">Categories</h2>
        <p className="panel-subheading">
          Rename, recolor, or add your own. Deleting a category moves its tasks to the first one in the list.
        </p>
        <div className="category-list">
          {settings.categories.map((c) => (
            <CategoryRow
              key={c.name}
              category={c}
              count={countFor(c.name)}
              canDelete={settings.categories.length > 1}
              onRename={onRenameCategory}
              onColor={onRecolorCategory}
              onDelete={onDeleteCategory}
            />
          ))}
        </div>
        <form className="category-add" onSubmit={addCategory}>
          <input
            className="inline-input"
            placeholder="New category name"
            value={newCategory}
            maxLength={CATEGORY_NAME_MAX}
            onChange={(e) => setNewCategory(e.target.value)}
            aria-label="New category name"
          />
          <button type="submit" className="btn-secondary" disabled={!newCategory.trim()}>
            <Plus size={14} />
            Add Category
          </button>
        </form>
      </section>

      <section className="card-panel">
        <h2 className="panel-heading">Reminders & Focus</h2>
        <p className="panel-subheading">Tasks with a due time get a reminder; the focus timer uses these lengths.</p>

        <div className="setting-row">
          <div>
            <h3>Remind me</h3>
            <p>How long before a task&apos;s due time to send the reminder.</p>
          </div>
          <select
            className="inline-input"
            value={settings.reminderLead}
            onChange={(e) => onUpdateSettings({ reminderLead: Number(e.target.value) })}
            aria-label="Reminder lead time"
          >
            {REMINDER_LEADS.map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'At the due time' : m === 60 ? '1 hour before' : `${m} minutes before`}
              </option>
            ))}
          </select>
        </div>

        <div className="setting-row">
          <div>
            <h3>Focus length</h3>
            <p>Minutes per focus round.</p>
          </div>
          <input
            type="number"
            className="inline-input number-input"
            min={5}
            max={90}
            value={settings.focusLength}
            onChange={(e) => onUpdateSettings({ focusLength: e.target.value })}
            onBlur={(e) => onUpdateSettings({ focusLength: Math.min(90, Math.max(5, Number(e.target.value) || 25)) })}
            aria-label="Focus length in minutes"
          />
        </div>

        <div className="setting-row">
          <div>
            <h3>Break length</h3>
            <p>Minutes of break after each round.</p>
          </div>
          <input
            type="number"
            className="inline-input number-input"
            min={1}
            max={30}
            value={settings.breakLength}
            onChange={(e) => onUpdateSettings({ breakLength: e.target.value })}
            onBlur={(e) => onUpdateSettings({ breakLength: Math.min(30, Math.max(1, Number(e.target.value) || 5)) })}
            aria-label="Break length in minutes"
          />
        </div>
      </section>

      <section className="card-panel">
        <h2 className="panel-heading">Behavior & Feedback</h2>
        <p className="panel-subheading">Fine-tune micro-interactions and desktop alerts.</p>

        <div className="setting-row">
          <div>
            <h3>Celebration Confetti</h3>
            <p>Trigger a subtle celebratory burst when completing tasks.</p>
          </div>
          <Switch checked={settings.confetti} onChange={(v) => onUpdateSettings({ confetti: v })} label="Celebration confetti" />
        </div>

        <div className="setting-row">
          <div>
            <h3>Desktop Notifications</h3>
            <p>Native notifications for reminders, focus sessions, and milestones.</p>
          </div>
          <Switch
            checked={settings.notifications}
            onChange={(v) => onUpdateSettings({ notifications: v })}
            label="Desktop notifications"
          />
        </div>
      </section>

      {isDesktop && (
        <section className="card-panel">
          <h2 className="panel-heading">Desktop</h2>
          <p className="panel-subheading">How Atelier runs on your computer.</p>

          <div className="setting-row">
            <div>
              <h3>Keep running in the tray</h3>
              <p>Closing the window hides it to the system tray so reminders keep working.</p>
            </div>
            <Switch
              checked={settings.closeToTray}
              onChange={(v) => onUpdateSettings({ closeToTray: v })}
              label="Keep running in the tray"
            />
          </div>

          <div className="setting-row">
            <div>
              <h3>Start with Windows</h3>
              <p>Launch quietly in the tray when you sign in.</p>
            </div>
            <Switch
              checked={settings.openAtLogin}
              onChange={(v) => onUpdateSettings({ openAtLogin: v })}
              label="Start with Windows"
            />
          </div>

          <div className="setting-row">
            <div>
              <h3>Global quick add</h3>
              <p>
                Press <span className="kbd">Ctrl</span> <span className="kbd">Shift</span> <span className="kbd">Space</span>{' '}
                anywhere to add a task, even when Atelier is hidden.
              </p>
            </div>
            <Switch
              checked={settings.globalShortcut}
              onChange={(v) => onUpdateSettings({ globalShortcut: v })}
              label="Global quick add shortcut"
            />
          </div>
        </section>
      )}

      <section className="card-panel">
        <h2 className="panel-heading">Data & Backups</h2>
        <p className="panel-subheading">Export or restore your workspace locally as JSON ({taskCount} stored tasks).</p>

        {dataFile && (
          <div className="setting-row">
            <div style={{ minWidth: 0 }}>
              <h3>Data Location</h3>
              <p>Saved automatically, with a daily backup kept for 7 days.</p>
              <p className="data-path" title={dataFile}>
                {dataFile}
              </p>
            </div>
            <button type="button" className="btn-secondary" onClick={onOpenDataFolder}>
              <FolderOpen size={15} />
              Open Folder
            </button>
          </div>
        )}

        <div className="setting-row">
          <div>
            <h3>Backup & Restore</h3>
            <p>Save your tasks, profile, and settings to a portable JSON file or restore from one.</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn-secondary" onClick={onImportBackup}>
              <Upload size={15} />
              Import
            </button>
            <button type="button" className="btn-secondary" onClick={onExportBackup}>
              <Download size={15} />
              Export
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <h3>Clear All Tasks</h3>
            <p>Permanently remove every task from local storage.</p>
          </div>
          <button type="button" className="btn-danger" onClick={onRequestDeleteAll} disabled={taskCount === 0}>
            <Trash2 size={15} />
            Delete All
          </button>
        </div>
      </section>

      <section className="card-panel">
        <h2 className="panel-heading">
          <Keyboard size={17} className="inline-icon" /> Keyboard Shortcuts
        </h2>
        <div className="shortcut-grid">
          <span><span className="kbd">Ctrl</span> <span className="kbd">K</span></span><span>Command palette</span>
          <span><span className="kbd">Ctrl</span> <span className="kbd">N</span></span><span>New task</span>
          <span><span className="kbd">Ctrl</span> <span className="kbd">Shift</span> <span className="kbd">Space</span></span><span>Global quick add (desktop)</span>
          <span><span className="kbd">Esc</span></span><span>Close dialogs</span>
        </div>
      </section>
    </div>
  );
}
