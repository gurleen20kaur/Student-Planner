import { inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { BlockDialogComponent } from './block-dialog.component';
import { ScheduleService } from '../schedule.service';
import { ScheduleStorage } from '../schedule-storage';
import { ConfirmService } from '../shared/confirm-dialog.component';

describe('BlockDialogComponent', () => {
  let schedule: ScheduleService;
  let close: jasmine.Spy;

  /** `data` may read the service, e.g. to edit a block it just added. */
  function open(data: (s: ScheduleService) => unknown) {
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      imports: [BlockDialogComponent],
      providers: [
        { provide: ScheduleStorage, useValue: { load: () => [], save: () => {} } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useFactory: () => data(inject(ScheduleService)) },
        { provide: ConfirmService, useValue: { ask: async () => true } },
      ],
    });
    schedule = TestBed.inject(ScheduleService);
    const fixture = TestBed.createComponent(BlockDialogComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('refuses an end time that is not after the start, and keeps the dialog open', () => {
    const f = open(() => ({ mode: 'add', dayOfWeek: 1, start: '10:00', end: '11:00' }));
    const c = f.componentInstance;
    c.title = 'Lecture';
    c.end = '09:00';
    c.save();
    f.detectChanges();
    expect(schedule.blocks).toEqual([]);
    expect(close).not.toHaveBeenCalled();
    expect(f.nativeElement.querySelector('.blk-error').textContent).toContain('End time must be after');
  });

  it('warns about an overlap but still saves', () => {
    const f = open(() => ({ mode: 'add', dayOfWeek: 1, start: '10:30', end: '11:30' }));
    schedule.addBlock({ title: 'Lecture', type: 'class', dayOfWeek: 1, start: '10:00', end: '11:00' });
    const c = f.componentInstance;
    c.title = 'Study group';
    f.detectChanges();
    expect(f.nativeElement.querySelector('.blk-warning').textContent).toContain('Lecture (10:00–11:00)');
    c.save();
    expect(schedule.blocks.length).toBe(2);
    expect(close).toHaveBeenCalled();
  });

  it('edits an existing block, ignoring itself for overlaps, and deletes it', async () => {
    const lab = { title: 'Lab', type: 'class' as const, dayOfWeek: 2 as const, start: '14:00', end: '16:00' };
    const f = open(s => ({ mode: 'edit', block: (s.addBlock(lab) as { block: unknown }).block }));
    const c = f.componentInstance;
    expect(c.title).toBe('Lab');
    expect(c.overlaps()).toEqual([]);

    c.end = '17:00';
    c.save();
    expect(schedule.blocks.map(b => b.end)).toEqual(['17:00']);

    await c.remove();
    expect(schedule.blocks).toEqual([]);
    expect(close).toHaveBeenCalledTimes(2);
  });
});
