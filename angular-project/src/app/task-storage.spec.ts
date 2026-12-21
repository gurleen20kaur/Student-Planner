import { TestBed } from '@angular/core/testing';
import { LocalStorageTaskStorage, TaskStorage, TASKS_STORAGE_KEY, reviveTask } from './task-storage';
import { Task } from './models/task.model';
import { UserService } from './user.service';
import { clearPlannerStorage } from './user.service.spec';

describe('LocalStorageTaskStorage', () => {
  let storage: LocalStorageTaskStorage;
  let key: string;

  const sample: Task = {
    id: 'a1',
    title: 'Essay draft',
    completed: false,
    status: 'Doing',
    priority: 'High',
    dueDate: new Date('2027-01-15T00:00:00'),
    createdAt: new Date('2026-12-20T09:30:00'),
  };

  beforeEach(() => {
    clearPlannerStorage();
    spyOn(console, 'warn');
    TestBed.inject(UserService).signIn('Tester');
    key = TestBed.inject(UserService).storageKey(TASKS_STORAGE_KEY)!;
    storage = TestBed.inject(LocalStorageTaskStorage);
  });

  afterEach(clearPlannerStorage);

  it('saves under the signed-in user and does nothing when signed out', () => {
    storage.save([sample]);
    expect(localStorage.getItem(key)).toContain('Essay draft');
    TestBed.inject(UserService).signOut();
    expect(storage.load()).toEqual([]);
    storage.save([]);
    expect(localStorage.getItem(key)).toContain('Essay draft');
  });

  it('is the default TaskStorage', () => {
    expect(TestBed.inject(TaskStorage)).toBe(storage);
  });

  it('returns an empty list when nothing is saved', () => {
    expect(storage.load()).toEqual([]);
  });

  it('round-trips tasks with real Date objects', () => {
    storage.save([sample]);
    const [loaded] = storage.load();

    expect(loaded).toEqual({ ...sample, course: undefined });
    expect(loaded.createdAt instanceof Date).toBeTrue();
    expect(loaded.dueDate instanceof Date).toBeTrue();
    expect(loaded.dueDate!.getTime()).toBe(sample.dueDate!.getTime());
  });

  it('keeps tasks without a due date or priority', () => {
    storage.save([{ ...sample, dueDate: undefined, priority: undefined }]);
    const [loaded] = storage.load();
    expect(loaded.dueDate).toBeUndefined();
    expect(loaded.priority).toBeUndefined();
  });

  it('returns an empty list for corrupt JSON', () => {
    localStorage.setItem(key, '{not json');
    expect(storage.load()).toEqual([]);
    expect(console.warn).toHaveBeenCalled();
  });

  it('returns an empty list when the saved value is not an array', () => {
    localStorage.setItem(key, JSON.stringify({ id: 'a1' }));
    expect(storage.load()).toEqual([]);
  });

  it('drops unusable entries and keeps valid ones', () => {
    localStorage.setItem(
      key,
      JSON.stringify([
        null,
        42,
        { id: 'x', title: '', createdAt: '2026-12-20' },
        { id: 'y', title: 'No created date' },
        { id: 'z', title: 'Bad date', createdAt: 'not-a-date' },
        sample,
      ])
    );
    expect(storage.load().map(t => t.id)).toEqual(['a1']);
  });

  it('does not throw when localStorage is unavailable', () => {
    spyOn(localStorage, 'getItem').and.throwError('blocked');
    spyOn(localStorage, 'setItem').and.throwError('quota');
    expect(storage.load()).toEqual([]);
    expect(() => storage.save([sample])).not.toThrow();
  });
});

describe('reviveTask', () => {
  it('fixes an unknown status and priority and drops an invalid due date', () => {
    const task = reviveTask({
      id: 'a', title: 'T', status: 'Blocked', priority: 'Urgent',
      dueDate: 'nope', createdAt: '2026-12-20T00:00:00Z',
    });
    expect(task).not.toBeNull();
    expect(task!.status).toBe('To Do');
    expect(task!.completed).toBeFalse();
    expect(task!.priority).toBeUndefined();
    expect(task!.dueDate).toBeUndefined();
  });

  it('keeps a trimmed course and drops a blank or non-string one', () => {
    const base = { id: 'a', title: 'T', createdAt: '2026-12-20T00:00:00Z' };
    expect(reviveTask({ ...base, course: ' BIO 101 ' })!.course).toBe('BIO 101');
    expect(reviveTask({ ...base, course: '  ' })!.course).toBeUndefined();
    expect(reviveTask({ ...base, course: 7 })!.course).toBeUndefined();
  });

  it('derives completed from a Done status', () => {
    const task = reviveTask({ id: 'a', title: 'T', status: 'Done', createdAt: '2026-12-20T00:00:00Z' });
    expect(task!.completed).toBeTrue();
  });
});
