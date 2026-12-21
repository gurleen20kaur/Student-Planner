import { TestBed } from '@angular/core/testing';
import { ScheduleImportComponent } from './schedule-import.component';
import { ScheduleService } from '../schedule.service';
import { TaskListService } from '../task.service';
import { ScheduleStorage } from '../schedule-storage';
import { TaskStorage } from '../task-storage';

const text = `PHYS 120
Lecture: Tue/Thu 1:00-2:20pm, Room 101
Assignment 2 due March 5, 2027`;

describe('ScheduleImportComponent', () => {
  let component: ScheduleImportComponent;
  let schedule: ScheduleService;
  let tasks: TaskListService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ScheduleImportComponent],
      providers: [
        { provide: ScheduleStorage, useValue: { load: () => [], save: () => {} } },
        { provide: TaskStorage, useValue: { load: () => [], save: () => {} } },
      ],
    });
    schedule = TestBed.inject(ScheduleService);
    tasks = TestBed.inject(TaskListService);
    const fixture = TestBed.createComponent(ScheduleImportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lists what it found and adds only the ticked items', () => {
    component.review(text);
    expect(component.blocks().length).toBe(2);
    expect(component.deadlines().length).toBe(1);
    expect(component.selectedCount()).toBe(3);

    component.blocks()[1].selected = false;
    component.touch();
    expect(component.selectedCount()).toBe(2);

    component.addSelected();
    expect(schedule.blocks.map(b => `${b.title} ${b.dayOfWeek} ${b.start}-${b.end} ${b.location}`))
      .toEqual(['PHYS 120 Lecture 2 13:00-14:20 Room 101']);
    expect(tasks.tasks.map(t => [t.title, t.course, t.dueDate?.toDateString()]))
      .toEqual([['Assignment 2', 'PHYS 120', new Date(2027, 2, 5).toDateString()]]);
    expect(component.message()).toBe('Added 1 schedule block and 1 task.');
  });

  it('leaves things already in the planner unticked on a second import', () => {
    component.review(text);
    component.addSelected();
    component.review(text);
    expect(component.blocks().map(b => [b.selected, b.note])).toEqual([[false, 'already in schedule'], [false, 'already in schedule']]);
    expect(component.deadlines()[0].note).toBe('already a task');
    expect(component.selectedCount()).toBe(0);
  });

  it('explains when a PDF has no text', () => {
    component.review('   ');
    expect(component.message()).toContain('no selectable text');
  });
});
