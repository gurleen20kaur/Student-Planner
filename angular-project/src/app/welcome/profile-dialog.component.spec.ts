import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';

import { ProfileDialogComponent } from './profile-dialog.component';
import { UserService } from '../user.service';
import { clearPlannerStorage } from '../user.service.spec';

describe('ProfileDialogComponent', () => {
  let fixture: ComponentFixture<ProfileDialogComponent>;
  let users: UserService;
  let close: jasmine.Spy;
  const el = () => fixture.nativeElement as HTMLElement;

  async function open() {
    fixture = TestBed.createComponent(ProfileDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }
  async function submit(inputSel: string, value: string, buttonSel: string) {
    const input = el().querySelector(inputSel) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    (el().querySelector(buttonSel) as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    clearPlannerStorage();
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      imports: [ProfileDialogComponent],
      providers: [provideRouter([]), { provide: MatDialogRef, useValue: { close } }],
    });
    users = TestBed.inject(UserService);
    users.signIn('Sam');
    users.signIn('Alex');
  });
  afterEach(clearPlannerStorage);

  it('renames the current profile and refuses a name another profile uses', async () => {
    await open();
    expect((el().querySelector('.profile-name') as HTMLInputElement).value).toBe('Alex');

    await submit('.profile-name', 'sam', '.save-name');
    expect(el().querySelector('.error')?.textContent).toContain('used by another profile');
    expect(users.current()?.name).toBe('Alex');

    await submit('.profile-name', 'Alexandra', '.save-name');
    expect(el().querySelector('.error')).toBeNull();
    expect(users.current()?.name).toBe('Alexandra');
  });

  it('switches to another saved profile and closes', async () => {
    await open();
    const buttons = Array.from(el().querySelectorAll<HTMLButtonElement>('.switch-btn'));
    expect(buttons.map(b => b.textContent?.trim())).toEqual(['Sam']);
    buttons[0].click();
    expect(users.current()?.name).toBe('Sam');
    expect(close).toHaveBeenCalled();
  });

  it('starts a new profile by name, but not with a blank one', async () => {
    await open();
    await submit('.new-user', '   ', '.add-user');
    expect(close).not.toHaveBeenCalled();

    await submit('.new-user', 'Priya', '.add-user');
    expect(users.current()?.name).toBe('Priya');
    expect(users.users().length).toBe(3);
    expect(close).toHaveBeenCalled();
  });

  it('signs out and returns to the welcome page', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    await open();
    (el().querySelector('.sign-out') as HTMLButtonElement).click();
    expect(users.current()).toBeNull();
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/welcome');
  });
});
