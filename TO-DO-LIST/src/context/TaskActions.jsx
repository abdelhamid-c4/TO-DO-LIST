import { createContext, useContext } from 'react';

/**
 * Task actions shared by every TaskCard (Dashboard, Tasks, Calendar, Review),
 * so pages don't have to thread a dozen callbacks through props.
 *
 * { toggle, edit, remove, toggleSubtask, snooze, startFocus, focusTaskId, categoryColor }
 */
export const TaskActionsContext = createContext(null);

export function useTaskActions() {
  const ctx = useContext(TaskActionsContext);
  if (!ctx) throw new Error('useTaskActions must be used inside <TaskActionsContext.Provider>');
  return ctx;
}
