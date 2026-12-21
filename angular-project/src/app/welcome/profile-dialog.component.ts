import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { UserService } from '../user.service';

/** Signed-in profile: rename, switch to another profile, or sign out. */
@Component({
  selector: 'app-profile-dialog',
  imports: [FormsModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Profile</h2>
    <mat-dialog-content>
      <form (ngSubmit)="saveName()" class="row">
        <label for="profile-name">Display name</label>
        <input id="profile-name" name="displayName" class="profile-name" [(ngModel)]="displayName" />
        <button type="submit" class="btn save-name">Save name</button>
      </form>
      @if (error) { <p class="error" role="alert">{{ error }}</p> }

      <h3>Switch user</h3>
      @if (others().length) {
      <div class="profiles">
        @for (u of others(); track u.id) {
        <button type="button" class="btn switch-btn" (click)="switchTo(u.name)">{{ u.name }}</button>
        }
      </div>
      }
      <form (ngSubmit)="switchTo(newName)" class="row">
        <label for="new-user">New profile</label>
        <input id="new-user" name="newName" class="new-user" [(ngModel)]="newName" placeholder="Name" />
        <button type="submit" class="btn add-user">Switch</button>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions>
      <button type="button" class="btn sign-out" (click)="signOut()">Sign out</button>
      <span class="spacer"></span>
      <button type="button" class="btn close" mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    h3 { margin: 1.25rem 0 .5rem; font-size: 1rem; color: var(--c-ink); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .row label { width: 100%; font-size: 14px; color: var(--c-ink); }
    input { flex: 1; min-width: 160px; height: 34px; border: 1px solid var(--c-line); border-radius: 8px; padding: 0 8px; font: inherit; }
    .profiles { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: .75rem; }
    .btn { border-radius: 999px; padding: 6px 16px; font-weight: 600; cursor: pointer; border: 1px solid var(--c-line);
      background: var(--c-surface); color: var(--c-ink); }
    .save-name, .add-user { background: var(--c-primary); color: var(--c-on-primary); border-color: var(--c-primary); }
    .sign-out { background: var(--c-rose-soft); border-color: var(--c-rose); }
    .spacer { flex: 1; }
    .error { color: var(--c-primary); font-weight: 600; margin: .25rem 0 0; }
  `,
})
export class ProfileDialogComponent {
  private readonly users = inject(UserService);
  private readonly router = inject(Router);
  private readonly ref = inject(MatDialogRef<ProfileDialogComponent>);

  readonly others = computed(() => this.users.users().filter(u => u.id !== this.users.current()?.id));
  displayName = this.users.current()?.name ?? '';
  newName = '';
  error = '';

  saveName() {
    this.error = this.users.rename(this.displayName) ? '' : 'Pick a name that isn’t blank or used by another profile.';
  }

  switchTo(name: string) {
    if (this.users.signIn(name)) this.ref.close();
  }

  signOut() {
    this.users.signOut();
    this.ref.close();
    this.router.navigateByUrl('/welcome');
  }
}
