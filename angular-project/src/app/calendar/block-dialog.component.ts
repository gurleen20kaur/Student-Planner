import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { ScheduleService } from '../schedule.service';
import { BLOCK_TYPES, BlockType, DAY_NAMES, DayOfWeek, isTime, ScheduleBlock } from '../models/schedule-block.model';
import { BLOCK_COLORS } from './task-events';

export type BlockDialogData =
  | { mode: 'add'; dayOfWeek: DayOfWeek; start: string; end: string }
  | { mode: 'edit'; block: ScheduleBlock };

/** Create, edit or delete a weekly schedule block. Overlaps are warned about, not blocked. */
@Component({
  selector: 'app-block-dialog',
  imports: [FormsModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ data.mode === 'add' ? 'Add schedule block' : 'Edit schedule block' }}</h2>
    <form (ngSubmit)="save()" (input)="error = ''" (change)="error = ''">
      <mat-dialog-content class="grid">
        <label class="wide">Title
          <input name="title" class="blk-title" [(ngModel)]="title" required cdkFocusInitial />
        </label>
        <label>Type
          <select name="type" class="blk-type" [(ngModel)]="type">
            @for (t of types; track t) { <option [ngValue]="t">{{ t }}</option> }
          </select>
        </label>
        <label>Day
          <select name="day" class="blk-day" [(ngModel)]="dayOfWeek">
            @for (d of days; track d; let i = $index) { <option [ngValue]="i">{{ d }}</option> }
          </select>
        </label>
        <label>Start <input type="time" name="start" class="blk-start" [(ngModel)]="start" required /></label>
        <label>End <input type="time" name="end" class="blk-end" [(ngModel)]="end" required /></label>
        <label>Location <input name="location" class="blk-location" [(ngModel)]="location" placeholder="Optional" /></label>
        <label>Colour
          <select name="color" class="blk-color" [(ngModel)]="color">
            <option [ngValue]="undefined">By type</option>
            @for (c of colors; track c.value) { <option [ngValue]="c.value">{{ c.name }}</option> }
          </select>
        </label>
        @if (overlaps().length) {
        <p class="wide blk-warning" role="status">
          Overlaps with {{ overlapText() }}. You can still save it.
        </p>
        }
        @if (error) { <p class="wide blk-error" role="alert">{{ error }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions>
        @if (data.mode === 'edit') {
        <button type="button" class="dlg-btn blk-delete" (click)="remove()">Delete</button>
        }
        <span class="spacer"></span>
        <button type="button" class="dlg-btn blk-cancel" mat-dialog-close>Cancel</button>
        <button type="submit" class="dlg-btn blk-save">{{ data.mode === 'add' ? 'Add' : 'Save' }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
    .wide { grid-column: 1 / -1; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; color: var(--c-ink); }
    input, select { height: 34px; border: 1px solid var(--c-line); border-radius: 8px; padding: 0 8px; font: inherit; }
    .blk-warning { margin: 0; padding: 8px 10px; border-radius: 8px; background: var(--c-rose-soft); border: 1px solid var(--c-rose); color: var(--c-ink); }
    .blk-error { margin: 0; color: var(--c-primary); font-weight: 600; }
    .spacer { flex: 1; }
    .dlg-btn { border: 1px solid transparent; border-radius: 999px; padding: 6px 16px; cursor: pointer; font-weight: 600; }
    .blk-save { background: var(--c-primary); color: var(--c-on-primary); }
    .blk-cancel { background: var(--c-surface); color: var(--c-ink); border-color: var(--c-line); }
    .blk-delete { background: var(--c-rose-soft); color: var(--c-ink); border-color: var(--c-rose); }
  `,
})
export class BlockDialogComponent {
  readonly data = inject<BlockDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<BlockDialogComponent>);
  private readonly schedule = inject(ScheduleService);

  readonly types = BLOCK_TYPES;
  readonly days = DAY_NAMES;
  readonly colors = BLOCK_COLORS;

  private readonly src = this.data.mode === 'edit' ? this.data.block : undefined;
  title = this.src?.title ?? '';
  type: BlockType = this.src?.type ?? 'class';
  dayOfWeek: DayOfWeek = this.src?.dayOfWeek ?? (this.data as { dayOfWeek: DayOfWeek }).dayOfWeek;
  start = this.src?.start ?? (this.data as { start: string }).start;
  end = this.src?.end ?? (this.data as { end: string }).end;
  location = this.src?.location ?? '';
  color: string | undefined = this.src?.color;
  error = '';

  /** Recomputed on each change detection; cheap for a handful of blocks. */
  overlaps(): ScheduleBlock[] {
    if (!isTime(this.start) || !isTime(this.end) || this.end <= this.start) return [];
    return this.schedule.overlapsWith({ dayOfWeek: this.dayOfWeek, start: this.start, end: this.end }, this.src?.id);
  }

  overlapText(): string {
    return this.overlaps().map(b => `${b.title} (${b.start}–${b.end})`).join(', ');
  }

  save() {
    const input = {
      title: this.title, type: this.type, dayOfWeek: this.dayOfWeek, start: this.start, end: this.end,
      location: this.location, color: this.color,
    };
    const result = this.src ? this.schedule.updateBlock(this.src.id, input) : this.schedule.addBlock(input);
    if (!result.ok) {
      this.error = result.error;
      return;
    }
    this.ref.close(true);
  }

  remove() {
    if (!this.src) return;
    this.schedule.removeBlock(this.src.id);
    this.ref.close(true);
  }
}
