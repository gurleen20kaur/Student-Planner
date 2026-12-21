import { Routes } from '@angular/router';
import { TaskListComponent } from './task-list/task-list.component';
import { CalendarViewComponent } from './calendar-view/calendar-view.component';
import { WeeklyViewComponent } from './weekly-view/weekly-view.component';
import { DashBoardComponent } from './dash-board/dash-board.component';
import { WelcomeComponent } from './welcome/welcome.component';
import { signedInGuard, signedOutGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'welcome', component: WelcomeComponent, canActivate: [signedOutGuard] },
  { path: 'dashboard', component: DashBoardComponent, canActivate: [signedInGuard] },
  { path: 'todo', component: TaskListComponent, canActivate: [signedInGuard] },
  { path: 'calendar', component: CalendarViewComponent, canActivate: [signedInGuard] },
  { path: 'weekly-schedule', component: WeeklyViewComponent, canActivate: [signedInGuard] },
  { path: '**', redirectTo: 'dashboard' },
];
