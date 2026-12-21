import { isBefore, isSameDay, startOfDay } from 'date-fns';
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
