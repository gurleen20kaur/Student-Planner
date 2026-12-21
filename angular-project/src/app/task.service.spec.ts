import { TestBed } from '@angular/core/testing';
import { TaskListService } from './task.service';

describe('TaskListService', () => {
  let service: TaskListService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TaskListService);
  });

  it('starts empty', () => {
    expect(service.tasks).toEqual([]);
  });

  it('adds a trimmed task with defaults', () => {
    service.addTask('  Read chapter 3  ', 'High');
    expect(service.tasks.length).toBe(1);
    const [task] = service.tasks;
    expect(task.title).toBe('Read chapter 3');
    expect(task.priority).toBe('High');
    expect(task.status).toBe('To Do');
    expect(task.completed).toBeFalse();
  });

  it('ignores blank titles', () => {
    service.addTask('   ');
    expect(service.tasks.length).toBe(0);
  });

  it('marks a task done and removes completed tasks', () => {
    service.addTask('A');
    service.addTask('B');
    const id = service.tasks[0].id;

    service.setDone(id, true);
    expect(service.tasks[0].status).toBe('Done');
    expect(service.tasks[0].completed).toBeTrue();

    service.removeCompleted();
    expect(service.tasks.map(t => t.title)).toEqual(['B']);
  });

  it('changes priority without mutating the previous list', () => {
    service.addTask('A', 'Low');
    const before = service.tasks;
    service.setPriority(before[0].id, 'High');
    expect(service.tasks[0].priority).toBe('High');
    expect(before[0].priority).toBe('Low');
  });

  it('removes one task or all tasks', () => {
    service.addTask('A');
    service.addTask('B');
    service.removeTask(service.tasks[0].id);
    expect(service.tasks.map(t => t.title)).toEqual(['B']);
    service.removeAll();
    expect(service.tasks).toEqual([]);
  });
});
