import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserService } from './user.service';

/** Planner pages need a signed-in profile; otherwise go to the welcome page and come back after. */
export const signedInGuard: CanActivateFn = (_route, state) =>
  inject(UserService).current() !== null ||
  inject(Router).createUrlTree(['/welcome'], { queryParams: { returnUrl: state.url } });

/** The welcome page is only for signed-out visitors. */
export const signedOutGuard: CanActivateFn = () =>
  inject(UserService).current() === null || inject(Router).createUrlTree(['/dashboard']);
