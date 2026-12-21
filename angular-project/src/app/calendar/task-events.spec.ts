import { Task } from '../models/task.model';
import { DONE_CLASS, DONE_COLOR, PRIORITY_COLORS, taskToEvent, tasksToEvents } from './task-events';

const due = new Date(2027, 0, 15);
const task = (o: Partial<Task> = {}): Task => ({
  id: 'a', title: 'Lab report', status: 'To Do', completed: false, createdAt: new Date(2026, 11, 1), dueDate: due, ...o,
});

describe('task events', () => {
  it('turns a task with a due date into an all-day event on that date', () => {
    const t = task();
    const e = taskToEvent(t)!;
    expect(e.id).toBe('a');
    expect(e.start).toBe(due);
    expect(e.allDay).toBeTrue();
    expect(e.title).toBe('Lab report');
    expect(e.meta).toBe(t);
    expect(e.cssClass).toBeUndefined();
  });

  it('skips tasks without a due date', () => {
    expect(taskToEvent(task({ dueDate: undefined }))).toBeNull();
    expect(tasksToEvents([task({ id: '1' }), task({ id: '2', dueDate: undefined }), task({ id: '3' })]).map(e => e.id))
      .toEqual(['1', '3']);
  });

  it('colours by priority, with a colour for no priority', () => {
    expect(taskToEvent(task({ priority: 'High' }))!.color).toBe(PRIORITY_COLORS.High);
    expect(taskToEvent(task({ priority: 'Medium' }))!.color).toBe(PRIORITY_COLORS.Medium);
    expect(taskToEvent(task({ priority: 'Low' }))!.color).toBe(PRIORITY_COLORS.Low);
    expect(taskToEvent(task())!.color).toBe(PRIORITY_COLORS.None);
    expect(new Set(Object.values(PRIORITY_COLORS).map(c => c.primary)).size).toBe(4);
  });

  it('mutes completed tasks whatever their priority', () => {
    const e = taskToEvent(task({ status: 'Done', completed: true, priority: 'High' }))!;
    expect(e.color).toBe(DONE_COLOR);
    expect(e.cssClass).toBe(DONE_CLASS);
    expect(e.title).toBe('✓ Lab report');
  });

  it('adds the course to the title', () => {
    expect(taskToEvent(task({ course: 'BIO 101' }))!.title).toBe('Lab report · BIO 101');
  });
});
