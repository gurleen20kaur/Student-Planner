import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { UserService } from './user.service';
import { ProfileDialogComponent } from './welcome/profile-dialog.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  readonly users = inject(UserService);
  private readonly dialog = inject(MatDialog);

  openProfile() {
    this.dialog.open(ProfileDialogComponent, { width: '440px', maxWidth: '95vw' });
  }
}
