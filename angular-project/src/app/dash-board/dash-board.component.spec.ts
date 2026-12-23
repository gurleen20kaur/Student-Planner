import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { addDays } from 'date-fns';

import { DashBoardComponent } from './dash-board.component';
import { TaskListService } from '../task.service';
import { TaskStorage } from '../task-storage';
import { Task } from '../models/task.model';

class SeededStorage extends TaskStorage {
  constructor(private seed: Task[]) { super(); }
  load(): Task[] { return this.seed; }
  save(): void {}
}

const day = (n: number) => { const d = addDays(new Date(), n); d.setHours(12, 0, 0, 0); return d; };
let seq = 0;
const task = (o: Partial<Task>): Task => ({
  id: `t${++seq}`, title: `Task ${seq}`, status: 'To Do', completed: o.status === 'Done', createdAt: new Date(), ...o,
});

describe('DashBoardComponent', () => {
  let fixture: ComponentFixture<DashBoardComponent>;
  let el: HTMLElement;
  let service: TaskListService;

  function setup(seed: Task[]) {
    TestBed.configureTestingModule({
      imports: [DashBoardComponent],
      // useValue: a subclass via useClass would inherit TaskStorage's factory and hit real localStorage
      providers: [provideRouter([]), { provide: TaskStorage, useValue: new SeededStorage(seed) }],
    });
    service = TestBed.inject(TaskListService);
    fixture = TestBed.createComponent(DashBoardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  const text = (sel: string) => el.querySelector(sel)?.textContent?.trim() ?? '';
  const statCount = (status: string) => text(`.status-stat[data-status="${status}"] .stat-value`);
  const priorityCount = (p: string) => text(`.priority-row[data-priority="${p}"] .priority-count`);
  const section = (key: string) => el.querySelector(`.due-card[data-section="${key}"]`)!;
  const sectionTitles = (key: string) =>
    Array.from(section(key).querySelectorAll('.due-title')).map(e => e.textContent!.trim());

  it('shows an empty state with no tasks', () => {
    setup([]);
    expect(el.querySelector('.empty-state')).not.toBeNull();
    expect(el.querySelector('.stats')).toBeNull();
  });

  describe('with seeded tasks', () => {
    beforeEach(() => setup([
      task({ title: 'Late lab', status: 'Doing', priority: 'High', dueDate: day(-3), course: 'BIO 101' }),
      task({ title: 'Later late', status: 'To Do', priority: 'Low', dueDate: day(-1) }),
      task({ title: 'Quiz today', status: 'To Do', priority: 'High', dueDate: day(0) }),
      task({ title: 'Essay', status: 'Doing', priority: 'Medium', dueDate: day(3) }),
      task({ title: 'Reading', status: 'To Do', dueDate: day(7) }),
      task({ title: 'Far off', status: 'To Do', priority: 'Low', dueDate: day(8) }),
      task({ title: 'Done late', status: 'Done', priority: 'High', dueDate: day(-2) }),
      task({ title: 'Done soon', status: 'Done', dueDate: day(2) }),
    ]));

    it('counts total and each status', () => {
      expect(text('.total-tasks-count')).toBe('8');
      expect(statCount('To Do')).toBe('4');
      expect(statCount('Doing')).toBe('2');
      expect(statCount('Done')).toBe('2');
    });

    it('shows completion as a progress bar', () => {
      expect(text('.progress-text')).toBe('2 of 8 done (25%)');
      const bar = el.querySelector('[role="progressbar"]')!;
      expect(bar.getAttribute('aria-valuenow')).toBe('25');
      expect((el.querySelector('.progress-fill') as HTMLElement).style.width).toBe('25%');
    });

    it('breaks tasks down by priority, including none', () => {
      expect(priorityCount('High')).toBe('3');
      expect(priorityCount('Medium')).toBe('1');
      expect(priorityCount('Low')).toBe('2');
      expect(priorityCount('None')).toBe('2');
    });

    it('lists overdue, due today and next 7 days, earliest first, skipping Done', () => {
      expect(sectionTitles('overdue')).toEqual(['Late lab', 'Later late']);
      expect(sectionTitles('today')).toEqual(['Quiz today']);
      expect(sectionTitles('week')).toEqual(['Essay', 'Reading']);
      expect(section('overdue').querySelector('.count-badge')!.textContent!.trim()).toBe('2');
      expect(section('overdue').querySelector('.due-course')!.textContent).toContain('BIO 101');
    });

    it('updates immediately when tasks are added, completed and deleted', () => {
      const added = service.addTask({ title: 'New today', priority: 'Low', dueDate: day(0) })!;
      fixture.detectChanges();
      expect(text('.total-tasks-count')).toBe('9');
      expect(statCount('To Do')).toBe('5');
      expect(priorityCount('Low')).toBe('3');
      expect(sectionTitles('today')).toEqual(['Quiz today', 'New today']);

      service.setDone(added.id, true);
      fixture.detectChanges();
      expect(statCount('Done')).toBe('3');
      expect(text('.progress-text')).toBe('3 of 9 done (33%)');
      expect(sectionTitles('today')).toEqual(['Quiz today']);

      service.removeTask(service.tasks.find(t => t.title === 'Late lab')!.id);
      fixture.detectChanges();
      expect(text('.total-tasks-count')).toBe('8');
      expect(statCount('Doing')).toBe('1');
      expect(sectionTitles('overdue')).toEqual(['Later late']);

      service.removeAll();
      fixture.detectChanges();
      expect(el.querySelector('.empty-state')).not.toBeNull();
    });
  });
});
