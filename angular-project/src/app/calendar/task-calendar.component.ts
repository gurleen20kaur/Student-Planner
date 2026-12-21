import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import {
  CalendarDatePipe, CalendarDayViewComponent, CalendarEvent, CalendarMonthViewComponent, CalendarNextViewDirective,
  CalendarPreviousViewDirective, CalendarTodayDirective, CalendarView, CalendarWeekViewComponent, DateAdapter, provideCalendar,
} from 'angular-calendar';
import { adapterFactory } from 'angular-calendar/date-adapters/date-fns';

import { TaskListService } from '../task.service';
import { Task } from '../models/task.model';
import { tasksToEvents } from './task-events';
import { TaskDialogComponent, TaskDialogData } from './task-dialog.component';

const VIEW_LABELS: Record<CalendarView, string> = {
  [CalendarView.Month]: 'Month',
  [CalendarView.Week]: 'Week',
  [CalendarView.Day]: 'Day',
};

/**
 * The one calendar setup shared by the Calendar and Weekly pages:
 * shows every task with a due date, click a day to add a task due then, click a task to edit it.
 */
@Component({
  selector: 'app-task-calendar',
  providers: [provideCalendar({ provide: DateAdapter, useFactory: adapterFactory })],
  imports: [
    CalendarPreviousViewDirective, CalendarTodayDirective, CalendarNextViewDirective,
    CalendarMonthViewComponent, CalendarWeekViewComponent, CalendarDayViewComponent, CalendarDatePipe,
  ],
  templateUrl: './task-calendar.component.html',
  styleUrl: './task-calendar.component.css',
})
export class TaskCalendarComponent {
  private readonly taskListService = inject(TaskListService);
  private readonly dialog = inject(MatDialog);

  /** Views this page offers; the first is shown initially. */
  readonly views = input<CalendarView[]>([CalendarView.Month, CalendarView.Day]);

  readonly CalendarView = CalendarView;
  readonly labels = VIEW_LABELS;
  private readonly chosenView = signal<CalendarView | null>(null);
  readonly view = computed(() => this.chosenView() ?? this.views()[0]);
  viewDate = new Date();

  private readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });
  readonly events = computed(() => tasksToEvents(this.tasks()));

  setView(view: CalendarView) {
    this.chosenView.set(view);
  }

  addOn(date: Date) {
    this.open({ mode: 'add', date });
  }

  edit(event: CalendarEvent<Task>) {
    // meta is a snapshot from when events were built; look up the live task in case it changed since.
    const task = this.taskListService.tasks.find(t => t.id === event.meta?.id);
    if (task) this.open({ mode: 'edit', task });
  }

  private open(data: TaskDialogData) {
    this.dialog.open(TaskDialogComponent, { data, width: '440px', maxWidth: '95vw' });
  }
}
