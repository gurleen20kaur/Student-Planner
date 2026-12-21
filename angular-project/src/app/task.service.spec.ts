import { TestBed } from '@angular/core/testing';
import { TaskListService } from './task.service';
import { TaskStorage } from './task-storage';
import { Task } from './models/task.model';

class FakeTaskStorage extends TaskStorage {
  saved: Task[] | null = null;
  saveCount = 0;
  constructor(private initial: Task[] = []) { super(); }
  load(): Task[] { return this.initial; }
  save(tasks: Task[]): void { this.saved = tasks; this.saveCount++; }
}

describe('TaskListService', () => {
  let service: TaskListService;
  let storage: FakeTaskStorage;

  function setup(initial: Task[] = []) {
    TestBed.resetTestingModule();
    storage = new FakeTaskStorage(initial);
    TestBed.configureTestingModule({ providers: [{ provide: TaskStorage, useValue: storage }] });
    service = TestBed.inject(TaskListService);
  }

  beforeEach(() => setup());

  it('starts with whatever storage loads', () => {
    const saved: Task = { id: 's1', title: 'Saved', completed: false, status: 'To Do', createdAt: new Date() };
    setup([saved]);
    expect(service.tasks).toEqual([saved]);
  });

  describe('addTask', () => {
    it('adds a trimmed task with defaults and a cleaned course', () => {
      const due = new Date(2027, 0, 15);
      const added = service.addTask({ title: '  Read chapter 3  ', priority: 'High', dueDate: due, course: '  BIO 101 ' });

      expect(added).not.toBeNull();
      const [task] = service.tasks;
      expect(task.title).toBe('Read chapter 3');
      expect(task.priority).toBe('High');
      expect(task.dueDate).toBe(due);
      expect(task.course).toBe('BIO 101');
      expect(task.status).toBe('To Do');
      expect(task.completed).toBeFalse();
    });

    it('stores a blank course as undefined', () => {
      service.addTask({ title: 'A', course: '   ' });
      expect(service.tasks[0].course).toBeUndefined();
    });

    it('ignores blank titles and does not save', () => {
      expect(service.addTask({ title: '   ' })).toBeNull();
      expect(service.tasks.length).toBe(0);
      expect(storage.saved).toBeNull();
    });
  });

  describe('status flow', () => {
    let id: string;
    beforeEach(() => {
      id = service.addTask({ title: 'A' })!.id;
    });

    it('advances To Do → Doing → Done → To Do', () => {
      const seen: string[] = [];
      for (let i = 0; i < 3; i++) {
        service.advanceStatus(id);
        seen.push(service.tasks[0].status);
      }
      expect(seen).toEqual(['Doing', 'Done', 'To Do']);
    });

    it('keeps completed in step with Done', () => {
      service.setStatus(id, 'Done');
      expect(service.tasks[0].completed).toBeTrue();
      service.setStatus(id, 'Doing');
      expect(service.tasks[0].completed).toBeFalse();
    });

    it('checking marks Done; unchecking returns to To Do, not Doing', () => {
      service.setStatus(id, 'Doing');
      service.setDone(id, true);
      expect(service.tasks[0].status).toBe('Done');

      service.setDone(id, false);
      expect(service.tasks[0].status).toBe('To Do');
      expect(service.tasks[0].completed).toBeFalse();
    });
  });

  describe('updateTask', () => {
    let id: string;
    beforeEach(() => {
      id = service.addTask({ title: 'Essay', priority: 'Low', dueDate: new Date(2027, 0, 1), course: 'ENG' })!.id;
    });

    it('edits every field at once', () => {
      const due = new Date(2027, 1, 2);
      expect(service.updateTask(id, {
        title: ' Final essay ', status: 'Doing', priority: 'High', dueDate: due, course: ' ENG 200 ',
      })).toBeTrue();

      const t = service.tasks[0];
      expect(t.title).toBe('Final essay');
      expect(t.status).toBe('Doing');
      expect(t.priority).toBe('High');
      expect(t.dueDate).toBe(due);
      expect(t.course).toBe('ENG 200');
    });

    it('only touches the keys given', () => {
      service.updateTask(id, { priority: 'Medium' });
      const t = service.tasks[0];
      expect(t.priority).toBe('Medium');
      expect(t.title).toBe('Essay');
      expect(t.course).toBe('ENG');
      expect(t.dueDate).toEqual(new Date(2027, 0, 1));
    });

    it('clears optional fields when given undefined', () => {
      service.updateTask(id, { priority: undefined, dueDate: undefined, course: '' });
      const t = service.tasks[0];
      expect(t.priority).toBeUndefined();
      expect(t.dueDate).toBeUndefined();
      expect(t.course).toBeUndefined();
    });

    it('rejects a blank title and changes nothing', () => {
      const before = service.tasks;
      const saves = storage.saveCount;
      expect(service.updateTask(id, { title: '  ', priority: 'High' })).toBeFalse();
      expect(service.tasks).toBe(before);
      expect(storage.saveCount).toBe(saves);
    });

    it('returns false for an unknown id', () => {
      expect(service.updateTask('nope', { title: 'X' })).toBeFalse();
    });

    it('never mutates the previous list or task objects', () => {
      const beforeList = service.tasks;
      const beforeTask = beforeList[0];
      service.updateTask(id, { title: 'Changed', status: 'Done' });
      expect(service.tasks).not.toBe(beforeList);
      expect(beforeTask.title).toBe('Essay');
      expect(beforeTask.status).toBe('To Do');
    });
  });

  it('saves after every change', () => {
    const id = service.addTask({ title: 'A', priority: 'Low' })!.id;
    expect(storage.saved).toEqual(service.tasks);

    service.setPriority(id, 'High');
    expect(storage.saved![0].priority).toBe('High');

    service.updateTask(id, { course: 'MATH' });
    expect(storage.saved![0].course).toBe('MATH');

    service.advanceStatus(id);
    expect(storage.saved![0].status).toBe('Doing');

    service.setDone(id, true);
    service.removeCompleted();
    expect(storage.saved).toEqual([]);

    service.addTask({ title: 'B' });
    service.removeTask(service.tasks[0].id);
    expect(storage.saved).toEqual([]);

    service.addTask({ title: 'C' });
    service.removeAll();
    expect(storage.saved).toEqual([]);
  });
});
