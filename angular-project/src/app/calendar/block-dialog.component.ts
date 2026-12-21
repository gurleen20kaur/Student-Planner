import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { ConfirmService } from '../shared/confirm-dialog.component';

import { ScheduleService } from '../schedule.service';
import { BLOCK_TYPES, BlockType, DAY_NAMES, DayOfWeek, isTime, ScheduleBlock } from '../models/schedule-block.model';
import { BLOCK_COLORS } from './task-events';

export type BlockDialogData =
  | { mode: 'add'; dayOfWeek: DayOfWeek; start: string; end: string }
  | { mode: 'edit'; block: ScheduleBlock };

/** Create, edit or delete a weekly schedule block. Overlaps are warned about, not blocked. */
@Component({
  selector: 'app-block-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.mode === 'add' ? 'Add schedule block' : 'Edit schedule block' }}</h2>
    <form (ngSubmit)="save()" (input)="error = ''" (change)="error = ''">
      <mat-dialog-content class="dialog-grid">
        <mat-form-field class="wide">
          <mat-label>Title</mat-label>
          <input matInput name="title" class="blk-title" [(ngModel)]="title" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Type</mat-label>
          <select matNativeControl name="type" class="blk-type" [(ngModel)]="type">
            @for (t of types; track t) { <option [ngValue]="t">{{ t }}</option> }
          </select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Day</mat-label>
          <select matNativeControl name="day" class="blk-day" [(ngModel)]="dayOfWeek">
            @for (d of days; track d; let i = $index) { <option [ngValue]="i">{{ d }}</option> }
          </select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Start</mat-label>
          <input matInput type="time" name="start" class="blk-start" [(ngModel)]="start" required />
        </mat-form-field>
        <mat-form-field>
          <mat-label>End</mat-label>
          <input matInput type="time" name="end" class="blk-end" [(ngModel)]="end" required />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Location (optional)</mat-label>
          <input matInput name="location" class="blk-location" [(ngModel)]="location" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Colour</mat-label>
          <select matNativeControl name="color" class="blk-color" [(ngModel)]="color">
            <option [ngValue]="undefined">By type</option>
            @for (c of colors; track c.value) { <option [ngValue]="c.value">{{ c.name }}</option> }
          </select>
        </mat-form-field>
        @if (overlaps().length) {
        <p class="wide dialog-warning blk-warning" role="status">Overlaps with {{ overlapText() }}. You can still save it.</p>
        }
        @if (error) { <p class="wide dialog-error blk-error" role="alert">{{ error }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions>
        @if (data.mode === 'edit') {
        <button matButton type="button" class="danger blk-delete" (click)="remove()">Delete</button>
        }
        <span class="spacer"></span>
        <button matButton="outlined" type="button" class="blk-cancel" mat-dialog-close>Cancel</button>
        <button matButton="filled" type="submit" class="blk-save">{{ data.mode === 'add' ? 'Add' : 'Save' }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class BlockDialogComponent {
  readonly data = inject<BlockDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<BlockDialogComponent>);
  private readonly schedule = inject(ScheduleService);
  private readonly confirm = inject(ConfirmService);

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

  async remove() {
    const block = this.src;
    if (!block) return;
    const ok = await this.confirm.ask({
      title: 'Delete this block?', message: `“${block.title}” will be removed from every week.`, confirmText: 'Delete block',
    });
    if (!ok) return;
    this.schedule.removeBlock(block.id);
    this.ref.close(true);
  }
}
