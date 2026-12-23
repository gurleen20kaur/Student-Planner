import { Injectable, inject } from '@angular/core';
import { BLOCK_TYPES, BlockType, DayOfWeek, isTime, ScheduleBlock } from './models/schedule-block.model';
import { UserService } from './user.service';

/** Where ScheduleService keeps blocks between visits; same shape as TaskStorage. */
@Injectable({ providedIn: 'root', useFactory: () => inject(LocalStorageScheduleStorage) })
export abstract class ScheduleStorage {
  /** Returns the saved blocks, or an empty list if nothing valid is saved. Never throws. */
  abstract load(): ScheduleBlock[];
  /** Saves the full block list. Never throws. */
  abstract save(blocks: ScheduleBlock[]): void;
}

/** Base key; each signed-in user's blocks live under `${SCHEDULE_STORAGE_KEY}:${userId}`. */
export const SCHEDULE_STORAGE_KEY = 'student-planner.schedule.v1';

@Injectable({ providedIn: 'root' })
export class LocalStorageScheduleStorage extends ScheduleStorage {
  private readonly users = inject(UserService);

  load(): ScheduleBlock[] {
    const key = this.users.storageKey(SCHEDULE_STORAGE_KEY);
    if (!key) return [];
    let parsed: unknown;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      parsed = JSON.parse(raw);
    } catch {
      console.warn('Saved schedule was unreadable and has been ignored.');
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.map(reviveBlock).filter((b): b is ScheduleBlock => b !== null);
  }

  save(blocks: ScheduleBlock[]): void {
    const key = this.users.storageKey(SCHEDULE_STORAGE_KEY);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(blocks));
    } catch {
      console.warn('Schedule could not be saved to this browser.');
    }
  }
}

/** Turns one stored entry back into a ScheduleBlock, or null if it isn't a usable block. */
export function reviveBlock(value: unknown): ScheduleBlock | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const str = (k: string) => (typeof v[k] === 'string' && (v[k] as string).trim() ? (v[k] as string).trim() : undefined);

  const id = str('id');
  const title = str('title');
  const day = v['dayOfWeek'];
  const start = str('start');
  const end = str('end');
  if (!id || !title || !Number.isInteger(day) || (day as number) < 0 || (day as number) > 6) return null;
  if (!start || !end || !isTime(start) || !isTime(end) || end <= start) return null;

  return {
    id,
    title,
    type: BLOCK_TYPES.includes(v['type'] as BlockType) ? (v['type'] as BlockType) : 'other',
    dayOfWeek: day as DayOfWeek,
    start,
    end,
    location: str('location'),
    color: str('color'),
  };
}
