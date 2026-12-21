import { Injectable, inject } from '@angular/core';
import { Priority, PRIORITIES, Status, STATUSES, Task } from './models/task.model';
import { UserService } from './user.service';

/**
 * Where TaskListService keeps tasks between visits.
 * Swap the provider for a backend-backed implementation later without touching the service.
 */
@Injectable({ providedIn: 'root', useFactory: () => inject(LocalStorageTaskStorage) })
export abstract class TaskStorage {
  /** Returns the saved tasks, or an empty list if nothing valid is saved. Never throws. */
  abstract load(): Task[];
  /** Saves the full task list. Never throws. */
  abstract save(tasks: Task[]): void;
}

/** Base key; each signed-in user's tasks live under `${TASKS_STORAGE_KEY}:${userId}`. */
export const TASKS_STORAGE_KEY = 'student-planner.tasks.v1';

@Injectable({ providedIn: 'root' })
export class LocalStorageTaskStorage extends TaskStorage {
  private readonly users = inject(UserService);

  load(): Task[] {
    const key = this.users.storageKey(TASKS_STORAGE_KEY);
    if (!key) return [];
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return [];
    }
    if (!raw) return [];

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.warn('Saved tasks were unreadable and have been ignored.');
      return [];
    }
    if (!Array.isArray(parsed)) return [];

    return parsed.map(reviveTask).filter((t): t is Task => t !== null);
  }

  save(tasks: Task[]): void {
    const key = this.users.storageKey(TASKS_STORAGE_KEY);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(tasks));
    } catch {
      console.warn('Tasks could not be saved to this browser.');
    }
  }
}

/** Turns one stored entry back into a Task, or null if it isn't a usable task. */
export function reviveTask(value: unknown): Task | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;

  if (typeof v['id'] !== 'string' || !v['id']) return null;
  if (typeof v['title'] !== 'string' || !v['title'].trim()) return null;

  const createdAt = toDate(v['createdAt']);
  if (!createdAt) return null;

  const status = STATUSES.includes(v['status'] as Status) ? (v['status'] as Status) : 'To Do';
  const priority = PRIORITIES.includes(v['priority'] as Priority) ? (v['priority'] as Priority) : undefined;

  const course = typeof v['course'] === 'string' && v['course'].trim() ? v['course'].trim() : undefined;

  return {
    id: v['id'],
    title: v['title'],
    course,
    completed: status === 'Done',
    status,
    priority,
    dueDate: toDate(v['dueDate']),
    createdAt,
  };
}

function toDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const d = new Date(value);
  return isNaN(d.getTime()) ? undefined : d;
}
