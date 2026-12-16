import React from 'react';
import { Coffee, Pause, Play, SkipForward, Square, Timer } from 'lucide-react';

const R = 26;
const C = 2 * Math.PI * R;

export default function FocusTimer({ focus, remaining, running, onPause, onResume, onStop, onSkipBreak }) {
  if (!focus) return null;

  const progress = focus.total ? 1 - remaining / focus.total : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const label = focus.phase === 'focus' ? 'Focus' : focus.phase === 'break' ? 'Break' : 'Ready';

  return (
    <aside className={`focus-widget phase-${focus.phase}`} aria-label="Focus timer">
      <div className="focus-ring">
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r={R} className="focus-ring-track" />
          <circle
            cx="32"
            cy="32"
            r={R}
            className="focus-ring-fill"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
          />
        </svg>
        <span className="focus-ring-icon">{focus.phase === 'break' ? <Coffee size={16} /> : <Timer size={16} />}</span>
      </div>

      <div className="focus-info">
        <span className="focus-phase">
          {label}
          {!running && focus.phase !== 'ready' && ' · paused'}
        </span>
        <strong className="focus-time">
          {mm}:{ss}
        </strong>
        <span className="focus-task" title={focus.title}>
          {focus.phase === 'ready' ? 'Break over. Start another round?' : focus.title}
        </span>
      </div>

      <div className="focus-controls">
        {running ? (
          <button type="button" className="icon-btn" onClick={onPause} aria-label="Pause" title="Pause">
            <Pause size={15} />
          </button>
        ) : (
          <button type="button" className="icon-btn" onClick={onResume} aria-label="Start" title="Start">
            <Play size={15} />
          </button>
        )}
        {focus.phase === 'break' && (
          <button type="button" className="icon-btn" onClick={onSkipBreak} aria-label="Skip break" title="Skip break">
            <SkipForward size={15} />
          </button>
        )}
        <button type="button" className="icon-btn danger" onClick={onStop} aria-label="Stop" title="Stop">
          <Square size={14} />
        </button>
      </div>
    </aside>
  );
}
