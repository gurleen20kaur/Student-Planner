import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserService } from '../user.service';

/** Local sign-in: pick a profile saved on this browser or type a name to start a new one. */
@Component({
  selector: 'app-welcome',
  imports: [FormsModule],
  template: `
    <section class="welcome-card">
      <h2>Welcome to Student Planner</h2>
      <p>Your tasks, calendar and weekly schedule are saved on this browser under your name.
        No password needed. Anyone using this browser can switch profiles.</p>

      @if (users.users().length) {
      <h3>Continue as</h3>
      <div class="profiles">
        @for (u of users.users(); track u.id) {
        <button type="button" class="profile-btn" (click)="enter(u.name)">{{ u.name }}</button>
        }
      </div>
      <h3>Or start a new profile</h3>
      }

      <form (ngSubmit)="enter(name)" class="sign-in-form">
        <label for="welcome-name">Your name</label>
        <input id="welcome-name" name="name" class="welcome-name" [(ngModel)]="name" autocomplete="nickname" required />
        <button type="submit" class="sign-in-btn">Continue</button>
      </form>
      @if (error) { <p class="error" role="alert">{{ error }}</p> }
    </section>
  `,
  styles: `
    .welcome-card { background: var(--c-cream); color: var(--c-ink); max-width: 520px; margin: 2rem auto; padding: 2rem;
      border-radius: 12px; box-shadow: 0 6px 20px var(--c-shadow); }
    h2 { margin-top: 0; } h3 { margin: 1.25rem 0 .5rem; font-size: 1rem; }
    p { line-height: 1.5; }
    .profiles { display: flex; flex-wrap: wrap; gap: .5rem; }
    button { border-radius: 999px; padding: .5rem 1.1rem; font-weight: 600; cursor: pointer; border: 1px solid var(--c-primary); }
    .profile-btn { background: var(--c-surface); color: var(--c-primary); }
    .profile-btn:hover { background: var(--c-hover); }
    .sign-in-form { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .sign-in-form label { width: 100%; font-weight: 600; }
    input { flex: 1; min-width: 180px; height: 36px; border: 1px solid var(--c-line); border-radius: 8px; padding: 0 10px; font: inherit; }
    .sign-in-btn { background: var(--c-primary); color: var(--c-on-primary); }
    .error { color: var(--c-primary); font-weight: 600; }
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
