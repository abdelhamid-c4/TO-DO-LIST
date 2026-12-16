import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Flame,
  Lock,
  Mail,
  RotateCcw,
  Save,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  CalendarDays,
  Timer,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import { BIO_MAX, fileToAvatarDataUrl } from '../utils/storage';
import { ACHIEVEMENTS, computeHeatmap, computeProfileStats, formatMinutes } from '../utils/stats';
import { fromDateKey } from '../utils/dates';

const FIELDS = ['name', 'email', 'role', 'bio', 'avatar', 'dailyGoal'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfilePage({ profile, tasks, categories, sessions, onSaveProfile, onNotify }) {
  const [draft, setDraft] = useState(() => ({ ...profile }));
  const fileRef = useRef(null);

  const stats = useMemo(
    () => computeProfileStats(tasks, { categories, sessions }),
    [tasks, categories, sessions]
  );
  const heatmap = useMemo(() => computeHeatmap(tasks), [tasks]);
  const isDirty = FIELDS.some((k) => draft[k] !== profile[k]);
  const emailInvalid = draft.email.trim() !== '' && !EMAIL_RE.test(draft.email.trim());
  const nameMissing = draft.name.trim() === '';

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const handleAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const avatar = await fileToAvatarDataUrl(file);
      setDraft((d) => ({ ...d, avatar }));
    } catch (err) {
      onNotify(err.message);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (nameMissing || emailInvalid) return;
    const next = {
      ...profile,
      name: draft.name.trim(),
      email: draft.email.trim(),
      role: draft.role.trim() || 'Personal Studio',
      bio: draft.bio.trim().slice(0, BIO_MAX),
      avatar: draft.avatar,
      dailyGoal: Number(draft.dailyGoal),
    };
    onSaveProfile(next);
    setDraft(next);
  };

  const memberSince = new Date(profile.joinedAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const goal = Number(draft.dailyGoal) || 1;
  const goalPercent = Math.min(100, Math.round((stats.doneToday / goal) * 100));
  const maxDay = Math.max(1, ...stats.last7.map((d) => d.count));
  const weekTotal = stats.last7.reduce((sum, d) => sum + d.count, 0);
  const maxCat = Math.max(1, ...stats.byCategory.map((c) => c.total));
  const unlocked = ACHIEVEMENTS.filter((a) => a.test(stats)).length;

  return (
    <div className="page-enter profile-page">
      {/* IDENTITY HERO */}
      <section className="profile-hero">
        <div className="profile-avatar-wrap">
          <Avatar name={draft.name} src={draft.avatar} size={96} className="avatar-xl" />
          <button
            type="button"
            className="avatar-edit"
            onClick={() => fileRef.current?.click()}
            aria-label="Change profile photo"
            title="Change photo"
          >
            <Camera size={15} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleAvatarPick}
          />
        </div>

        <div className="profile-identity">
          <div className="profile-level">
            <Trophy size={12} />
            Level {stats.level}
          </div>
          <h2 className="profile-name">{draft.name.trim() || 'User'}</h2>
          <p className="profile-role">{draft.role.trim() || 'Personal Studio'}</p>
          {draft.bio.trim() && <p className="profile-bio">{draft.bio.trim()}</p>}
          <div className="profile-meta">
            {draft.email.trim() && (
              <span>
                <Mail size={12} />
                {draft.email.trim()}
              </span>
            )}
            <span>
              <CalendarDays size={12} />
              Member since {memberSince}
            </span>
          </div>
        </div>

        <div className="level-box">
          <span className="level-box-label">Next level</span>
          <div className="meter" role="progressbar" aria-valuenow={stats.levelProgress} aria-valuemin={0} aria-valuemax={100}>
            <div className="meter-fill" style={{ width: `${stats.levelProgress}%` }} />
          </div>
          <span className="level-box-foot">
            {10 - (stats.completed % 10)} more {10 - (stats.completed % 10) === 1 ? 'task' : 'tasks'} to level {stats.level + 1}
          </span>
        </div>
      </section>

      {/* KPI ROW */}
      <section className="stats-grid">
        <StatTile icon={CheckCircle2} tone="success" title="Completed" value={stats.completed} foot={`of ${stats.total} tracked`} />
        <StatTile icon={TrendingUp} title="Completion Rate" value={`${stats.rate}%`} foot="All-time" />
        <StatTile icon={Flame} tone="warning" title="Current Streak" value={stats.currentStreak} foot={stats.currentStreak === 1 ? 'day' : 'days'} />
        <StatTile icon={Award} title="Best Streak" value={stats.bestStreak} foot={stats.bestStreak === 1 ? 'day' : 'days'} />
      </section>

      {/* YEAR HEATMAP */}
      <section className="card-panel heatmap-panel">
        <div className="panel-row">
          <div>
            <h2 className="panel-heading">Activity</h2>
            <p className="panel-subheading" style={{ marginBottom: 0 }}>
              {heatmap.total} tasks completed on {heatmap.activeDays} days in the last year
            </p>
          </div>
          <div className="goal-figure">
            <Timer size={16} />
            <strong>{formatMinutes(stats.focusWeek)}</strong>
            <span>focus this week</span>
          </div>
        </div>
        <Heatmap data={heatmap} />
      </section>

      <div className="profile-grid">
        {/* EDIT FORM */}
        <section className="card-panel">
          <h2 className="panel-heading">Edit Profile</h2>
          <p className="panel-subheading">Stored locally on this device only.</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="profile-name">Display Name</label>
              <input
                id="profile-name"
                type="text"
                maxLength={40}
                value={draft.name}
                onChange={set('name')}
                aria-invalid={nameMissing}
              />
              {nameMissing && <span className="field-error">A display name is required</span>}
            </div>

            <div className="field-grid">
              <div className="field">
                <label htmlFor="profile-role">Role / Workspace Label</label>
                <input
                  id="profile-role"
                  type="text"
                  maxLength={40}
                  placeholder="e.g., Creative Lead, Student"
                  value={draft.role}
                  onChange={set('role')}
                />
              </div>

              <div className="field">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  placeholder="example@email.com"
                  value={draft.email}
                  onChange={set('email')}
                  aria-invalid={emailInvalid}
                />
                {emailInvalid && <span className="field-error">That email doesn&apos;t look right</span>}
              </div>
            </div>

            <div className="field">
              <label htmlFor="profile-bio">
                Short Bio
                <span className="field-counter">
                  {draft.bio.length}/{BIO_MAX}
                </span>
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                maxLength={BIO_MAX}
                placeholder="What are you working toward?"
                value={draft.bio}
                onChange={set('bio')}
              />
            </div>

            <div className="field">
              <label htmlFor="profile-goal">
                Daily Goal
                <span className="field-counter">{draft.dailyGoal} tasks / day</span>
              </label>
              <input
                id="profile-goal"
                type="range"
                min={1}
                max={20}
                className="range"
                value={draft.dailyGoal}
                onChange={(e) => setDraft((d) => ({ ...d, dailyGoal: Number(e.target.value) }))}
              />
            </div>

            {draft.avatar && (
              <div className="field">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setDraft((d) => ({ ...d, avatar: '' }))}
                >
                  <Trash2 size={14} />
                  Remove profile photo
                </button>
              </div>
            )}

            <div className="form-actions">
              {isDirty && <span className="unsaved-dot">Unsaved changes</span>}
              <button
                type="button"
                className="btn-secondary"
                disabled={!isDirty}
                onClick={() => setDraft({ ...profile })}
              >
                <RotateCcw size={14} />
                Discard
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={!isDirty || nameMissing || emailInvalid}
              >
                <Save size={15} />
                Save Profile
              </button>
            </div>
          </form>
        </section>

        <div className="profile-side">
          {/* DAILY GOAL */}
          <section className="card-panel">
            <div className="panel-row">
              <div>
                <h2 className="panel-heading">Today&apos;s Goal</h2>
                <p className="panel-subheading" style={{ marginBottom: 0 }}>
                  {stats.doneToday >= goal
                    ? 'Goal reached. Nicely done.'
                    : `${goal - stats.doneToday} to go`}
                </p>
              </div>
              <div className="goal-figure">
                <Target size={16} />
                <strong>{stats.doneToday}</strong>
                <span>/ {goal}</span>
              </div>
            </div>
            <div className="meter meter-lg" role="progressbar" aria-valuenow={goalPercent} aria-valuemin={0} aria-valuemax={100}>
              <div className="meter-fill" style={{ width: `${goalPercent}%` }} />
            </div>
          </section>

          {/* WEEKLY ACTIVITY */}
          <section className="card-panel">
            <div className="panel-row">
              <div>
                <h2 className="panel-heading">This Week</h2>
                <p className="panel-subheading" style={{ marginBottom: 0 }}>
                  Tasks completed per day
                </p>
              </div>
              <div className="goal-figure">
                <strong>{weekTotal}</strong>
                <span>total</span>
              </div>
            </div>

            <div className="week-chart" role="img" aria-label={`Completions over the last 7 days: ${stats.last7.map((d) => `${d.label} ${d.count}`).join(', ')}`}>
              {stats.last7.map((d) => (
                <div key={d.key} className={`week-col ${d.isToday ? 'is-today' : ''}`} tabIndex={0}>
                  <div className="week-tooltip">
                    <strong>{d.count}</strong> {d.count === 1 ? 'task' : 'tasks'}
                    <span>{d.full}</span>
                  </div>
                  <div className="week-track">
                    <div
                      className="week-bar"
                      style={{ height: d.count ? `${Math.max(6, (d.count / maxDay) * 100)}%` : 0 }}
                    />
                  </div>
                  <span className="week-label">{d.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* CATEGORY BREAKDOWN */}
          <section className="card-panel">
            <h2 className="panel-heading">By Category</h2>
            <p className="panel-subheading">Completed out of total</p>
            <div className="cat-list">
              {stats.byCategory.map((c) => (
                <div key={c.name} className="cat-row" title={`${c.name}: ${c.done} of ${c.total} completed`}>
                  <span className="cat-name">{c.name}</span>
                  <div className="cat-track">
                    <div className="cat-total" style={{ width: `${(c.total / maxCat) * 100}%` }}>
                      <div
                        className="cat-done"
                        style={{ width: c.total ? `${(c.done / c.total) * 100}%` : 0 }}
                      />
                    </div>
                  </div>
                  <span className="cat-value">
                    {c.done}/{c.total}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* ACHIEVEMENTS */}
      <section className="card-panel" style={{ marginTop: 20 }}>
        <div className="panel-row" style={{ marginBottom: 18 }}>
          <div>
            <h2 className="panel-heading">Achievements</h2>
            <p className="panel-subheading" style={{ marginBottom: 0 }}>
              {unlocked} of {ACHIEVEMENTS.length} unlocked
            </p>
          </div>
        </div>
        <div className="achievement-grid">
          {ACHIEVEMENTS.map((a) => {
            const earned = a.test(stats);
            return (
              <div key={a.id} className={`achievement ${earned ? 'earned' : ''}`}>
                <div className="achievement-icon">
                  {earned ? <Trophy size={17} /> : <Lock size={15} />}
                </div>
                <div>
                  <strong>{a.title}</strong>
                  <span>{a.desc}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Heatmap({ data }) {
  return (
    <div className="heatmap-scroll">
      <div className="heatmap" role="img" aria-label={`Completion heatmap: ${data.total} tasks over the last year`}>
        <div className="heatmap-months" aria-hidden="true">
          {data.months.map((m) => (
            <span key={`${m.index}-${m.label}`} style={{ gridColumn: m.index + 1 }}>
              {m.label}
            </span>
          ))}
        </div>
        <div className="heatmap-days" aria-hidden="true">
          <span>Mon</span>
          <span />
          <span>Wed</span>
          <span />
          <span>Fri</span>
          <span />
          <span />
        </div>
        <div className="heatmap-grid">
          {data.columns.map((col) =>
            col.map((cell) => (
              <span
                key={cell.key}
                className={`heat-cell lvl-${cell.level} ${cell.future ? 'is-future' : ''}`}
                title={
                  cell.future
                    ? ''
                    : `${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} · ${fromDateKey(cell.key).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}`
                }
              />
            ))
          )}
        </div>
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        Less
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`heat-cell lvl-${l}`} />
        ))}
        More
      </div>
    </div>
  );
}

function StatTile({ icon: Icon, title, value, foot, tone }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-title">{title}</span>
        <div className={`stat-icon ${tone ? `tone-${tone}` : ''}`}>
          <Icon size={16} />
        </div>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">{foot}</div>
    </div>
  );
}
