import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// Both guards let prerender through so the page shell is still generated; the browser checks
// again on load. Data access itself is enforced by firestore.rules.

/** Signed-in users only; others go to /sign and come back afterwards. */
export const authGuard: CanActivateFn = async (_route, state) => {
	if (!isPlatformBrowser(inject(PLATFORM_ID))) {
		return true;
	}

	const auth = inject(AuthService);
	const router = inject(Router);
	await auth.whenReady();

	return auth.user()
		? true
		: router.createUrlTree(['/sign'], { queryParams: { returnUrl: state.url } });
};

/** The admin only; signed-out users go to /sign, other users to their profile. */
export const adminGuard: CanActivateFn = async (_route, state) => {
	if (!isPlatformBrowser(inject(PLATFORM_ID))) {
		return true;
	}

	const auth = inject(AuthService);
	const router = inject(Router);
	await auth.whenReady();

	if (!auth.user()) {
		return router.createUrlTree(['/sign'], { queryParams: { returnUrl: state.url } });
	}

	return auth.isAdmin() ? true : router.createUrlTree(['/profile']);
};
