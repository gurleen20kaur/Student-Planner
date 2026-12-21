import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { UserService } from '../user.service';

/** Local sign-in: pick a profile saved on this browser or type a name to start a new one. */
@Component({
  selector: 'app-welcome',
  imports: [FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-card appearance="outlined" class="welcome-card">
      <h2>Welcome to Student Planner</h2>
      <p>Your tasks, calendar and weekly schedule are saved on this browser under your name.
        No password needed. Anyone using this browser can switch profiles.</p>

      @if (users.users().length) {
      <h3>Continue as</h3>
      <div class="row-actions profiles">
        @for (u of users.users(); track u.id) {
        <button matButton="outlined" type="button" class="profile-btn" (click)="enter(u.name)">{{ u.name }}</button>
        }
      </div>
      <h3>Or start a new profile</h3>
      }

      <form (ngSubmit)="enter(name)" class="sign-in-form">
        <mat-form-field class="compact-field">
          <mat-label>Your name</mat-label>
          <input matInput id="welcome-name" name="name" class="welcome-name" [(ngModel)]="name" autocomplete="nickname" required />
        </mat-form-field>
        <button matButton="filled" type="submit" class="sign-in-btn">Continue</button>
      </form>
      @if (error) { <p class="dialog-error error" role="alert">{{ error }}</p> }
    </mat-card>
  `,
  styles: `
    .welcome-card { box-sizing: border-box; max-width: 520px; margin: var(--space-6) auto; padding: var(--space-6); }
    h2 { margin-top: 0; color: var(--c-primary); } h3 { margin: var(--space-5) 0 var(--space-2); font-size: 1rem; }
    p { line-height: 1.5; }
    .sign-in-form { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
    .sign-in-form mat-form-field { flex: 1 1 200px; }
    @media (max-width: 600px) { .welcome-card { margin: var(--space-4) var(--space-2); padding: var(--space-4); } }
  `,
})
export class WelcomeComponent {
  readonly users = inject(UserService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  name = '';
  error = '';

  enter(name: string) {
    if (!this.users.signIn(name)) {
      this.error = 'Enter your name to continue.';
      return;
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    // Only follow in-app paths, never a full URL someone put in the link.
    this.router.navigateByUrl(returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/dashboard');
  }
}
