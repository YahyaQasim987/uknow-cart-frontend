import { inject } from '@angular/core';
import { CanActivateFn, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { StoreService } from '../services/store.service';

/**
 * Angular Functional AuthGuard for protecting Administrator Panel routes.
 * Ensures that only authenticated users with role === 'admin' can access admin dashboard & management tools.
 * Redirects unauthorized users to home and triggers authentication modal.
 */
export const adminGuard: CanActivateFn = (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => {
  const store = inject(StoreService);
  const router = inject(Router);

  return store.waitForSessionRestore().then(() => {
    const currentUser = store.currentUser();
    if (currentUser?.role === 'admin') return true;

    store.isAuthModalOpen.set(true);
    store.authMode.set('login');
    if (currentUser) {
      store.addNotification(
        'Administrator Privileges Required',
        `Your current account (${currentUser.email}) has customer access. An administrator account is required.`
      );
    } else {
      store.addNotification('Admin Authentication Required', 'Please sign in with an administrator account.');
    }

    return router.createUrlTree(['/'], {
      queryParams: { returnUrl: state.url, authRequired: 'admin' }
    });
  });
};
