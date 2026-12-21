import { TestBed } from '@angular/core/testing';
import { blocksOverlap, occurrences, ScheduleService, validateBlock } from './schedule.service';
import { LocalStorageScheduleStorage, reviveBlock, SCHEDULE_STORAGE_KEY, ScheduleStorage } from './schedule-storage';
import { NewBlock, ScheduleBlock } from './models/schedule-block.model';
import { UserService } from './user.service';
import { clearPlannerStorage } from './user.service.spec';

class MemoryStorage extends ScheduleStorage {
  saved: ScheduleBlock[] = [];
  load() { return [...this.saved]; }
  save(blocks: ScheduleBlock[]) { this.saved = blocks; }
}

const lecture: NewBlock = { title: 'CHEM 110 Lecture', type: 'class', dayOfWeek: 1, start: '10:00', end: '11:30', location: 'Room 204' };

describe('ScheduleService', () => {
  let storage: MemoryStorage;
  let service: ScheduleService;

  beforeEach(() => {
    storage = new MemoryStorage();
    // useValue, not useClass: a subclass would inherit ScheduleStorage's factory and hit real localStorage.
    TestBed.configureTestingModule({ providers: [{ provide: ScheduleStorage, useValue: storage }] });
    service = TestBed.inject(ScheduleService);
  });

  it('adds, updates and removes blocks, saving each change', () => {
    const added = service.addBlock({ ...lecture, title: '  CHEM 110 Lecture ', location: ' ' });
    expect(added.ok).toBeTrue();
    const block = (added as { block: ScheduleBlock }).block;
    expect(block.title).toBe('CHEM 110 Lecture');
    expect(block.location).toBeUndefined();
    expect(storage.saved).toEqual([block]);

    expect(service.updateBlock(block.id, { ...lecture, end: '12:00' }).ok).toBeTrue();
    expect(storage.saved[0].end).toBe('12:00');

    service.removeBlock(block.id);
    expect(service.blocks).toEqual([]);
    expect(storage.saved).toEqual([]);
  });

  it('rejects a block whose end is not after its start, and leaves the schedule unchanged', () => {
    expect(service.addBlock({ ...lecture, end: '10:00' })).toEqual({ ok: false, error: 'End time must be after the start time.' });
    expect(service.addBlock({ ...lecture, start: '11:00', end: '09:00' }).ok).toBeFalse();
    expect(service.blocks).toEqual([]);

    const ok = service.addBlock(lecture) as { block: ScheduleBlock };
    expect(service.updateBlock(ok.block.id, { ...lecture, end: '09:59' }).ok).toBeFalse();
    expect(service.blocks[0].end).toBe('11:30');
  });

  it('validates title, day and time format', () => {
    expect(validateBlock(lecture)).toBeNull();
    expect(validateBlock({ ...lecture, title: ' ' })).toContain('Title');
    expect(validateBlock({ ...lecture, dayOfWeek: 7 as never })).toContain('day');
    expect(validateBlock({ ...lecture, start: '9:00' })).toContain('times');
    expect(validateBlock({ ...lecture, end: '24:00' })).toContain('times');
  });

  it('finds overlapping blocks on the same day only, ignoring the block being edited', () => {
    const a = (service.addBlock(lecture) as { block: ScheduleBlock }).block;
    expect(service.overlapsWith({ dayOfWeek: 1, start: '11:00', end: '12:00' })).toEqual([a]);
    expect(service.overlapsWith({ dayOfWeek: 1, start: '09:00', end: '13:00' })).toEqual([a]);
    expect(service.overlapsWith({ dayOfWeek: 1, start: '11:30', end: '12:30' })).toEqual([]); // starts as it ends
    expect(service.overlapsWith({ dayOfWeek: 1, start: '08:00', end: '10:00' })).toEqual([]); // ends as it starts
    expect(service.overlapsWith({ dayOfWeek: 3, start: '10:00', end: '11:30' })).toEqual([]);
    expect(service.overlapsWith(a, a.id)).toEqual([]);
  });

  it('allows overlapping blocks (warning only)', () => {
    service.addBlock(lecture);
    expect(service.addBlock({ ...lecture, title: 'Study group' }).ok).toBeTrue();
    expect(service.blocks.length).toBe(2);
  });
});

describe('blocksOverlap', () => {
  it('is symmetric', () => {
    const a = { dayOfWeek: 2 as const, start: '13:00', end: '14:00' };
    const b = { dayOfWeek: 2 as const, start: '13:59', end: '15:00' };
    expect(blocksOverlap(a, b)).toBeTrue();
    expect(blocksOverlap(b, a)).toBeTrue();
  });
});

describe('occurrences (weekly repeat)', () => {
  const block = { ...lecture, id: 'b1' } as ScheduleBlock; // Mondays 10:00-11:30

  it('repeats on the block weekday in every week of the range', () => {
    const from = new Date(2027, 0, 1); // Friday
    const to = new Date(2027, 0, 31);
    const got = occurrences(block, from, to);
    expect(got.map(o => o.start.getDate())).toEqual([4, 11, 18, 25]);
    expect(got.every(o => o.start.getDay() === 1)).toBeTrue();
    expect([got[0].start.getHours(), got[0].start.getMinutes()]).toEqual([10, 0]);
    expect([got[0].end.getHours(), got[0].end.getMinutes()]).toEqual([11, 30]);
  });

  it('includes both end days and works for any week navigated to', () => {
    expect(occurrences(block, new Date(2027, 0, 4), new Date(2027, 0, 4)).length).toBe(1);
    expect(occurrences(block, new Date(2027, 0, 5), new Date(2027, 0, 10))).toEqual([]);
    const farWeek = occurrences(block, new Date(2030, 5, 2), new Date(2030, 5, 8)); // Sun..Sat
    expect(farWeek.length).toBe(1);
    expect(farWeek[0].start).toEqual(new Date(2030, 5, 3, 10, 0));
  });

  it('keeps local times across a daylight-saving change', () => {
    const spring = occurrences({ ...block, dayOfWeek: 0 }, new Date(2027, 2, 1), new Date(2027, 2, 31));
    expect(spring.every(o => o.start.getHours() === 10)).toBeTrue();
  });
});

describe('schedule storage', () => {
  let key: string;
  const storage = () => TestBed.inject(LocalStorageScheduleStorage);
  beforeEach(() => {
    clearPlannerStorage();
    TestBed.inject(UserService).signIn('Tester');
    key = TestBed.inject(UserService).storageKey(SCHEDULE_STORAGE_KEY)!;
  });
  afterEach(clearPlannerStorage);

  it('round-trips blocks through localStorage', () => {
    const s = storage();
    const blocks: ScheduleBlock[] = [{ ...lecture, id: 'x', location: 'Room 204', color: undefined }];
    s.save(blocks);
    expect(s.load()).toEqual(blocks.map(b => ({ ...b, color: undefined })));
  });

  it('ignores corrupt or invalid saved data', () => {
    spyOn(console, 'warn');
    localStorage.setItem(key, '{nope');
    expect(storage().load()).toEqual([]);
    localStorage.setItem(key, JSON.stringify([{ ...lecture, id: 'a' }, { ...lecture, id: 'b', end: '09:00' }, 'junk']));
    expect(storage().load().map(b => b.id)).toEqual(['a']);
  });

  it('defaults an unknown type to other', () => {
    expect(reviveBlock({ ...lecture, id: 'a', type: 'party' })?.type).toBe('other');
  });
});
