import React from 'react';
import {
  Layers,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Sparkles,
  Plus,
} from 'lucide-react';
import TaskCard from '../components/TaskCard';
import QuickAddBar from '../components/QuickAddBar';
import { getGreeting, getToday } from '../utils/dates';

const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99');

export default function Dashboard({ tasks, profile, categories, onNewTask, onQuickAdd, onNavigate }) {
  const today = getToday();
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const overdueTasks = tasks.filter((t) => !t.completed && t.date < today);
  const overdue = overdueTasks.length;
  const todayTasks = tasks.filter((t) => !t.completed && t.date === today).sort(byTime);

  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="page-enter">
      <section className="hero-banner">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <Sparkles size={13} />
            <span>{formattedDate}</span>
          </div>
          <h2 className="hero-title">
            {getGreeting()}, <em>{profile.name}</em>.
          </h2>
          <p className="hero-subtitle">
            {todayTasks.length > 0
              ? `You have ${todayTasks.length} focused ${
                  todayTasks.length === 1 ? 'task' : 'tasks'
                } scheduled for today.`
              : 'Your slate for today is clear. Capture a new priority or plan ahead.'}
          </p>
        </div>

        <div className="progress-ring-box">
          <svg width="72" height="72" className="progress-ring-svg">
            <defs>
              <linearGradient id="atelierRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--accent-primary)" />
                <stop offset="100%" stopColor="var(--accent-secondary)" />
              </linearGradient>
            </defs>
            <circle
              cx="36"
              cy="36"
              r={radius}
              strokeWidth="6"
              fill="none"
              className="progress-ring-track"
            />
            <circle
              cx="36"
              cy="36"
              r={radius}
              strokeWidth="6"
              fill="none"
              className="progress-ring-fill"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="progress-ring-label">
            <strong>{percent}%</strong>
            <span>Completion</span>
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Total Tasks</span>
            <div className="stat-icon">
              <Layers size={16} />
            </div>
          </div>
          <div className="stat-value">{total}</div>
          <div className="stat-foot">All tracked items</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Completed</span>
            <div className="stat-icon tone-success">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="stat-value">{completed}</div>
          <div className="stat-foot">Finished with focus</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">In Progress</span>
            <div className="stat-icon">
              <Clock3 size={16} />
            </div>
          </div>
          <div className="stat-value">{pending}</div>
          <div className="stat-foot">Remaining queue</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-title">Overdue</span>
            <div className={`stat-icon ${overdue > 0 ? 'tone-danger' : 'tone-success'}`}>
              <AlertCircle size={16} />
            </div>
          </div>
          <div className="stat-value">{overdue}</div>
          <div className="stat-foot">{overdue > 0 ? 'Needs attention' : 'Right on track'}</div>
        </div>
      </section>

      <QuickAddBar categories={categories} onAdd={onQuickAdd} />

      {overdue > 0 && (
        <section style={{ marginBottom: 28 }}>
          <div className="section-header">
            <div>
              <h2>Needs Attention</h2>
              <p>
                {overdue} overdue {overdue === 1 ? 'task' : 'tasks'}. Finish or reschedule them.
              </p>
            </div>
          </div>
          <div className="task-list">
            {overdueTasks.map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-header">
          <div>
            <h2>Today&apos;s Focus</h2>
            <p>Active tasks due today</p>
          </div>
          {tasks.length > 0 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onNavigate('tasks')}
            >
              View All Tasks
            </button>
          )}
        </div>

        {todayTasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Sparkles size={22} />
            </div>
            <h3>{tasks.length === 0 ? 'Your studio is empty' : 'Nothing left for today'}</h3>
            <p>Enjoy the calm, or add a new task for today to keep your momentum going.</p>
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: 6 }}
              onClick={onNewTask}
            >
              <Plus size={16} />
              Add Today&apos;s Task
            </button>
          </div>
        ) : (
          <div className="task-list">
            {todayTasks.map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
