import { Component, computed, inject, Injectable, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import {
  CalendarDatePipe, CalendarDayViewComponent, CalendarEvent, CalendarMonthViewComponent, CalendarNextViewDirective,
  CalendarPreviousViewDirective, CalendarTodayDirective, CalendarView, CalendarWeekViewComponent, DateAdapter, provideCalendar,
  CalendarDateFormatter, DateFormatterParams,
} from 'angular-calendar';
import { adapterFactory } from 'angular-calendar/date-adapters/date-fns';
import { addHours, endOfMonth, endOfWeek, format, setHours, startOfDay, startOfMonth, startOfWeek } from 'date-fns';

import { TaskListService } from '../task.service';
import { ScheduleService } from '../schedule.service';
import { Task } from '../models/task.model';
import { DayOfWeek, ScheduleBlock } from '../models/schedule-block.model';
import { blocksToEvents, isBlock, tasksToEvents } from './task-events';
import { TaskDialogComponent, TaskDialogData } from './task-dialog.component';
import { BlockDialogComponent, BlockDialogData } from './block-dialog.component';

const VIEW_LABELS: Record<CalendarView, string> = {
  [CalendarView.Month]: 'Month',
  [CalendarView.Week]: 'Week',
  [CalendarView.Day]: 'Day',
};

/**
 * The one calendar setup shared by the Calendar and Weekly pages:
 * shows every task with a due date, click a day to add a task due then, click a task to edit it.
 * With `showSchedule`, weekly schedule blocks repeat on every week shown, and time slots add blocks.
 */
/** "Mon" instead of "Monday" in the month header, so seven columns fit on a 375px phone. */
@Injectable()
class ShortDayFormatter extends CalendarDateFormatter {
  override monthViewColumnHeader({ date, locale }: DateFormatterParams): string {
    return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
  }
}

@Component({
  selector: 'app-task-calendar',
  providers: [provideCalendar({ provide: DateAdapter, useFactory: adapterFactory }, {
    dateFormatter: { provide: CalendarDateFormatter, useClass: ShortDayFormatter },
  })],
  imports: [
    CalendarPreviousViewDirective, CalendarTodayDirective, CalendarNextViewDirective,
    CalendarMonthViewComponent, CalendarWeekViewComponent, CalendarDayViewComponent, CalendarDatePipe, MatButtonModule,
  ],
  templateUrl: './task-calendar.component.html',
  styleUrl: './task-calendar.component.css',
})
export class TaskCalendarComponent {
  private readonly taskListService = inject(TaskListService);
  private readonly scheduleService = inject(ScheduleService);
  private readonly dialog = inject(MatDialog);

  /** Views this page offers; the first is shown initially. */
  readonly views = input<CalendarView[]>([CalendarView.Month, CalendarView.Day]);
  /** Also show weekly schedule blocks, and let time-slot clicks add blocks instead of tasks. */
  readonly showSchedule = input(false);

  readonly CalendarView = CalendarView;
  readonly labels = VIEW_LABELS;
  private readonly chosenView = signal<CalendarView | null>(null);
  readonly view = computed(() => this.chosenView() ?? this.views()[0]);
  readonly viewDate = signal(new Date());

  private readonly tasks = toSignal(this.taskListService.tasks$, { initialValue: [] as Task[] });
  private readonly blocks = toSignal(this.scheduleService.blocks$, { initialValue: [] as ScheduleBlock[] });
  readonly events = computed<CalendarEvent<Task | ScheduleBlock>[]>(() => {
    const taskEvents = tasksToEvents(this.tasks());
    if (!this.showSchedule()) return taskEvents;
    // Cover every day any view can show for viewDate (month grid incl. edge weeks), so blocks repeat wherever you navigate.
    const d = this.viewDate();
    return [...taskEvents, ...blocksToEvents(this.blocks(), startOfWeek(startOfMonth(d)), endOfWeek(endOfMonth(d)))];
  });

  setView(view: CalendarView) {
    this.chosenView.set(view);
  }

  addOn(date: Date) {
    this.open({ mode: 'add', date });
  }

  /** A time slot in week/day view: a schedule block when the schedule is shown, otherwise a task. */
  slotClicked(date: Date) {
    if (this.showSchedule()) this.addBlockAt(date);
    else this.addOn(date);
  }

  /** "+ Add block": the shown day at 9:00. */
  newBlock() {
    this.addBlockAt(setHours(startOfDay(this.viewDate()), 9));
  }

  addBlockAt(date: Date) {
    const end = addHours(date, 1);
    this.openBlock({
      mode: 'add',
      dayOfWeek: date.getDay() as DayOfWeek,
      start: format(date, 'HH:mm'),
      // A slot in the last hour would end at midnight; cap it so the default is still a valid block.
      end: end.getDate() === date.getDate() ? format(end, 'HH:mm') : '23:59',
    });
  }

  edit(event: CalendarEvent<Task | ScheduleBlock>) {
    // meta is a snapshot from when events were built; look up the live item in case it changed since.
    if (isBlock(event.meta)) {
      const block = this.scheduleService.blocks.find(b => b.id === event.meta!.id);
      if (block) this.openBlock({ mode: 'edit', block });
      return;
    }
    const task = this.taskListService.tasks.find(t => t.id === event.meta?.id);
    if (task) this.open({ mode: 'edit', task });
  }

  private open(data: TaskDialogData) {
    this.dialog.open(TaskDialogComponent, { data, width: '440px', maxWidth: '95vw' });
  }

  private openBlock(data: BlockDialogData) {
    this.dialog.open(BlockDialogComponent, { data, width: '480px', maxWidth: '95vw' });
  }
}
