import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { addDays, startOfDay } from 'date-fns';
import { isTime, NewBlock, ScheduleBlock } from './models/schedule-block.model';
import { ScheduleStorage } from './schedule-storage';
import { UserService } from './user.service';

export type BlockResult = { ok: true; block: ScheduleBlock } | { ok: false; error: string };
type Slot = Pick<ScheduleBlock, 'dayOfWeek' | 'start' | 'end'>;

/** Weekly repeating blocks (classes, study time), saved like tasks via a replaceable storage layer. */
@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private readonly storage = inject(ScheduleStorage);
  private readonly blocksSubject = new BehaviorSubject<ScheduleBlock[]>(this.storage.load());
  readonly blocks$ = this.blocksSubject.asObservable();

  constructor() {
    // Root service lives for the app's lifetime, so this subscription never needs tearing down.
    inject(UserService).changed$.subscribe(() => this.blocksSubject.next(this.storage.load()));
  }

  get blocks(): ScheduleBlock[] {
    return this.blocksSubject.value;
  }

  addBlock(input: NewBlock): BlockResult {
    const error = validateBlock(input);
    if (error) return { ok: false, error };
    const block = { ...clean(input), id: crypto.randomUUID() };
    this.commit([...this.blocks, block]);
    return { ok: true, block };
  }

  updateBlock(id: string, input: NewBlock): BlockResult {
    if (!this.blocks.some(b => b.id === id)) return { ok: false, error: 'That block no longer exists.' };
    const error = validateBlock(input);
    if (error) return { ok: false, error };
    const block = { ...clean(input), id };
    this.commit(this.blocks.map(b => (b.id === id ? block : b)));
    return { ok: true, block };
  }

  removeBlock(id: string): void {
    this.commit(this.blocks.filter(b => b.id !== id));
  }

  /** Saved blocks that share time with `slot` on the same weekday (excluding the block being edited). */
  overlapsWith(slot: Slot, ignoreId?: string): ScheduleBlock[] {
    return this.blocks.filter(b => b.id !== ignoreId && blocksOverlap(b, slot));
  }

  private commit(blocks: ScheduleBlock[]) {
    this.blocksSubject.next(blocks);
    this.storage.save(blocks);
  }
}

/** Why a block can't be saved, or null if it's fine. */
export function validateBlock(b: NewBlock): string | null {
  if (!b.title?.trim()) return 'Title cannot be empty.';
  if (!Number.isInteger(b.dayOfWeek) || b.dayOfWeek < 0 || b.dayOfWeek > 6) return 'Pick a day of the week.';
  if (!isTime(b.start) || !isTime(b.end)) return 'Enter start and end times.';
  if (b.end <= b.start) return 'End time must be after the start time.';
  return null;
}

/** Same weekday and the time ranges share at least a minute (touching end-to-start is fine). */
export function blocksOverlap(a: Slot, b: Slot): boolean {
  return a.dayOfWeek === b.dayOfWeek && a.start < b.end && b.start < a.end;
}

/** Every dated occurrence of a weekly block between `from` and `to` (inclusive days). */
export function occurrences(block: ScheduleBlock, from: Date, to: Date): { start: Date; end: Date }[] {
  const result: { start: Date; end: Date }[] = [];
  const last = startOfDay(to);
  let day = addDays(startOfDay(from), (block.dayOfWeek - from.getDay() + 7) % 7);
  for (; day <= last; day = addDays(day, 7)) {
    result.push({ start: at(day, block.start), end: at(day, block.end) });
  }
  return result;
}

function at(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

function clean(b: NewBlock): NewBlock {
  return {
    title: b.title.trim(),
    type: b.type,
    dayOfWeek: b.dayOfWeek,
    start: b.start,
    end: b.end,
    location: b.location?.trim() || undefined,
    color: b.color?.trim() || undefined,
  };
}
