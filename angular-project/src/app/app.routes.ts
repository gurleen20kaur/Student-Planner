import { Routes } from '@angular/router';
import { TaskListComponent } from './task-list/task-list.component';
import { CalendarViewComponent } from './calendar-view/calendar-view.component';
import { WeeklyViewComponent } from './weekly-view/weekly-view.component';
import { DashBoardComponent } from './dash-board/dash-board.component';
import { WelcomeComponent } from './welcome/welcome.component';
import { signedInGuard, signedOutGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'welcome', component: WelcomeComponent, title: 'Sign in · Student Planner', canActivate: [signedOutGuard] },
  { path: 'dashboard', component: DashBoardComponent, title: 'Dashboard · Student Planner', canActivate: [signedInGuard] },
  { path: 'todo', component: TaskListComponent, title: 'To-Do · Student Planner', canActivate: [signedInGuard] },
  { path: 'calendar', component: CalendarViewComponent, title: 'Calendar · Student Planner', canActivate: [signedInGuard] },
  { path: 'weekly-schedule', component: WeeklyViewComponent, title: 'Weekly schedule · Student Planner', canActivate: [signedInGuard] },
  { path: '**', redirectTo: 'dashboard' },
];
