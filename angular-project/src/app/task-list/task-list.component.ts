import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { provideNativeDateAdapter } from '@angular/material/core';

import { TaskListService } from '../task.service';
import { Task, Priority } from '../models/task.model';

@Component({
  selector: 'app-task-list',
  providers: [provideNativeDateAdapter()],
  imports: [DatePipe, FormsModule, MatInputModule, MatDatepickerModule, MatFormFieldModule],
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.css'
})
export class TaskListComponent {
  private readonly taskListService = inject(TaskListService);

  readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });
  readonly priorities: Priority[] = ['High', 'Medium', 'Low'];

  newTask = '';
  newPriority: Priority | undefined = undefined;
  newDueDate: Date | undefined = undefined;

  addTask() {
    if (!this.newTask.trim()) return;
    this.taskListService.addTask(this.newTask, this.newPriority, this.newDueDate);

    this.newTask = '';
    this.newPriority = undefined;
    this.newDueDate = undefined;
  }

  removeTask(task: Task): void {
    this.taskListService.removeTask(task.id);
  }

  taskDone(event: Event, task: Task) {
    const checked = (event.target as HTMLInputElement).checked;
    this.taskListService.setDone(task.id, checked);
  }

  changePriority(task: Task, priority: Priority | undefined) {
    this.taskListService.setPriority(task.id, priority);
  }

  removeAllTasks() {
    this.taskListService.removeAll();
  }

  removeCompletedTasks() {
    this.taskListService.removeCompleted();
  }
}
