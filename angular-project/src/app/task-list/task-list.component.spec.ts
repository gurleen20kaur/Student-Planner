import { ComponentFixture, TestBed } from '@angular/core/testing';
import { addDays } from 'date-fns';

import { TaskListComponent } from './task-list.component';
import { TaskListService } from '../task.service';
import { TaskStorage } from '../task-storage';
import { Task } from '../models/task.model';
import { ConfirmService } from '../shared/confirm-dialog.component';

class MemoryStorage extends TaskStorage {
  load(): Task[] { return []; }
  save(): void {}
}

describe('TaskListComponent', () => {
  let fixture: ComponentFixture<TaskListComponent>;
  let component: TaskListComponent;
  let service: TaskListService;
  let el: HTMLElement;

  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const rows = () => Array.from(el.querySelectorAll<HTMLLIElement>('.task-item'));
  const titles = () => rows().map(r => r.querySelector('.task-title')!.textContent!.trim());
  const row = (title: string) => rows().find(r => r.querySelector('.task-title')?.textContent?.trim() === title)!;
  const pick = (select: HTMLSelectElement, label: string) => {
    select.selectedIndex = Array.from(select.options).findIndex(o => o.text.trim() === label);
    select.dispatchEvent(new Event('change'));
  };
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskListComponent],
      // useValue, not useClass: a subclass would inherit TaskStorage's factory and get real localStorage
      providers: [{ provide: TaskStorage, useValue: new MemoryStorage() }],
    }).compileComponents();

    service = TestBed.inject(TaskListService);
    fixture = TestBed.createComponent(TaskListComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  it('shows the empty state with no tasks', async () => {
    await render();
    expect(el.querySelector('.empty-state')?.textContent).toContain('No Tasks added yet');
  });

  it('adds a task with a course from the form', async () => {
    await render();
    type(el.querySelector('#task-input')!, 'Lab report');
    type(el.querySelector('#course-input')!, 'BIO 101');
    (el.querySelector('#AddTask') as HTMLButtonElement).click();
    await render();

    expect(service.tasks[0].course).toBe('BIO 101');
    expect(row('Lab report').querySelector('.course-badge')?.textContent).toContain('BIO 101');
  });

  describe('status', () => {
    beforeEach(async () => {
      service.addTask({ title: 'Essay' });
      await render();
    });

    it('status chip steps To Do → Doing → Done → To Do', async () => {
      const seen: string[] = [];
      for (let i = 0; i < 3; i++) {
        (row('Essay').querySelector('.status-chip') as HTMLButtonElement).click();
        await render();
        seen.push(row('Essay').querySelector('.status-chip')!.textContent!.trim());
      }
      expect(seen).toEqual(['Doing', 'Done', 'To Do']);
    });

    it('unchecking a Done task returns it to To Do', async () => {
      service.setStatus(service.tasks[0].id, 'Doing');
      await render();
      const box = () => row('Essay').querySelector('.done-checkbox') as HTMLInputElement;

      box().click();
      await render();
      expect(service.tasks[0].status).toBe('Done');
      expect(box().checked).toBeTrue();

      box().click();
      await render();
      expect(service.tasks[0].status).toBe('To Do');
    });
  });

  it('edits every field inline and saves through the service', async () => {
    service.addTask({ title: 'Essay', priority: 'Low', course: 'ENG' });
    await render();
    const before = service.tasks[0];

    (row('Essay').querySelector('.edit-btn') as HTMLButtonElement).click();
    await render();
    const form = el.querySelector('.edit-form')!;
    type(form.querySelector('.edit-title')!, 'Final essay');
    type(form.querySelector('.edit-course')!, 'ENG 200');
    pick(form.querySelector('.edit-status')!, 'Doing');
    pick(form.querySelector('.edit-priority')!, 'High');
    component.draft.dueDate = new Date(2027, 0, 15); // datepicker input; set via its model
    (form.querySelector('.save-btn') as HTMLButtonElement).click();
    await render();

    const t = service.tasks[0];
    expect(t).toEqual(jasmine.objectContaining({
      title: 'Final essay', course: 'ENG 200', status: 'Doing', priority: 'High', dueDate: new Date(2027, 0, 15),
    }));
    expect(before.title).toBe('Essay'); // previous object untouched
    expect(el.querySelector('.edit-form')).toBeNull();
  });

  it('refuses to save a blank title and cancel discards edits', async () => {
    service.addTask({ title: 'Essay' });
    await render();
    (row('Essay').querySelector('.edit-btn') as HTMLButtonElement).click();
    await render();

    type(el.querySelector('.edit-title')!, '   ');
    (el.querySelector('.save-btn') as HTMLButtonElement).click();
    await render();
    expect(el.querySelector('.edit-error')?.textContent).toContain('Title cannot be empty');
    expect(service.tasks[0].title).toBe('Essay');

    (el.querySelector('.cancel-btn') as HTMLButtonElement).click();
    await render();
    expect(titles()).toEqual(['Essay']);
  });

  describe('filters, search and sort', () => {
    beforeEach(async () => {
      const id1 = service.addTask({ title: 'Biology lab', priority: 'High', dueDate: addDays(new Date(), 5) })!.id;
      service.addTask({ title: 'Read biology', priority: 'Low', dueDate: addDays(new Date(), 1) });
      const id3 = service.addTask({ title: 'Math homework', priority: 'High' })!.id;
      service.addTask({ title: 'Email advisor' });
      service.setStatus(id1, 'Doing');
      service.setStatus(id3, 'Done');
      await render();
    });

    it('filters by status and priority, combined with search', async () => {
      pick(el.querySelector('.priority-filter')!, 'High');
      await render();
      expect(titles()).toEqual(['Biology lab', 'Math homework']);

      pick(el.querySelector('.status-filter')!, 'Doing');
      await render();
      expect(titles()).toEqual(['Biology lab']);

      type(el.querySelector('.search-input')!, 'math');
      await render();
      expect(el.querySelector('.no-matches')).not.toBeNull();

      (el.querySelector('.clear-filters') as HTMLButtonElement).click();
      await render();
      expect(titles().length).toBe(4);
    });

    it('searches by title', async () => {
      type(el.querySelector('.search-input')!, 'BIO');
      await render();
      expect(titles()).toEqual(['Biology lab', 'Read biology']);
    });

    it('sorts by due date and priority, both directions, on top of a filter', async () => {
      pick(el.querySelector('.sort-select')!, 'Due date');
      await render();
      expect(titles()).toEqual(['Read biology', 'Biology lab', 'Math homework', 'Email advisor']);

      pick(el.querySelector('.sort-select')!, 'Priority');
      await render();
      expect(titles()).toEqual(['Biology lab', 'Math homework', 'Read biology', 'Email advisor']);

      (el.querySelector('.direction-btn') as HTMLButtonElement).click();
      await render();
      expect(titles()).toEqual(['Read biology', 'Biology lab', 'Math homework', 'Email advisor']);

      type(el.querySelector('.search-input')!, 'bio');
      await render();
      expect(titles()).toEqual(['Read biology', 'Biology lab']);
    });
  });

  it('highlights overdue and due-today tasks, but not done or future ones', async () => {
    service.addTask({ title: 'Late', dueDate: addDays(new Date(), -2) });
    service.addTask({ title: 'Today', dueDate: new Date() });
    service.addTask({ title: 'Later', dueDate: addDays(new Date(), 3) });
    const doneId = service.addTask({ title: 'Late but done', dueDate: addDays(new Date(), -2) })!.id;
    service.setStatus(doneId, 'Done');
    await render();

    expect(row('Late').classList).toContain('overdue');
    expect(row('Late').querySelector('.overdue-label')).not.toBeNull();
    expect(row('Today').classList).toContain('due-today');
    expect(row('Today').querySelector('.today-label')).not.toBeNull();
    for (const t of ['Later', 'Late but done']) {
      expect(row(t).classList).not.toContain('overdue');
      expect(row(t).classList).not.toContain('due-today');
    }
  });

  describe('destructive actions ask first', () => {
    let answer: boolean;
    let ask: jasmine.Spy;
    beforeEach(() => {
      ask = spyOn(TestBed.inject(ConfirmService), 'ask').and.callFake(async () => answer);
      service.addTask({ title: 'Essay' });
      const done = service.addTask({ title: 'Quiz' })!;
      service.setStatus(done.id, 'Done');
    });
    const click = async (sel: string) => {
      await render();
      (el.querySelector(sel) as HTMLButtonElement).click();
      await render();
    };

    it('keeps every task when "Empty To Do List" is cancelled', async () => {
      answer = false;
      await click('#remove-all');
      expect(ask).toHaveBeenCalledWith(jasmine.objectContaining({ message: jasmine.stringContaining('All 2 tasks') }));
      expect(service.tasks.length).toBe(2);
    });

    it('empties the list once confirmed', async () => {
      answer = true;
      await click('#remove-all');
      expect(service.tasks).toEqual([]);
      expect(el.querySelector('.empty-state')?.textContent).toContain('No Tasks added yet');
    });

    it('asks before removing one task or the completed ones', async () => {
      answer = false;
      await click('.remove-btn');
      await click('#remove-completed');
      expect(ask).toHaveBeenCalledTimes(2);
      expect(service.tasks.length).toBe(2);

      answer = true;
      await click('#remove-completed');
      expect(service.tasks.map(t => t.title)).toEqual(['Essay']);
    });
  });
});
