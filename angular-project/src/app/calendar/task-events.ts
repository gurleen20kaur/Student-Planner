import { CalendarEvent } from 'angular-calendar';
import { Priority, Task } from '../models/task.model';

type EventColor = NonNullable<CalendarEvent['color']>;

// angular-calendar writes these into inline styles, so palette CSS variables work.
// Month dots use `primary`; week/day blocks use `secondary` as fill and `primary` as border.
export const PRIORITY_COLORS: Record<Priority | 'None', EventColor> = {
  High: { primary: 'var(--c-rose)', secondary: 'var(--c-rose-soft)', secondaryText: 'var(--c-ink)' },
  Medium: { primary: 'var(--c-accent)', secondary: 'color-mix(in srgb, var(--c-accent) 45%, var(--c-cream))', secondaryText: 'var(--c-ink)' },
  Low: { primary: 'var(--c-green)', secondary: 'color-mix(in srgb, var(--c-green) 45%, var(--c-cream))', secondaryText: 'var(--c-ink)' },
  None: { primary: 'var(--c-primary)', secondary: 'var(--c-surface)', secondaryText: 'var(--c-ink)' },
};

export const DONE_COLOR: EventColor = { primary: 'var(--c-line)', secondary: 'var(--c-surface)', secondaryText: 'var(--c-ink)' };
export const DONE_CLASS = 'cal-task-done';

/** One all-day event on the task's due date, or null when the task has no due date. */
export function taskToEvent(task: Task): CalendarEvent<Task> | null {
  if (!task.dueDate) return null;
  const done = task.status === 'Done';
  return {
    id: task.id,
    start: task.dueDate,
    allDay: true,
    title: (done ? '✓ ' : '') + task.title + (task.course ? ` · ${task.course}` : ''),
    color: done ? DONE_COLOR : PRIORITY_COLORS[task.priority ?? 'None'],
    cssClass: done ? DONE_CLASS : undefined,
    meta: task,
  };
}

export function tasksToEvents(tasks: readonly Task[]): CalendarEvent<Task>[] {
  return tasks.map(taskToEvent).filter((e): e is CalendarEvent<Task> => e !== null);
}
