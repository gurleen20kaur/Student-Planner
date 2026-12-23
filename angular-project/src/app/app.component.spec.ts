import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { UserService } from './user.service';
import { clearPlannerStorage } from './user.service.spec';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { TaskListService } from './task.service';

describe('AppComponent', () => {
  beforeEach(async () => {
    clearPlannerStorage();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });
  afterEach(clearPlannerStorage);

  function render() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('greets the signed-in user by their profile name and shows the four tabs', () => {
    TestBed.inject(UserService).signIn('Priya');
    const el = render();
    expect(el.querySelector('h1')?.textContent).toContain('Welcome Priya');
    expect(el.querySelector('#UserLogin')?.textContent?.trim()).toBe('Priya');
    expect(el.querySelectorAll('.Tabs a').length).toBe(4);
  });

  it('shows only a sign-in link when signed out', () => {
    const el = render();
    expect(el.querySelector('h1')).toBeNull();
    expect(el.querySelector('.Tabs')).toBeNull();
    expect(el.querySelector('#UserLogin')?.textContent?.trim()).toBe('Sign in');
  });

  it('shows a due-soon reminder once per profile when someone is signed in', () => {
    TestBed.inject(UserService).signIn('Priya');
    TestBed.inject(TaskListService).addTask({ title: 'Lab report', dueDate: new Date() });
    const open = spyOn(TestBed.inject(MatSnackBar), 'open').and.callThrough();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.calls.mostRecent().args[0]).toContain('“Lab report”');

    fixture.detectChanges();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('shows no reminder when nothing is due soon', () => {
    TestBed.inject(UserService).signIn('Priya');
    const open = spyOn(TestBed.inject(MatSnackBar), 'open');
    render();
    expect(open).not.toHaveBeenCalled();
  });

  it('opens the profile dialog from the header button', () => {
    TestBed.inject(UserService).signIn('Priya');
    const el = render();
    (el.querySelector('#UserLogin') as HTMLButtonElement).click();
    expect(document.querySelector('app-profile-dialog .profile-name')).not.toBeNull();
    TestBed.inject(MatDialog).closeAll();
  });
});
