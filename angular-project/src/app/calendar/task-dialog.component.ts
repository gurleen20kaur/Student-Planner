import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideNativeDateAdapter } from '@angular/material/core';

import { TaskListService } from '../task.service';
import { Priority, PRIORITIES, Status, STATUSES, Task } from '../models/task.model';

export type TaskDialogData = { mode: 'add'; date: Date } | { mode: 'edit'; task: Task };

/** Add a task due on a chosen day, or edit/delete an existing one. Changes go straight through TaskListService. */
@Component({
  selector: 'app-task-dialog',
  providers: [provideNativeDateAdapter()],
  imports: [FormsModule, MatDialogModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ data.mode === 'add' ? 'Add task' : 'Edit task' }}</h2>
    <form (ngSubmit)="save()" class="dialog-form">
      <mat-dialog-content>
        <mat-form-field>
          <mat-label>Title</mat-label>
          <input matInput name="title" class="dlg-title" [(ngModel)]="title" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Course (optional)</mat-label>
          <input matInput name="course" class="dlg-course" [(ngModel)]="course" />
        </mat-form-field>
        <div class="row">
          <label>Priority
            <select name="priority" class="dlg-priority" [(ngModel)]="priority">
              <option [ngValue]="undefined">No priority</option>
              @for (p of priorities; track p) { <option [ngValue]="p">{{ p }}</option> }
            </select>
          </label>
          @if (data.mode === 'edit') {
          <label>Status
            <select name="status" class="dlg-status" [(ngModel)]="status">
              @for (s of statuses; track s) { <option [ngValue]="s">{{ s }}</option> }
            </select>
          </label>
          }
        </div>
        <mat-form-field>
          <mat-label>Due date</mat-label>
          <input matInput name="due" class="dlg-due" [matDatepicker]="picker" [(ngModel)]="dueDate" />
          <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
          <mat-datepicker #picker></mat-datepicker>
        </mat-form-field>
        @if (error) { <p class="dlg-error" role="alert">{{ error }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions>
        @if (data.mode === 'edit') {
        <button type="button" class="dlg-btn dlg-delete" (click)="remove()">Delete</button>
        }
        <span class="spacer"></span>
        <button type="button" class="dlg-btn dlg-cancel" mat-dialog-close>Cancel</button>
        <button type="submit" class="dlg-btn dlg-save">{{ data.mode === 'add' ? 'Add' : 'Save' }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .dialog-form mat-form-field { width: 100%; }
    .row { display: flex; gap: 1rem; margin-bottom: 1rem; }
    .row label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    .row select { height: 32px; border: 1px solid var(--c-line); border-radius: 8px; padding: 0 8px; }
    .spacer { flex: 1; }
    .dlg-btn { border: 1px solid transparent; border-radius: 999px; padding: 6px 16px; cursor: pointer; font-weight: 600; }
    .dlg-save { background: var(--c-primary); color: var(--c-on-primary); }
    .dlg-cancel { background: var(--c-surface); color: var(--c-ink); border-color: var(--c-line); }
    .dlg-delete { background: var(--c-rose-soft); color: var(--c-ink); border-color: var(--c-rose); }
    .dlg-error { color: var(--c-primary); font-weight: 600; margin: 0; }
  `,
})
export class TaskDialogComponent {
  readonly data = inject<TaskDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<TaskDialogComponent>);
  private readonly tasks = inject(TaskListService);

  readonly priorities = PRIORITIES;
  readonly statuses = STATUSES;

  title = this.data.mode === 'edit' ? this.data.task.title : '';
  course = this.data.mode === 'edit' ? this.data.task.course ?? '' : '';
  priority: Priority | undefined = this.data.mode === 'edit' ? this.data.task.priority : undefined;
  status: Status = this.data.mode === 'edit' ? this.data.task.status : 'To Do';
  dueDate: Date | null = this.data.mode === 'edit' ? this.data.task.dueDate ?? null : this.data.date;
  error = '';

  save() {
    if (!this.title.trim()) {
      this.error = 'Title cannot be empty.';
      return;
    }
    const fields = { title: this.title, course: this.course, priority: this.priority, dueDate: this.dueDate ?? undefined };
    if (this.data.mode === 'add') {
      this.tasks.addTask(fields);
    } else {
      this.tasks.updateTask(this.data.task.id, { ...fields, status: this.status });
    }
    this.ref.close(true);
  }

  remove() {
    if (this.data.mode !== 'edit') return;
    this.tasks.removeTask(this.data.task.id);
    this.ref.close(true);
  }
}
