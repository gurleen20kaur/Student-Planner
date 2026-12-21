export type BlockType = 'class' | 'study' | 'other';
export const BLOCK_TYPES: readonly BlockType[] = ['class', 'study', 'other'];

/** 0 = Sunday … 6 = Saturday, matching Date.getDay(). */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** A weekly repeating slot, e.g. "CHEM 110 lecture, Mondays 10:00–11:30". Times are "HH:mm", 24-hour. */
export interface ScheduleBlock {
  id: string;
  title: string;
  type: BlockType;
  dayOfWeek: DayOfWeek;
  start: string;
  end: string;
  location?: string;
  color?: string;
}

export type NewBlock = Omit<ScheduleBlock, 'id'>;

/** True for a 24-hour "HH:mm" string; these compare correctly as plain strings. */
export function isTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
