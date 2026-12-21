import { Task } from '../models/task.model';
import { applyQuery, DEFAULT_QUERY, dueSoon, dueState, filterTasks, reminderText, sortTasks } from './task-filters';

let seq = 0;
function task(overrides: Partial<Task>): Task {
  seq++;
  return {
    id: `t${seq}`,
    title: `Task ${seq}`,
    completed: overrides.status === 'Done',
    status: 'To Do',
    createdAt: new Date(2026, 11, 1, 0, seq),
    ...overrides,
  };
}

describe('task filters', () => {
  const now = new Date(2026, 11, 21, 15, 0);

  describe('dueState', () => {
    it('flags a task due earlier today as due today, not overdue', () => {
      expect(dueState(task({ dueDate: new Date(2026, 11, 21, 0, 0) }), now)).toBe('today');
    });

    it('flags a task due yesterday as overdue', () => {
      expect(dueState(task({ dueDate: new Date(2026, 11, 20) }), now)).toBe('overdue');
    });

    it('does not flag future, undated or Done tasks', () => {
      expect(dueState(task({ dueDate: new Date(2026, 11, 22) }), now)).toBeNull();
      expect(dueState(task({}), now)).toBeNull();
      expect(dueState(task({ dueDate: new Date(2026, 11, 1), status: 'Done' }), now)).toBeNull();
    });
  });

  describe('filterTasks', () => {
    const list = [
      task({ title: 'Biology lab report', status: 'To Do', priority: 'High' }),
      task({ title: 'Read biology ch. 4', status: 'Doing', priority: 'Low' }),
      task({ title: 'Math homework', status: 'Done', priority: 'High' }),
      task({ title: 'Email advisor', status: 'To Do' }),
    ];
    const titles = (ts: Task[]) => ts.map(t => t.title);

    it('returns everything with the default query', () => {
      expect(filterTasks(list, DEFAULT_QUERY).length).toBe(4);
    });

    it('filters by status', () => {
      expect(titles(filterTasks(list, { ...DEFAULT_QUERY, status: 'To Do' })))
        .toEqual(['Biology lab report', 'Email advisor']);
    });

    it('filters by priority, including tasks with none', () => {
      expect(titles(filterTasks(list, { ...DEFAULT_QUERY, priority: 'High' })))
        .toEqual(['Biology lab report', 'Math homework']);
      expect(titles(filterTasks(list, { ...DEFAULT_QUERY, priority: 'None' })))
        .toEqual(['Email advisor']);
    });

    it('searches titles case-insensitively, ignoring surrounding spaces', () => {
      expect(titles(filterTasks(list, { ...DEFAULT_QUERY, search: '  BIOLOGY ' })))
        .toEqual(['Biology lab report', 'Read biology ch. 4']);
    });

    it('combines status, priority and search', () => {
      expect(titles(filterTasks(list, { status: 'To Do', priority: 'High', search: 'bio' })))
        .toEqual(['Biology lab report']);
      expect(filterTasks(list, { status: 'Done', priority: 'Low', search: '' })).toEqual([]);
    });
  });

  describe('sortTasks', () => {
    const a = task({ title: 'A', dueDate: new Date(2027, 0, 10), priority: 'Low' });
    const b = task({ title: 'B', priority: 'High' });
    const c = task({ title: 'C', dueDate: new Date(2027, 0, 5) });
    const d = task({ title: 'D', dueDate: new Date(2027, 0, 20), priority: 'Medium' });
    const list = [a, b, c, d];
    const titles = (ts: Task[]) => ts.map(t => t.title).join('');

    it('sorts by due date, undated last in both directions', () => {
      expect(titles(sortTasks(list, 'dueDate', 'asc'))).toBe('CADB');
      expect(titles(sortTasks(list, 'dueDate', 'desc'))).toBe('DACB');
    });

    it('sorts by priority High first, no priority last in both directions', () => {
      expect(titles(sortTasks(list, 'priority', 'asc'))).toBe('BDAC');
      expect(titles(sortTasks(list, 'priority', 'desc'))).toBe('ADBC');
    });

    it('sorts by created date', () => {
      expect(titles(sortTasks(list, 'createdAt', 'asc'))).toBe('ABCD');
      expect(titles(sortTasks(list, 'createdAt', 'desc'))).toBe('DCBA');
    });

    it('breaks ties by creation order and does not mutate the input', () => {
      const x = task({ title: 'X', priority: 'High' });
      const input = [x, b];
      expect(titles(sortTasks(input, 'priority', 'asc'))).toBe('BX');
      expect(titles(input)).toBe('XB');
    });
  });

  it('applyQuery filters then sorts', () => {
    const list = [
      task({ title: 'bio late', dueDate: new Date(2027, 0, 9), priority: 'High' }),
      task({ title: 'bio early', dueDate: new Date(2027, 0, 2), priority: 'High' }),
      task({ title: 'math', dueDate: new Date(2027, 0, 1), priority: 'High' }),
    ];
    const result = applyQuery(list, { status: 'All', priority: 'High', search: 'bio', sortBy: 'dueDate', direction: 'asc' });
    expect(result.map(t => t.title)).toEqual(['bio early', 'bio late']);
  });

  describe('dueSoon reminders', () => {
    it('includes unfinished tasks due today or tomorrow, soonest first', () => {
      const list = [
        task({ title: 'tomorrow', dueDate: new Date(2026, 11, 22) }),
        task({ title: 'today', dueDate: new Date(2026, 11, 21) }),
        task({ title: 'in two days', dueDate: new Date(2026, 11, 23) }),
        task({ title: 'yesterday', dueDate: new Date(2026, 11, 20) }),
        task({ title: 'done today', dueDate: new Date(2026, 11, 21), status: 'Done' }),
        task({ title: 'undated' }),
      ];
      expect(dueSoon(list, now).map(t => t.title)).toEqual(['today', 'tomorrow']);
    });

    it('names two tasks and counts the rest', () => {
      const due = [task({ title: 'A' }), task({ title: 'B' }), task({ title: 'C' })];
      expect(reminderText(due)).toBe('3 tasks are due within 24 hours: “A”, “B” and 1 more');
      expect(reminderText(due.slice(0, 1))).toBe('1 task is due within 24 hours: “A”');
    });
  });
});
