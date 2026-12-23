import { Component } from '@angular/core';
import { CalendarView } from 'angular-calendar';
import { TaskCalendarComponent } from '../calendar/task-calendar.component';
import { ScheduleImportComponent } from '../schedule-import/schedule-import.component';

@Component({
  selector: 'app-weekly-view',
  imports: [TaskCalendarComponent, ScheduleImportComponent],
  template: `
    <app-task-calendar [views]="views" [showSchedule]="true" />
    <app-schedule-import />
  `,
})
export class WeeklyViewComponent {
  readonly views = [CalendarView.Week, CalendarView.Day];
}
