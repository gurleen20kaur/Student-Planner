import { TestBed } from '@angular/core/testing';
import { UserService, USERS_STORAGE_KEY } from './user.service';
import { TaskListService } from './task.service';
import { ScheduleService } from './schedule.service';
import { TASKS_STORAGE_KEY } from './task-storage';
import { SCHEDULE_STORAGE_KEY } from './schedule-storage';

/** Removes everything this app saved, so tests start from a fresh browser. */
export function clearPlannerStorage() {
  Object.keys(localStorage).filter(k => k.startsWith('student-planner.')).forEach(k => localStorage.removeItem(k));
}

describe('UserService', () => {
  let users: UserService;

  beforeEach(() => {
    clearPlannerStorage();
    users = TestBed.inject(UserService);
  });
  afterEach(clearPlannerStorage);

  it('starts signed out with no storage key', () => {
    expect(users.current()).toBeNull();
    expect(users.storageKey('x')).toBeNull();
  });

  it('signs in by name, reusing a profile regardless of case and spacing', () => {
    const a = users.signIn('  Alex  ')!;
    expect(a.name).toBe('Alex');
    expect(users.signIn('ALEX')).toEqual(a);
    expect(users.users().length).toBe(1);
    expect(users.signIn('   ')).toBeNull();
    expect(users.current()).toEqual(a);
  });

  it('switches user and signs out, announcing each change once', () => {
    const seen: (string | null)[] = [];
    users.changed$.subscribe(u => seen.push(u?.name ?? null));
    users.signIn('Alex');
    users.signIn('Alex'); // same user: no change
    users.signIn('Sam');
    users.signOut();
    expect(seen).toEqual(['Alex', 'Sam', null]);
    expect(users.users().map(u => u.name)).toEqual(['Alex', 'Sam']);
  });

  it('renames the current profile but not to a blank or taken name', () => {
    users.signIn('Sam');
    users.signIn('Alex');
    expect(users.rename('Alexandra')).toBeTrue();
    expect(users.current()?.name).toBe('Alexandra');
    expect(users.rename(' ')).toBeFalse();
    expect(users.rename('sam')).toBeFalse();
    expect(users.current()?.name).toBe('Alexandra');
  });

  it('remembers profiles and who is signed in across a reload', () => {
    const a = users.signIn('Alex')!;
    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(UserService);
    expect(reloaded.current()).toEqual(a);
    expect(reloaded.storageKey('base')).toBe(`base:${a.id}`);
  });

  it('ignores corrupt saved profiles', () => {
    spyOn(console, 'warn');
    localStorage.setItem(USERS_STORAGE_KEY, '{bad');
    TestBed.resetTestingModule();
    expect(TestBed.inject(UserService).users()).toEqual([]);
  });

  it('gives tasks saved before profiles existed to the first profile only', () => {
    localStorage.setItem(TASKS_STORAGE_KEY, '[]');
    const a = users.signIn('Alex')!;
    expect(localStorage.getItem(`${TASKS_STORAGE_KEY}:${a.id}`)).toBe('[]');
    expect(localStorage.getItem(TASKS_STORAGE_KEY)).toBeNull();
    localStorage.setItem(TASKS_STORAGE_KEY, '[]');
    const b = users.signIn('Sam')!;
    expect(localStorage.getItem(`${TASKS_STORAGE_KEY}:${b.id}`)).toBeNull();
  });
});

describe('per-user data', () => {
  beforeEach(clearPlannerStorage);
  afterEach(clearPlannerStorage);

  const lecture = { title: 'Lecture', type: 'class' as const, dayOfWeek: 1 as const, start: '10:00', end: '11:00' };

  it('keeps each user’s tasks and schedule blocks separate when switching', () => {
    const users = TestBed.inject(UserService);
    const tasks = TestBed.inject(TaskListService);
    const schedule = TestBed.inject(ScheduleService);

    users.signIn('A');
    tasks.addTask({ title: 'A essay' });
    tasks.addTask({ title: 'A quiz' });
    schedule.addBlock(lecture);

    users.signIn('B');
    expect(tasks.tasks).toEqual([]);
    expect(schedule.blocks).toEqual([]);
    tasks.addTask({ title: 'B lab' });

    users.signIn('A');
    expect(tasks.tasks.map(t => t.title)).toEqual(['A essay', 'A quiz']);
    expect(schedule.blocks.map(b => b.title)).toEqual(['Lecture']);

    users.signOut();
    expect(tasks.tasks).toEqual([]);
    expect(tasks.addTask({ title: 'nobody' })).not.toBeNull(); // in memory only; nothing is saved while signed out

    users.signIn('B');
    expect(tasks.tasks.map(t => t.title)).toEqual(['B lab']);
  });

  it('keeps them separate after a reload', () => {
    const users = TestBed.inject(UserService);
    users.signIn('A');
    TestBed.inject(TaskListService).addTask({ title: 'A essay' });
    users.signIn('B');

    TestBed.resetTestingModule(); // fresh services, same localStorage: like refreshing the page
    const tasks = TestBed.inject(TaskListService);
    expect(TestBed.inject(UserService).current()?.name).toBe('B');
    expect(tasks.tasks).toEqual([]);
    TestBed.inject(UserService).signIn('A');
    expect(tasks.tasks.map(t => t.title)).toEqual(['A essay']);
    expect(Object.keys(localStorage).filter(k => k.startsWith(SCHEDULE_STORAGE_KEY))).toEqual([]);
  });
});
