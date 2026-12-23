import { CalendarEvent } from 'angular-calendar';
import { Priority, Task } from '../models/task.model';
import { BlockType, ScheduleBlock } from '../models/schedule-block.model';
import { occurrences } from '../schedule.service';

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

/** Palette choices for schedule blocks; the first matching type is the default. */
export const BLOCK_COLORS = [
  { name: 'Purple', value: '#4D2FA2' },
  { name: 'Green', value: '#81CD6A' },
  { name: 'Blue', value: '#73C5E2' },
  { name: 'Rose', value: '#D08093' },
] as const;
const TYPE_COLORS: Record<BlockType, string> = { class: '#4D2FA2', study: '#81CD6A', other: '#73C5E2' };

export function blockColor(block: Pick<ScheduleBlock, 'type' | 'color'>): string {
  return block.color ?? TYPE_COLORS[block.type];
}

/** One timed event per weekly occurrence of each block between `from` and `to`. */
export function blocksToEvents(blocks: readonly ScheduleBlock[], from: Date, to: Date): CalendarEvent<ScheduleBlock>[] {
  return blocks.flatMap(block => {
    const c = blockColor(block);
    const color: EventColor = { primary: c, secondary: `color-mix(in srgb, ${c} 30%, var(--c-cream))`, secondaryText: 'var(--c-ink)' };
    const title = block.title + (block.location ? ` · ${block.location}` : '');
    return occurrences(block, from, to).map(o => ({
      id: `${block.id}@${o.start.toISOString()}`,
      start: o.start,
      end: o.end,
      title,
      color,
      cssClass: 'cal-block',
      meta: block,
    }));
  });
}

export function isBlock(meta: Task | ScheduleBlock | undefined): meta is ScheduleBlock {
  return !!meta && 'dayOfWeek' in meta;
}
