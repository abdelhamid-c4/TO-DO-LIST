// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getToday, addDays } from '../src/utils/dates';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

// jsdom gaps
Element.prototype.scrollIntoView = () => {};

const today = getToday();

function seed(tasks = []) {
  localStorage.clear();
  localStorage.setItem('tasks', JSON.stringify(tasks));
  localStorage.setItem('profile', JSON.stringify({ name: 'Sam', dailyGoal: 3 }));
}

async function renderApp() {
  vi.resetModules(); // storage.js reads localStorage at import/boot
  const { default: App } = await import('../src/App');
  const user = userEvent.setup();
  render(<App />);
  return user;
}

const nav = (name) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

beforeEach(() => seed());
afterEach(() => cleanup());

describe('App smoke test', () => {
  it('renders the dashboard with the greeting', async () => {
    await renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /Sam/ })).toBeTruthy();
  });

  it('opens every page without crashing', async () => {
    seed([
      { id: 1, title: 'Due today', date: today, time: '09:00', category: 'Work' },
      { id: 2, title: 'Later', date: addDays(today, 3), subtasks: [{ id: 'a', title: 'step', done: true }] },
      { id: 3, title: 'Finished', date: today, completed: true, completedAt: Date.now() },
    ]);
    const user = await renderApp();

    for (const [link, heading] of [
      ['My Tasks', 'My Tasks'],
      ['Calendar', 'Calendar'],
      ['Upcoming', 'Upcoming'],
      ['Completed', 'Completed'],
      ['Weekly Review', 'Weekly Review'],
      ['My Profile', 'My Profile'],
      ['Studio Settings', 'Studio Settings'],
    ]) {
      await user.click(nav(link));
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeTruthy();
    }
  });
});

describe('Quick add', () => {
  it('parses natural language into a task', async () => {
    const user = await renderApp();
    const input = screen.getByRole('textbox', { name: 'Quick add task' });
    await user.type(input, 'Write report tomorrow 9am #Work !high');
    expect(screen.getByText('“Write report”')).toBeTruthy();
    await user.keyboard('{Enter}');

    await user.click(nav('My Tasks'));
    const card = screen.getByText('Write report').closest('article');
    expect(within(card).getByText('HIGH')).toBeTruthy();
    expect(within(card).getByText('Work')).toBeTruthy();
    expect(within(card).getByText(/Tomorrow · 9 AM/)).toBeTruthy();
  });
});

describe('Tasks', () => {
  it('creates a task with a checklist and ticks a step', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'New Task' }));
    await user.type(screen.getByLabelText('Task Title'), 'Plan trip');
    const step = screen.getByPlaceholderText('Add a step and press Enter');
    await user.type(step, 'Book flights{Enter}');
    await user.type(step, 'Book hotel{Enter}');
    await user.click(screen.getByRole('button', { name: 'Create Task' }));

    const card = screen.getByText('Plan trip').closest('article');
    const toggle = within(card).getByRole('button', { name: /0\/2/ });
    await user.click(toggle);
    await user.click(within(card).getByLabelText('Book flights'));
    expect(within(card).getByRole('button', { name: /1\/2/ })).toBeTruthy();
  });

  it('completing a repeating task schedules the next one', async () => {
    seed([{ id: 7, title: 'Water plants', date: today, repeat: 'daily' }]);
    const user = await renderApp();
    await user.click(nav('My Tasks'));
    const card = screen.getByText('Water plants').closest('article');
    await user.click(within(card).getByRole('button', { name: 'Mark as complete' }));

    // Active view now shows only the new instance, due tomorrow
    const cards = screen.getAllByText('Water plants');
    expect(cards).toHaveLength(1);
    expect(within(cards[0].closest('article')).getByText(/Tomorrow/)).toBeTruthy();

    // Undoing the completion removes the spawned copy again
    await user.click(screen.getByRole('tab', { name: 'All' }));
    const done = screen
      .getAllByText('Water plants')
      .map((el) => el.closest('article'))
      .find((a) => a.className.includes('is-completed'));
    await user.click(within(done).getByRole('button', { name: 'Mark as incomplete' }));
    expect(screen.getAllByText('Water plants')).toHaveLength(1);
  });

  it('snoozes a task to tomorrow', async () => {
    seed([{ id: 9, title: 'Call bank', date: today }]);
    const user = await renderApp();
    const card = screen.getByText('Call bank').closest('article');
    await user.click(within(card).getByRole('button', { name: 'Snooze' }));
    await user.click(screen.getByRole('menuitem', { name: 'Tomorrow' }));
    // Gone from today's focus on the dashboard
    expect(screen.queryByText('Call bank')).toBeNull();
  });

  it('bulk-selects and deletes, with undo', async () => {
    seed([
      { id: 1, title: 'One', date: today },
      { id: 2, title: 'Two', date: today },
      { id: 3, title: 'Three', date: today },
    ]);
    const user = await renderApp();
    await user.click(nav('My Tasks'));
    await user.click(screen.getByRole('button', { name: 'Select' }));
    await user.click(screen.getByLabelText('Select "One"'));
    await user.click(screen.getByLabelText('Select "Two"'));
    const bar = screen.getByRole('toolbar', { name: 'Bulk actions' });
    expect(within(bar).getByText(/2 selected/)).toBeTruthy();
    await user.click(within(bar).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('One')).toBeNull();
    expect(screen.getByText('Three')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'UNDO' }));
    expect(screen.getByText('One')).toBeTruthy();
  });
});

describe('Focus timer', () => {
  it('starts from a task card and logs time when stopped', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seed([{ id: 4, title: 'Deep work', date: today }]);
    const user = await renderApp();
    const card = screen.getByText('Deep work').closest('article');
    await user.click(within(card).getByRole('button', { name: 'Start focus timer' }));

    const widget = screen.getByRole('complementary', { name: 'Focus timer' });
    expect(within(widget).getByText('25:00')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(3 * 60 * 1000 + 500);
    });
    await user.click(within(widget).getByRole('button', { name: 'Stop' }));
    expect(screen.getByText(/Logged 3m of focus/)).toBeTruthy();
    vi.useRealTimers();
  });
});

describe('Settings', () => {
  it('adds a custom category that shows up in the filters', async () => {
    const user = await renderApp();
    await user.click(nav('Studio Settings'));
    await user.type(screen.getByLabelText('New category name'), 'Errands');
    await user.click(screen.getByRole('button', { name: 'Add Category' }));
    await user.click(nav('My Tasks'));
    expect(screen.getByRole('button', { name: 'Errands' })).toBeTruthy();
  });
});
