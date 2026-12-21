import { Component, Injectable, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';

export interface ConfirmOptions {
  title: string;
  message: string;
  /** Label for the destructive button, e.g. "Delete". */
  confirmText: string;
}

/** "Are you sure?" for destructive actions. Cancel is focused first so Enter never destroys by accident. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content><p class="confirm-message">{{ data.message }}</p></mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton="outlined" class="confirm-cancel" [mat-dialog-close]="false" cdkFocusInitial>Cancel</button>
      <button matButton="filled" class="danger confirm-ok" [mat-dialog-close]="true">{{ data.confirmText }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmOptions>(MAT_DIALOG_DATA);
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  /** Resolves true only when the user presses the confirm button (Escape, backdrop and Cancel are all "no"). */
  async ask(options: ConfirmOptions): Promise<boolean> {
    const ref = this.dialog.open(ConfirmDialogComponent, { data: options, width: '400px', maxWidth: '95vw', role: 'alertdialog' });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
