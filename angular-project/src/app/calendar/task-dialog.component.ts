import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { ConfirmService } from '../shared/confirm-dialog.component';

import { TaskListService } from '../task.service';
import { Priority, PRIORITIES, Status, STATUSES, Task } from '../models/task.model';

export type TaskDialogData = { mode: 'add'; date: Date } | { mode: 'edit'; task: Task };

/** Add a task due on a chosen day, or edit/delete an existing one. Changes go straight through TaskListService. */
@Component({
  selector: 'app-task-dialog',
  providers: [provideNativeDateAdapter()],
  imports: [FormsModule, MatDialogModule, MatDatepickerModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.mode === 'add' ? 'Add task' : 'Edit task' }}</h2>
    <form (ngSubmit)="save()">
      <mat-dialog-content class="dialog-grid">
        <mat-form-field class="wide">
          <mat-label>Title</mat-label>
          <input matInput name="title" class="dlg-title" [(ngModel)]="title" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field class="wide">
          <mat-label>Course (optional)</mat-label>
          <input matInput name="course" class="dlg-course" [(ngModel)]="course" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Priority</mat-label>
          <select matNativeControl name="priority" class="dlg-priority" [(ngModel)]="priority">
            <option [ngValue]="undefined">No priority</option>
            @for (p of priorities; track p) { <option [ngValue]="p">{{ p }}</option> }
          </select>
        </mat-form-field>
        @if (data.mode === 'edit') {
        <mat-form-field>
          <mat-label>Status</mat-label>
          <select matNativeControl name="status" class="dlg-status" [(ngModel)]="status">
            @for (s of statuses; track s) { <option [ngValue]="s">{{ s }}</option> }
          </select>
        </mat-form-field>
        }
        <mat-form-field class="wide">
          <mat-label>Due date</mat-label>
          <input matInput name="due" class="dlg-due" [matDatepicker]="picker" [(ngModel)]="dueDate" />
          <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
          <mat-datepicker #picker></mat-datepicker>
        </mat-form-field>
        @if (error) { <p class="wide dialog-error dlg-error" role="alert">{{ error }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions>
        @if (data.mode === 'edit') {
        <button matButton type="button" class="danger dlg-delete" (click)="remove()">Delete</button>
        }
        <span class="spacer"></span>
        <button matButton="outlined" type="button" class="dlg-cancel" mat-dialog-close>Cancel</button>
        <button matButton="filled" type="submit" class="dlg-save">{{ data.mode === 'add' ? 'Add' : 'Save' }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class TaskDialogComponent {
  readonly data = inject<TaskDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<TaskDialogComponent>);
  private readonly tasks = inject(TaskListService);
  private readonly confirm = inject(ConfirmService);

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

  async remove() {
    if (this.data.mode !== 'edit') return;
    const { task } = this.data;
    const ok = await this.confirm.ask({ title: 'Delete this task?', message: `“${task.title}” will be removed for good.`, confirmText: 'Delete task' });
    if (!ok) return;
    this.tasks.removeTask(task.id);
    this.ref.close(true);
  }
}
