import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { UserService } from './user.service';
import { clearPlannerStorage } from './user.service.spec';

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
});
