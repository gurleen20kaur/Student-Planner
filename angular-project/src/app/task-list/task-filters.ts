import { addHours, endOfDay, isBefore, isSameDay, startOfDay } from 'date-fns';
import { Priority, Status, Task } from '../models/task.model';

export type StatusFilter = Status | 'All';
/** 'None' matches tasks with no priority set. */
export type PriorityFilter = Priority | 'None' | 'All';
export type SortKey = 'dueDate' | 'priority' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

export interface TaskQuery {
  status: StatusFilter;
  priority: PriorityFilter;
  search: string;
  sortBy: SortKey;
  direction: SortDirection;
}

export const DEFAULT_QUERY: TaskQuery = {
  status: 'All',
  priority: 'All',
  search: '',
  sortBy: 'createdAt',
  direction: 'asc',
};

export type DueState = 'overdue' | 'today' | null;

/** Overdue or due today, judged by calendar day. Done tasks and tasks without a due date are never flagged. */
export function dueState(task: Task, now: Date = new Date()): DueState {
  if (!task.dueDate || task.status === 'Done') return null;
  if (isSameDay(task.dueDate, now)) return 'today';
  if (isBefore(startOfDay(task.dueDate), startOfDay(now))) return 'overdue';
  return null;
}

/**
 * Unfinished tasks whose due day touches the next 24 hours, soonest first.
 * Due dates have no time, so a task due today or tomorrow counts; overdue ones are left to the red highlight.
 */
export function dueSoon(tasks: readonly Task[], now: Date = new Date()): Task[] {
  const limit = addHours(now, 24);
  return tasks
    .filter(t => t.dueDate && t.status !== 'Done' && !isBefore(endOfDay(t.dueDate), now) && !isBefore(limit, startOfDay(t.dueDate)))
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime());
}

/** Snackbar text for {@link dueSoon}: names up to two tasks, then counts the rest. */
export function reminderText(due: readonly Task[]): string {
  const names = due.slice(0, 2).map(t => `“${t.title}”`).join(', ');
  const more = due.length > 2 ? ` and ${due.length - 2} more` : '';
  return `${due.length === 1 ? '1 task is' : `${due.length} tasks are`} due within 24 hours: ${names}${more}`;
}

export function filterTasks(tasks: readonly Task[], query: Pick<TaskQuery, 'status' | 'priority' | 'search'>): Task[] {
  const term = query.search.trim().toLowerCase();
  return tasks.filter(t => {
    if (query.status !== 'All' && t.status !== query.status) return false;
    if (query.priority === 'None' && t.priority) return false;
    if (query.priority !== 'All' && query.priority !== 'None' && t.priority !== query.priority) return false;
    if (term && !t.title.toLowerCase().includes(term)) return false;
    return true;
  });
}

const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

/**
 * Sorts a copy of the list.
 * asc means: earliest due date, highest priority, oldest created first.
 * Tasks missing the sort value (no due date, no priority) always go last, whichever direction.
 * Ties keep creation order.
 */
export function sortTasks(tasks: readonly Task[], sortBy: SortKey, direction: SortDirection): Task[] {
  const sign = direction === 'asc' ? 1 : -1;
  const value = (t: Task): number | undefined => {
    switch (sortBy) {
      case 'dueDate': return t.dueDate?.getTime();
      case 'priority': return t.priority ? PRIORITY_RANK[t.priority] : undefined;
      case 'createdAt': return t.createdAt.getTime();
    }
  };

  return [...tasks].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (va === undefined && vb === undefined) return a.createdAt.getTime() - b.createdAt.getTime();
    if (va === undefined) return 1;
    if (vb === undefined) return -1;
    if (va !== vb) return (va - vb) * sign;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

export function applyQuery(tasks: readonly Task[], query: TaskQuery): Task[] {
  return sortTasks(filterTasks(tasks, query), query.sortBy, query.direction);
}
