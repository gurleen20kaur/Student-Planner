import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScheduleImportComponent } from './schedule-import.component';
import { ScheduleService } from '../schedule.service';
import { TaskListService } from '../task.service';
import { ScheduleStorage } from '../schedule-storage';
import { TaskStorage } from '../task-storage';
import { makePdf } from './pdf-text.spec';

const text = `PHYS 120
Lecture: Tue/Thu 1:00-2:20pm, Room 101
Assignment 2 due March 5, 2027`;

describe('ScheduleImportComponent', () => {
  let component: ScheduleImportComponent;
  let schedule: ScheduleService;
  let tasks: TaskListService;
  let fixture: ComponentFixture<ScheduleImportComponent>;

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
    fixture = TestBed.createComponent(ScheduleImportComponent);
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

  /** Fires the file input's change event as if the user picked `file` (or cancelled the picker). */
  async function choose(file?: File) {
    const input = fixture.nativeElement.querySelector('.pdf-input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: file ? [file] : [] });
    await component.onFile({ target: input } as unknown as Event);
    fixture.detectChanges();
  }
  const shown = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector(sel)?.textContent?.trim();

  it('reads a chosen PDF and shows the review list', async () => {
    const pdf = makePdf([
      { text: 'PHYS 120', y: 700 },
      { text: 'Lecture: Tue/Thu 1:00-2:20pm, Room 101', y: 680 },
      { text: 'Assignment 2 due March 5, 2027', y: 660 },
    ]);
    await choose(new File([pdf], 'outline.pdf', { type: 'application/pdf' }));
    expect(component.busy()).toBeFalse();
    expect(shown('.file-name')).toBe('outline.pdf');
    expect(shown('.import-message')).toBe('Found 2 class times and 1 deadline for PHYS 120. Untick anything you don’t want.');
    expect(fixture.nativeElement.querySelectorAll('.found-blocks li').length).toBe(2);
    expect(shown('.add-selected')).toBe('Add selected (3)');
  });

  it('turns away a file that is not a PDF', async () => {
    await choose(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(shown('.import-message')).toContain('isn’t a PDF');
    expect(component.blocks()).toEqual([]);
  });

  it('says so when the PDF cannot be read', async () => {
    spyOn(console, 'warn');
    await choose(new File(['%PDF-1.4 broken'], 'broken.pdf', { type: 'application/pdf' }));
    expect(shown('.import-message')).toContain('Couldn’t read that PDF');
    expect(component.busy()).toBeFalse();
  });

  it('does nothing when the picker is cancelled', async () => {
    await choose();
    expect(component.message()).toBe('');
    expect(component.fileName()).toBe('');
  });

  it('flags a found class that overlaps an existing block, and Discard clears the review', () => {
    schedule.addBlock({ title: 'Work shift', type: 'other', dayOfWeek: 2, start: '12:00', end: '14:00' });
    component.review(text);
    expect(component.blocks()[0].note).toBe('overlaps another block');
    expect(component.blocks()[0].selected).toBeTrue();

    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.discard') as HTMLButtonElement).click();
    expect(component.blocks()).toEqual([]);
    expect(component.deadlines()).toEqual([]);
  });

  it('reports when an outline has text but no dates or class times', () => {
    component.review('Welcome to the course. Be kind to each other.');
    expect(component.message()).toBe('No class times or dated deadlines were found in this outline.');
  });
});
