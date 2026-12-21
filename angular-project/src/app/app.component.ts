import { Component, effect, inject, untracked } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { UserService } from './user.service';
import { TaskListService } from './task.service';
import { dueSoon, reminderText } from './task-list/task-filters';
import { ProfileDialogComponent } from './welcome/profile-dialog.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatTabsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  readonly users = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly tasks = inject(TaskListService);
  private readonly router = inject(Router);
  /** Profiles already reminded since the app opened, so switching tabs or back to a user doesn't nag again. */
  private readonly reminded = new Set<string>();

  constructor() {
    // Runs when the app opens with someone signed in, and after each sign-in or switch.
    effect(() => {
      const user = this.users.current();
      if (user && !this.reminded.has(user.id)) untracked(() => this.remind(user.id));
    });
  }

  private remind(userId: string) {
    this.reminded.add(userId);
    const due = dueSoon(this.tasks.tasks);
    if (!due.length) return;
    this.snackBar.open(reminderText(due), 'View', { duration: 10000, politeness: 'polite' })
      .onAction().subscribe(() => this.router.navigateByUrl('/todo'));
  }

  readonly links = [
    { path: '/dashboard', id: 'dashboardTab', label: 'Dashboard', short: 'Home' },
    { path: '/todo', id: 'todoTab', label: "My Daily To-Do's", short: 'To-Do' },
    { path: '/calendar', id: 'calendarTab', label: 'My Calendar', short: 'Calendar' },
    { path: '/weekly-schedule', id: 'weeklyTab', label: 'My Weekly Schedule', short: 'Week' },
  ];

  openProfile() {
    this.dialog.open(ProfileDialogComponent, { width: '440px', maxWidth: '95vw' });
  }
}
