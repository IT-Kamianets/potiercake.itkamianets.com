import { Component, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { PreferencesComponent } from '../../components/preferences/preferences.component';
import { AuthService } from '../../feature/auth/auth.service';

@Component({
	imports: [PreferencesComponent, TranslateDirective],
	templateUrl: './sign.component.html',
})
export class SignComponent {
	private readonly _route = inject(ActivatedRoute);
	private readonly _router = inject(Router);

	protected readonly auth = inject(AuthService);
	protected readonly busy = signal(false);
	protected readonly failed = signal(false);

	constructor() {
		// Already signed in (or just signed in): continue where the visitor came from.
		effect(() => {
			if (this.auth.user()) {
				void this._router.navigateByUrl(this._returnUrl());
			}
		});
	}

	protected async signIn() {
		this.busy.set(true);
		this.failed.set(false);

		try {
			await this.auth.signInWithGoogle();
		} catch (error) {
			// Closing the popup is not a failure worth showing.
			if ((error as { code?: string }).code !== 'auth/popup-closed-by-user') {
				console.error('[sign] Google sign-in failed', error);
				this.failed.set(true);
			}
		} finally {
			this.busy.set(false);
		}
	}

	/** Only same-site paths, never `//host` or absolute URLs. */
	private _returnUrl() {
		const url = this._route.snapshot.queryParamMap.get('returnUrl') ?? '';

		return url.startsWith('/') && !url.startsWith('//') ? url : '/profile';
	}
}
