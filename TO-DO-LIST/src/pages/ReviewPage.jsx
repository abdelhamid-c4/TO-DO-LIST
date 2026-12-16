import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Minus,
  Timer,
  Trophy,
} from 'lucide-react';
import TaskCard from '../components/TaskCard';
import { addDays, fromDateKey, getToday, startOfWeek } from '../utils/dates';
import { computeWeekReview, formatMinutes } from '../utils/stats';

function Delta({ value, unit = '' }) {
  if (value === 0) {
    return (
      <span className="delta delta-flat">
        <Minus size={12} /> same as last week
      </span>
    );
  }
  const up = value > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`delta ${up ? 'delta-up' : 'delta-down'}`}>
      <Icon size={12} />
      {up ? '+' : '−'}
      {Math.abs(value)}
      {unit} vs last week
    </span>
  );
}

export default function ReviewPage({ tasks, sessions }) {
  const thisWeek = startOfWeek(getToday());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const review = useMemo(() => computeWeekReview(tasks, sessions, weekStart), [tasks, sessions, weekStart]);

  const fmt = (key, opts) => fromDateKey(key).toLocaleDateString('en-US', opts);
  const rangeLabel = `${fmt(review.weekStart, { month: 'short', day: 'numeric' })} – ${fmt(review.weekEnd, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
  const weekName =
    weekStart === thisWeek ? 'This week' : weekStart === addDays(thisWeek, -7) ? 'Last week' : 'Week of';
  const maxDay = Math.max(1, ...review.days.map((d) => d.count));
  const maxCat = Math.max(1, ...review.byCategory.map((c) => c.count));

  return (
    <div className="page-enter review-page">
      <div className="calendar-head">
        <div>
          <span className="eyebrow">{weekName}</span>
          <h2 className="calendar-title">{rangeLabel}</h2>
        </div>
        <div className="toolbar">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setWeekStart(thisWeek)}
            disabled={weekStart === thisWeek}
          >
            This week
          </button>
          <button type="button" className="icon-btn" onClick={() => setWeekStart((w) => addDays(w, -7))} aria-label="Previous week">
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setWeekStart((w) => addDays(w, 7))}
            disabled={weekStart >= thisWeek}
            aria-label="Next week"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Completed</span>
            <div className="stat-icon tone-success">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="stat-value">{review.completedCount}</div>
          <div className="stat-foot">
            <Delta value={review.delta} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Focus Time</span>
            <div className="stat-icon">
              <Timer size={16} />
            </div>
          </div>
          <div className="stat-value">{formatMinutes(review.focusMinutes)}</div>
          <div className="stat-foot">
            <Delta value={review.focusMinutes - review.previousFocus} unit="m" />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">On Time</span>
            <div className="stat-icon">
              <CalendarCheck size={16} />
            </div>
          </div>
          <div className="stat-value">{review.onTimeRate == null ? '—' : `${review.onTimeRate}%`}</div>
          <div className="stat-foot">of {review.dueCount} due this week</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Busiest Day</span>
            <div className="stat-icon tone-warning">
              <Trophy size={16} />
            </div>
          </div>
          <div className="stat-value stat-value-text">{review.busiest ? review.busiest.label : '—'}</div>
          <div className="stat-foot">
            {review.busiest ? `${review.busiest.count} completed` : 'No completions yet'}
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <section className="card-panel">
          <h2 className="panel-heading">Day by Day</h2>
          <p className="panel-subheading">Tasks completed each day</p>
          <div
            className="week-chart"
            role="img"
            aria-label={`Completions: ${review.days.map((d) => `${d.label} ${d.count}`).join(', ')}`}
          >
            {review.days.map((d) => (
              <div key={d.key} className={`week-col ${d.isToday ? 'is-today' : ''}`} tabIndex={0}>
                <div className="week-tooltip">
                  <strong>{d.count}</strong> {d.count === 1 ? 'task' : 'tasks'}
                  <span>{d.full}</span>
                </div>
                <div className="week-track">
                  <div className="week-bar" style={{ height: d.count ? `${Math.max(6, (d.count / maxDay) * 100)}%` : 0 }} />
                </div>
                <span className="week-label">{d.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card-panel">
          <h2 className="panel-heading">By Category</h2>
          <p className="panel-subheading">Where your completed work went</p>
          {review.byCategory.length === 0 ? (
            <p className="muted-note">Nothing completed this week yet.</p>
          ) : (
            <div className="cat-list">
              {review.byCategory.map((c) => (
                <div key={c.name} className="cat-row" title={`${c.name}: ${c.count}`}>
                  <span className="cat-name">{c.name}</span>
                  <div className="cat-track">
                    <div className="cat-done cat-solo" style={{ width: `${(c.count / maxCat) * 100}%` }} />
                  </div>
                  <span className="cat-value">{c.count}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section style={{ marginTop: 26 }}>
        <div className="section-header">
          <div>
            <h2>
              <AlertTriangle size={17} className="inline-icon warn" /> What Slipped
            </h2>
            <p>Due this week and still open</p>
          </div>
        </div>
        {review.slipped.length === 0 ? (
          <p className="muted-note">Nothing slipped. Everything due so far is done.</p>
        ) : (
          <div className="task-list">
            {review.slipped.map((t) => (
              <TaskCard key={t.id} task={t} compact />
            ))}
          </div>
        )}
      </section>

      <section style={{ marginTop: 26 }}>
        <div className="section-header">
          <div>
            <h2>
              <CheckCircle2 size={17} className="inline-icon ok" /> What You Finished
            </h2>
            <p>{review.completedCount} tasks completed</p>
          </div>
        </div>
        {review.completedCount === 0 ? (
          <p className="muted-note">No completed tasks in this week.</p>
        ) : (
          <div className="review-days">
            {review.days
              .filter((d) => d.items.length)
              .map((d) => (
                <div key={d.key} className="review-day">
                  <h3>{d.full}</h3>
                  <ul>
                    {d.items.map((t) => (
                      <li key={t.id}>
                        <CheckCircle2 size={14} />
                        <span>{t.title}</span>
                        <em>{t.category}</em>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
