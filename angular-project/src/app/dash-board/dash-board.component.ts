import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { TaskListService } from '../task.service';
import { Task } from '../models/task.model';

@Component({
  selector: 'app-dash-board',
  imports: [],
  templateUrl: './dash-board.component.html',
  styleUrl: './dash-board.component.css'
})
export class DashBoardComponent {
  private readonly taskListService = inject(TaskListService);

  readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });
  readonly numOfTasks = computed(() => this.tasks().length);
}
