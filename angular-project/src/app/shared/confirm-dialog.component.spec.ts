import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { ConfirmService } from './confirm-dialog.component';

describe('ConfirmService', () => {
  let overlay: HTMLElement;
  let confirm: ConfirmService;

  beforeEach(() => {
    confirm = TestBed.inject(ConfirmService);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  const press = async (sel: string) => {
    await new Promise(r => setTimeout(r));
    (overlay.querySelector(sel) as HTMLButtonElement).click();
  };

  it('shows the message and resolves false on Cancel, true on the confirm button', async () => {
    const no = confirm.ask({ title: 'Empty?', message: 'All 3 tasks will go.', confirmText: 'Delete all' });
    await new Promise(r => setTimeout(r));
    expect(overlay.textContent).toContain('All 3 tasks will go.');
    expect(overlay.querySelector('.confirm-ok')?.textContent?.trim()).toBe('Delete all');
    await press('.confirm-cancel');
    expect(await no).toBeFalse();

    const yes = confirm.ask({ title: 'Empty?', message: 'Sure?', confirmText: 'Delete all' });
    await press('.confirm-ok');
    expect(await yes).toBeTrue();
  });
});
