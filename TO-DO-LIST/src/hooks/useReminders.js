import { useEffect, useRef } from 'react';
import { formatTime } from '../utils/dates';

const CHECK_EVERY_MS = 20_000;
const STALE_AFTER_MS = 6 * 60 * 60 * 1000; // don't announce reminders more than 6h late

/**
 * Fires a reminder (toast + native notification) for tasks with a due time,
 * `settings.reminderLead` minutes before they are due. Each task/date/time is announced once;
 * the marker is saved on the task so restarts don't repeat it.
 */
export default function useReminders({ tasks, reminderLead, notify, pushToast, markReminded }) {
  const latest = useRef({});
  latest.current = { tasks, reminderLead, notify, pushToast, markReminded };

  useEffect(() => {
    const check = () => {
      const { tasks: list, reminderLead: lead, notify: send, pushToast: toast, markReminded: mark } = latest.current;
      const now = Date.now();
      const leadMs = lead * 60_000;
      const fire = [];
      const marks = [];

      list.forEach((t) => {
        if (t.completed || !t.time) return;
        const key = `${t.date}T${t.time}`;
        if (t.remindedFor === key) return;
        const dueAt = new Date(`${key}:00`).getTime();
        if (Number.isNaN(dueAt) || now < dueAt - leadMs) return;
        marks.push({ id: t.id, key });
        if (now - dueAt <= STALE_AFTER_MS) fire.push({ task: t, dueAt });
      });

      if (!marks.length) return;
      mark(marks);

      fire.forEach(({ task, dueAt }) => {
        const mins = Math.round((dueAt - now) / 60_000);
        const at = formatTime(task.time);
        const when = mins > 0 ? `is due in ${mins} min (${at})` : mins > -2 ? 'is due now' : `was due at ${at}`;
        toast(`Reminder: "${task.title}" ${when}`);
      });
      if (fire.length === 1) {
        const { task, dueAt } = fire[0];
        const late = now - dueAt > 2 * 60_000;
        send(dueAt > now ? `Due at ${formatTime(task.time)}` : late ? `Was due at ${formatTime(task.time)}` : 'Due now', task.title);
      } else if (fire.length > 1) {
        send(`${fire.length} tasks due`, fire.map((f) => f.task.title).join(', '));
      }
    };

    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, []);
}
