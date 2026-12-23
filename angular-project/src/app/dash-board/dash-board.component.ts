import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { addDays, endOfDay, isAfter } from 'date-fns';

import { TaskListService } from '../task.service';
import { PRIORITIES, STATUSES, Task } from '../models/task.model';
import { dueState, sortTasks } from '../task-list/task-filters';

@Component({
  selector: 'app-dash-board',
  imports: [DatePipe, RouterLink, MatButtonModule, MatCardModule],
  templateUrl: './dash-board.component.html',
  styleUrl: './dash-board.component.css'
})
export class DashBoardComponent {
  private readonly taskListService = inject(TaskListService);

  readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });

  readonly total = computed(() => this.tasks().length);

  readonly statusCounts = computed(() =>
    STATUSES.map(status => ({ status, count: this.tasks().filter(t => t.status === status).length }))
  );

  readonly doneCount = computed(() => this.tasks().filter(t => t.status === 'Done').length);
  readonly percentDone = computed(() => (this.total() ? Math.round((this.doneCount() / this.total()) * 100) : 0));

  readonly priorityCounts = computed(() => [
    ...PRIORITIES.map(priority => ({ priority: priority as string, count: this.tasks().filter(t => t.priority === priority).length })),
    { priority: 'None', count: this.tasks().filter(t => !t.priority).length },
  ]);

  // shortcut: "now" is read when the task list changes, not on a timer; a page left open past midnight keeps yesterday's buckets until the next change or reload.
  readonly overdue = computed(() => byDue(this.tasks().filter(t => dueState(t) === 'overdue')));
  readonly dueToday = computed(() => byDue(this.tasks().filter(t => dueState(t) === 'today')));
  /** Open tasks due after today and within the next 7 days. */
  readonly dueThisWeek = computed(() => {
    const today = endOfDay(new Date());
    const weekEnd = endOfDay(addDays(today, 7));
    return byDue(this.tasks().filter(t =>
      t.status !== 'Done' && t.dueDate && isAfter(t.dueDate, today) && !isAfter(t.dueDate, weekEnd)
    ));
  });

  readonly dueSections = computed(() => [
    { key: 'overdue', title: 'Overdue', tasks: this.overdue(), empty: 'Nothing overdue.' },
    { key: 'today', title: 'Due today', tasks: this.dueToday(), empty: 'Nothing due today.' },
    { key: 'week', title: 'Next 7 days', tasks: this.dueThisWeek(), empty: 'Nothing due in the next 7 days.' },
  ]);
}

function byDue(tasks: Task[]): Task[] {
  return sortTasks(tasks, 'dueDate', 'asc');
}
