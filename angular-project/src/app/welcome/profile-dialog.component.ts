import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UserService } from '../user.service';

/** Signed-in profile: rename, switch to another profile, or sign out. */
@Component({
  selector: 'app-profile-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Profile</h2>
    <mat-dialog-content>
      <form (ngSubmit)="saveName()" class="row">
        <mat-form-field class="compact-field">
          <mat-label>Display name</mat-label>
          <input matInput id="profile-name" name="displayName" class="profile-name" [(ngModel)]="displayName" />
        </mat-form-field>
        <button matButton="filled" type="submit" class="save-name">Save name</button>
      </form>
      @if (error) { <p class="dialog-error error" role="alert">{{ error }}</p> }

      <h3>Switch user</h3>
      @if (others().length) {
      <div class="row-actions profiles">
        @for (u of others(); track u.id) {
        <button matButton="outlined" type="button" class="switch-btn" (click)="switchTo(u.name)">{{ u.name }}</button>
        }
      </div>
      }
      <form (ngSubmit)="switchTo(newName)" class="row">
        <mat-form-field class="compact-field">
          <mat-label>New profile name</mat-label>
          <input matInput id="new-user" name="newName" class="new-user" [(ngModel)]="newName" />
        </mat-form-field>
        <button matButton="filled" type="submit" class="add-user">Switch</button>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions>
      <button matButton type="button" class="danger sign-out" (click)="signOut()">Sign out</button>
      <span class="spacer"></span>
      <button matButton="outlined" type="button" class="close" mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    h3 { margin: var(--space-5) 0 var(--space-2); font-size: 1rem; color: var(--c-ink); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); padding-top: var(--space-2); }
    .row mat-form-field { flex: 1 1 180px; }
    .profiles { margin-bottom: var(--space-3); }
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
