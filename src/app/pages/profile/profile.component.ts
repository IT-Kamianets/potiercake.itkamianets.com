import { Component, effect, inject, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { PreferencesComponent } from '../../components/preferences/preferences.component';
import { AuthService } from '../../feature/auth/auth.service';
import { requiredText } from '../../feature/form/text.validators';
import { ProfileService } from '../../feature/profile/profile.service';

@Component({
	imports: [FormField, PreferencesComponent, TranslateDirective],
	templateUrl: './profile.component.html',
})
export class ProfileComponent {
	private readonly _profileService = inject(ProfileService);
	private readonly _router = inject(Router);

	protected readonly auth = inject(AuthService);
	protected readonly saved = signal(false);
	protected readonly failed = signal(false);

	protected readonly model = signal({ name: '', phone: '' });
	protected readonly profileForm = form(this.model, (path) => {
		// Limits match firestore.rules for users.
		requiredText(path.name, 'Вкажіть імʼя', 120);
		requiredText(path.phone, 'Вкажіть телефон', 40);
	});

	private readonly _profile = ngxResource({
		params: () => this.auth.user()?.uid,
		loader: ({ params }) => this._profileService.get(params),
	});

	constructor() {
		// Prefill from the saved profile, falling back to the Google account name.
		effect(() => {
			const user = this.auth.user();

			if (!user || !this._profile.hasValue()) {
				return;
			}

			const profile = this._profile.value();
			this.model.set({ name: profile?.name || user.name, phone: profile?.phone ?? '' });
		});
	}

	protected async save(event: Event) {
		event.preventDefault();
		this.saved.set(false);
		this.failed.set(false);

		await submit(this.profileForm, async () => {
			const user = this.auth.user();

			if (!user) {
				return;
			}

			try {
				await this._profileService.save(user.uid, {
					name: this.model().name.trim(),
					phone: this.model().phone.trim(),
					email: user.email,
				});
				this.saved.set(true);
			} catch (error) {
				console.error('[profile] save failed', error);
				this.failed.set(true);
			}
		});
	}

	protected async signOut() {
		await this.auth.signOut();
		await this._router.navigateByUrl('/');
	}
}
