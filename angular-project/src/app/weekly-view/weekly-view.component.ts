import { Component } from '@angular/core';
import { CalendarView } from 'angular-calendar';
import { TaskCalendarComponent } from '../calendar/task-calendar.component';

@Component({
  selector: 'app-weekly-view',
  imports: [TaskCalendarComponent],
  template: `<app-task-calendar [views]="views" />`,
})
export class WeeklyViewComponent {
  readonly views = [CalendarView.Week, CalendarView.Day];
}
