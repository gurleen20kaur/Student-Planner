import { inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { TaskDialogComponent, TaskDialogData } from './task-dialog.component';
import { TaskListService } from '../task.service';
import { TaskStorage } from '../task-storage';
import { Task } from '../models/task.model';
import { ConfirmService } from '../shared/confirm-dialog.component';

class MemoryStorage extends TaskStorage {
  load(): Task[] { return []; }
  save(): void {}
}

describe('TaskDialogComponent', () => {
  let fixture: ComponentFixture<TaskDialogComponent>;
  let service: TaskListService;
  let close: jasmine.Spy;
  let confirmAnswer = true;

  async function open(data: (s: TaskListService) => TaskDialogData) {
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      imports: [TaskDialogComponent],
      providers: [
        { provide: TaskStorage, useValue: new MemoryStorage() },
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useFactory: () => data(inject(TaskListService)) },
        { provide: ConfirmService, useValue: { ask: async () => confirmAnswer } },
      ],
    });
    service = TestBed.inject(TaskListService);
    fixture = TestBed.createComponent(TaskDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const type = (sel: string, v: string) => {
    const i = el().querySelector(sel) as HTMLInputElement;
    i.value = v;
    i.dispatchEvent(new Event('input'));
  };
  const click = (sel: string) => (el().querySelector(sel) as HTMLButtonElement).click();

  it('adds a task due on the clicked day', async () => {
    const day = new Date(2027, 0, 15);
    await open(() => ({ mode: 'add', date: day }));
    expect(el().querySelector('.dlg-delete')).toBeNull();

    type('.dlg-title', 'Chem quiz');
    type('.dlg-course', 'CHEM 110');
    click('.dlg-save');

    expect(service.tasks.length).toBe(1);
    expect(service.tasks[0]).toEqual(jasmine.objectContaining({ title: 'Chem quiz', course: 'CHEM 110', dueDate: day, status: 'To Do' }));
    expect(close).toHaveBeenCalled();
  });

  it('refuses a blank title', async () => {
    await open(() => ({ mode: 'add', date: new Date() }));
    click('.dlg-save');
    fixture.detectChanges();
    expect(service.tasks.length).toBe(0);
    expect(el().querySelector('.dlg-error')?.textContent).toContain('Title cannot be empty');
    expect(close).not.toHaveBeenCalled();
  });

  it('edits an existing task, including its status', async () => {
    await open(s => ({ mode: 'edit', task: s.addTask({ title: 'Essay', priority: 'Low', dueDate: new Date(2027, 0, 1) })! }));
    expect((el().querySelector('.dlg-title') as HTMLInputElement).value).toBe('Essay');

    type('.dlg-title', 'Final essay');
    const status = el().querySelector('.dlg-status') as HTMLSelectElement;
    status.selectedIndex = [...status.options].findIndex(o => o.text === 'Done');
    status.dispatchEvent(new Event('change'));
    click('.dlg-save');

    expect(service.tasks[0]).toEqual(jasmine.objectContaining({ title: 'Final essay', status: 'Done', priority: 'Low' }));
  });

  it('deletes a task only after the user confirms', async () => {
    await open(s => ({ mode: 'edit', task: s.addTask({ title: 'Essay' })! }));
    confirmAnswer = false;
    click('.dlg-delete');
    await fixture.whenStable();
    expect(service.tasks.length).toBe(1);
    expect(close).not.toHaveBeenCalled();

    confirmAnswer = true;
    click('.dlg-delete');
    await fixture.whenStable();
    expect(service.tasks).toEqual([]);
    expect(close).toHaveBeenCalled();
  });
});
