import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { ConfirmService } from '../shared/confirm-dialog.component';

import { TaskListService } from '../task.service';
import { Priority, PRIORITIES, Status, STATUSES, Task } from '../models/task.model';
import {
  applyQuery, DEFAULT_QUERY, dueState, DueState, PriorityFilter, SortDirection, SortKey, StatusFilter, TaskQuery,
} from './task-filters';

/** Working copy of a task while it is being edited. */
interface EditDraft {
  title: string;
  status: Status;
  priority: Priority | undefined;
  dueDate: Date | null;
  course: string;
}

@Component({
  selector: 'app-task-list',
  providers: [provideNativeDateAdapter()],
  imports: [DatePipe, FormsModule, MatInputModule, MatDatepickerModule, MatFormFieldModule, MatButtonModule],
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.css'
})
export class TaskListComponent {
  private readonly taskListService = inject(TaskListService);
  private readonly confirm = inject(ConfirmService);

  readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });
  readonly priorities = PRIORITIES;
  readonly statuses = STATUSES;
  readonly sortOptions: { key: SortKey; label: string }[] = [
    { key: 'createdAt', label: 'Created date' },
    { key: 'dueDate', label: 'Due date' },
    { key: 'priority', label: 'Priority' },
  ];

  // New task form
  newTask = '';
  newPriority: Priority | undefined = undefined;
  newDueDate: Date | null = null;
  newCourse = '';

  // Filters and sorting
  readonly query = signal<TaskQuery>({ ...DEFAULT_QUERY });
  readonly visibleTasks = computed(() => applyQuery(this.tasks(), this.query()));
  readonly isFiltered = computed(() => {
    const q = this.query();
    return q.status !== 'All' || q.priority !== 'All' || q.search.trim() !== '';
  });

  // Inline editing
  readonly editingId = signal<string | null>(null);
  draft: EditDraft = emptyDraft();
  editError = '';

  addTask() {
    const added = this.taskListService.addTask({
      title: this.newTask,
      priority: this.newPriority,
      dueDate: this.newDueDate ?? undefined,
      course: this.newCourse,
    });
    if (!added) return;

    this.newTask = '';
    this.newPriority = undefined;
    this.newDueDate = null;
    this.newCourse = '';
  }

  // --- status ---
  taskDone(event: Event, task: Task) {
    const checked = (event.target as HTMLInputElement).checked;
    this.taskListService.setDone(task.id, checked);
  }

  advanceStatus(task: Task) {
    this.taskListService.advanceStatus(task.id);
  }

  // --- filters ---
  setStatusFilter(status: StatusFilter) { this.patchQuery({ status }); }
  setPriorityFilter(priority: PriorityFilter) { this.patchQuery({ priority }); }
  setSearch(search: string) { this.patchQuery({ search }); }
  setSort(sortBy: SortKey) { this.patchQuery({ sortBy }); }
  toggleDirection() {
    this.patchQuery({ direction: this.query().direction === 'asc' ? 'desc' : 'asc' as SortDirection });
  }
  clearFilters() {
    this.patchQuery({ status: 'All', priority: 'All', search: '' });
  }

  private patchQuery(changes: Partial<TaskQuery>) {
    this.query.update(q => ({ ...q, ...changes }));
  }

  // --- due highlighting ---
  dueState(task: Task): DueState {
    return dueState(task);
  }

  // --- editing ---
  startEdit(task: Task) {
    this.editingId.set(task.id);
    this.editError = '';
    this.draft = {
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ?? null,
      course: task.course ?? '',
    };
  }

  cancelEdit() {
    this.editingId.set(null);
    this.editError = '';
    this.draft = emptyDraft();
  }

  saveEdit() {
    const id = this.editingId();
    if (!id) return;
    if (!this.draft.title.trim()) {
      this.editError = 'Title cannot be empty.';
      return;
    }
    this.taskListService.updateTask(id, {
      title: this.draft.title,
      status: this.draft.status,
      priority: this.draft.priority,
      dueDate: this.draft.dueDate ?? undefined,
      course: this.draft.course,
    });
    this.cancelEdit();
  }

  clearDraftDueDate() {
    this.draft = { ...this.draft, dueDate: null };
  }

  // --- removal (each asks first) ---
  async removeTask(task: Task): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete this task?', message: `“${task.title}” will be removed for good.`, confirmText: 'Delete task',
    });
    if (!ok) return;
    if (this.editingId() === task.id) this.cancelEdit();
    this.taskListService.removeTask(task.id);
  }

  async removeAllTasks() {
    const n = this.tasks().length;
    const ok = await this.confirm.ask({
      title: 'Empty your To-Do list?',
      message: `All ${n} task${n === 1 ? '' : 's'} will be deleted, including unfinished ones. This can’t be undone.`,
      confirmText: 'Delete all',
    });
    if (!ok) return;
    this.cancelEdit();
    this.taskListService.removeAll();
  }

  async removeCompletedTasks() {
    const n = this.tasks().filter(t => t.status === 'Done').length;
    if (!n) return;
    const ok = await this.confirm.ask({
      title: 'Remove completed tasks?',
      message: `${n} completed task${n === 1 ? '' : 's'} will be deleted. This can’t be undone.`,
      confirmText: 'Remove completed',
    });
    if (ok) this.taskListService.removeCompleted();
  }

  readonly doneCount = computed(() => this.tasks().filter(t => t.status === 'Done').length);
}

function emptyDraft(): EditDraft {
  return { title: '', status: 'To Do', priority: undefined, dueDate: null, course: '' };
}
