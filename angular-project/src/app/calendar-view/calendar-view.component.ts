import { Component } from '@angular/core';
import { CalendarView } from 'angular-calendar';
import { TaskCalendarComponent } from '../calendar/task-calendar.component';

@Component({
  selector: 'app-calendar-view',
  imports: [TaskCalendarComponent],
  template: `<app-task-calendar [views]="views" />`,
})
export class CalendarViewComponent {
  readonly views = [CalendarView.Month, CalendarView.Day];
}
