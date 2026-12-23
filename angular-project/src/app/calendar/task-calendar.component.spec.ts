import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { CalendarView } from 'angular-calendar';

import { TaskCalendarComponent } from './task-calendar.component';
import { TaskDialogComponent } from './task-dialog.component';
import { BlockDialogComponent } from './block-dialog.component';
import { ScheduleService } from '../schedule.service';
import { ScheduleStorage } from '../schedule-storage';
import { TaskListService } from '../task.service';
import { TaskStorage } from '../task-storage';
import { Task } from '../models/task.model';

class MemoryStorage extends TaskStorage {
  load(): Task[] { return []; }
  save(): void {}
}

describe('TaskCalendarComponent', () => {
  let fixture: ComponentFixture<TaskCalendarComponent>;
  let component: TaskCalendarComponent;
  let service: TaskListService;
  let openSpy: jasmine.Spy;

  beforeEach(() => {
    openSpy = jasmine.createSpy('open');
    TestBed.configureTestingModule({
      imports: [TaskCalendarComponent],
      providers: [
        { provide: TaskStorage, useValue: new MemoryStorage() },
        { provide: ScheduleStorage, useValue: { load: () => [], save: () => {} } },
        { provide: MatDialog, useValue: { open: openSpy } },
      ],
    });
    service = TestBed.inject(TaskListService);
    fixture = TestBed.createComponent(TaskCalendarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('has no hardcoded events', () => {
    expect(component.events()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('An event');
  });

  it('follows the task list: add, complete, remove', () => {
    const t = service.addTask({ title: 'Quiz', priority: 'High', dueDate: new Date() })!;
    service.addTask({ title: 'No date' });
    expect(component.events().map(e => e.title)).toEqual(['Quiz']);

    service.setDone(t.id, true);
    expect(component.events()[0].cssClass).toBe('cal-task-done');

    service.removeTask(t.id);
    expect(component.events()).toEqual([]);
  });

  it('shows the task on its day in month view', () => {
    service.addTask({ title: 'Quiz', dueDate: new Date() });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cal-day-cell.cal-today .cal-event')).not.toBeNull();
  });

  it('opens the add dialog for a clicked day and the edit dialog with the live task', () => {
    const day = new Date(2027, 0, 15);
    component.addOn(day);
    expect(openSpy).toHaveBeenCalledWith(TaskDialogComponent, jasmine.objectContaining({ data: { mode: 'add', date: day } }));

    const t = service.addTask({ title: 'Quiz', dueDate: day })!;
    const event = component.events()[0];
    service.updateTask(t.id, { title: 'Quiz (moved)' });
    component.edit(event);
    expect(openSpy.calls.mostRecent().args[1].data).toEqual({ mode: 'edit', task: service.tasks[0] });
  });

  it('starts on the first view it is given', () => {
    fixture.componentRef.setInput('views', [CalendarView.Week, CalendarView.Day]);
    fixture.detectChanges();
    expect(component.view()).toBe(CalendarView.Week);
    expect(fixture.nativeElement.querySelector('mwl-calendar-week-view')).not.toBeNull();
  });

  describe('with the weekly schedule', () => {
    let schedule: ScheduleService;

    beforeEach(() => {
      schedule = TestBed.inject(ScheduleService);
      fixture.componentRef.setInput('views', [CalendarView.Week, CalendarView.Day]);
      fixture.componentRef.setInput('showSchedule', true);
      fixture.detectChanges();
    });

    it('repeats a weekly class on every week navigated to, alongside task due dates', () => {
      schedule.addBlock({ title: 'CHEM 110 Lecture', type: 'class', dayOfWeek: 1, start: '10:00', end: '11:30' });
      service.addTask({ title: 'Quiz', dueDate: new Date(2031, 2, 5) });

      for (const week of [new Date(2026, 11, 21), new Date(2027, 0, 6), new Date(2031, 2, 5)]) {
        component.viewDate.set(week);
        fixture.detectChanges();
        const shown = fixture.nativeElement.querySelectorAll('mwl-calendar-week-view .cal-event');
        const titles = [...shown].map((e: Element) => e.textContent!.trim());
        expect(titles).toContain('CHEM 110 Lecture');
      }
      expect(fixture.nativeElement.textContent).toContain('Quiz');
    });

    it('is hidden on pages without the schedule', () => {
      schedule.addBlock({ title: 'Lab', type: 'class', dayOfWeek: 2, start: '14:00', end: '16:00' });
      fixture.componentRef.setInput('showSchedule', false);
      expect(component.events()).toEqual([]);
    });

    it('opens the block dialog for time slots and for block events', () => {
      component.slotClicked(new Date(2027, 0, 6, 14, 30)); // Wednesday
      expect(openSpy).toHaveBeenCalledWith(BlockDialogComponent, jasmine.objectContaining({
        data: { mode: 'add', dayOfWeek: 3, start: '14:30', end: '15:30' },
      }));
      component.slotClicked(new Date(2027, 0, 6, 23, 30));
      expect(openSpy.calls.mostRecent().args[1].data.end).toBe('23:59');

      const block = (schedule.addBlock({ title: 'Lab', type: 'class', dayOfWeek: 2, start: '14:00', end: '16:00' }) as { block: unknown }).block;
      component.edit(component.events()[0]);
      expect(openSpy.calls.mostRecent().args).toEqual([BlockDialogComponent, jasmine.objectContaining({ data: { mode: 'edit', block } })]);
    });
  });
});
