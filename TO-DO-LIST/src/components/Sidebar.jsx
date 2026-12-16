import React from 'react';
import {
  LayoutDashboard,
  ListTodo,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  BarChart3,
  UserRound,
  SlidersHorizontal,
  Command,
  Sparkles,
} from 'lucide-react';
import Avatar from './Avatar';

export default function Sidebar({
  currentPage,
  onNavigate,
  counts,
  profile,
  onOpenCommand,
}) {
  const workspaceItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: null },
    { id: 'tasks', label: 'My Tasks', icon: ListTodo, badge: counts.pending },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays, badge: null },
    { id: 'upcoming', label: 'Upcoming', icon: CalendarClock, badge: counts.upcoming },
    { id: 'completed', label: 'Completed', icon: CheckCircle2, badge: counts.completed },
  ];

  const insightItems = [{ id: 'review', label: 'Weekly Review', icon: BarChart3 }];

  const preferenceItems = [
    { id: 'profile', label: 'My Profile', icon: UserRound },
    { id: 'settings', label: 'Studio Settings', icon: SlidersHorizontal },
  ];

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <Sparkles size={19} strokeWidth={2.2} />
        </div>
        <div className="brand-text">
          <span className="brand-title">Atelier</span>
          <span className="brand-tag">TO-DO STUDIO</span>
        </div>
      </div>

      <div>
        <div className="nav-section-label">Workspace</div>
        <nav className="nav-list">
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="nav-item-left">
                  <Icon size={17} strokeWidth={1.9} className="nav-icon" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div>
        <div className="nav-section-label">Studio</div>
        <nav className="nav-list">
          {[...insightItems, ...preferenceItems].map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="nav-item-left">
                  <Icon size={17} strokeWidth={1.9} className="nav-icon" />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className="shortcut-hint no-drag"
          onClick={onOpenCommand}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Command size={14} />
            Quick Palette
          </span>
          <span className="kbd">Ctrl K</span>
        </button>

        <button
          type="button"
          className={`user-pill no-drag ${currentPage === 'profile' ? 'active' : ''}`}
          onClick={() => onNavigate('profile')}
          title="Open your profile"
        >
          <Avatar name={profile.name} src={profile.avatar} size={36} />
          <div className="user-meta">
            <strong>{profile.name}</strong>
            <small>{profile.role || 'Personal Studio'}</small>
          </div>
        </button>
      </div>
    </aside>
  );
}
