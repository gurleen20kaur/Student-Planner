import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signedInGuard, signedOutGuard } from './auth.guard';
import { UserService } from './user.service';
import { WelcomeComponent } from './welcome/welcome.component';
import { clearPlannerStorage } from './user.service.spec';

@Component({ template: 'page' })
class PageComponent {}

describe('route guards', () => {
  let harness: RouterTestingHarness;
  let users: UserService;
  let router: Router;

  beforeEach(async () => {
    clearPlannerStorage();
    TestBed.configureTestingModule({
      providers: [provideRouter([
        { path: 'welcome', component: WelcomeComponent, canActivate: [signedOutGuard] },
        { path: 'dashboard', component: PageComponent, canActivate: [signedInGuard] },
        { path: 'todo', component: PageComponent, canActivate: [signedInGuard] },
      ])],
    });
    users = TestBed.inject(UserService);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });
  afterEach(clearPlannerStorage);

  it('sends signed-out visitors to the welcome page, remembering where they were going', async () => {
    await harness.navigateByUrl('/todo');
    expect(router.url).toBe('/welcome?returnUrl=%2Ftodo');
  });

  it('lets signed-in users through', async () => {
    users.signIn('Alex');
    await harness.navigateByUrl('/todo');
    expect(router.url).toBe('/todo');
  });

  it('keeps signed-in users off the welcome page', async () => {
    users.signIn('Alex');
    await harness.navigateByUrl('/welcome');
    expect(router.url).toBe('/dashboard');
  });

  it('signing in on the welcome page returns to the page that was asked for', async () => {
    const welcome = await harness.navigateByUrl('/todo', WelcomeComponent);
    welcome.enter('Alex');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/todo');
    expect(users.current()?.name).toBe('Alex');
  });

  it('ignores a returnUrl that points off the site', async () => {
    const welcome = await harness.navigateByUrl('/welcome?returnUrl=%2F%2Fevil.example', WelcomeComponent);
    welcome.enter('Alex');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/dashboard');
  });

  it('refuses a blank name', async () => {
    const welcome = await harness.navigateByUrl('/welcome', WelcomeComponent);
    welcome.enter('  ');
    expect(welcome.error).toContain('Enter your name');
    expect(users.current()).toBeNull();
  });
});
