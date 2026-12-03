import { Component, effect, inject, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { AuthService } from '../../feature/auth/auth.service';
import { requiredText } from '../../feature/form/text.validators';
import { ProfileService } from '../../feature/profile/profile.service';
import { WISH_TOPIC_LABELS, WISH_TOPICS, WishTopic } from '../../feature/wish/wish.interface';
import { WishService } from '../../feature/wish/wish.service';
import { TPipe } from '../../feature/translate/t.pipe';

interface WishModel {
	topic: WishTopic;
	phone: string;
	text: string;
}

/**
 * Customers tell us what they would like: a new cake, taste or shape. The phone is required,
 * prefilled from the profile and saved back to it, so both always hold the same number.
 */

@Component({
	imports: [FormField, RouterLink, TranslateDirective, TPipe],
	templateUrl: './wishes.component.html',
})
export class WishesComponent {
	private readonly _wishService = inject(WishService);
	private readonly _profileService = inject(ProfileService);

	protected readonly auth = inject(AuthService);
	protected readonly topics = WISH_TOPICS;
	protected readonly topicLabels = WISH_TOPIC_LABELS;
	protected readonly sent = signal(false);
	protected readonly failed = signal(false);

	protected readonly model = signal<WishModel>({ topic: 'cake', phone: '', text: '' });
	protected readonly wishForm = form(this.model, (path) => {
		// Limits match firestore.rules for wishes.
		requiredText(path.phone, 'Вкажіть телефон', 40);
		requiredText(path.text, 'Опишіть своє побажання', 2000);
	});

	private readonly _profile = ngxResource({
		params: () => this.auth.user()?.uid,
		loader: ({ params }) => this._profileService.get(params),
	});

	constructor() {
		// Prefill the phone from the profile without overwriting what was typed.
		effect(() => {
			if (!this._profile.hasValue()) {
				return;
			}

			const phone = this._profile.value()?.phone ?? '';
			this.model.update((model) => (model.phone ? model : { ...model, phone }));
		});
	}

	protected async send(event: Event) {
		event.preventDefault();
		this.sent.set(false);
		this.failed.set(false);

		await submit(this.wishForm, async () => {
			const user = this.auth.user();

			if (!user) {
				return;
			}

			const { topic, text } = this.model();
			const phone = this.model().phone.trim();

			try {
				await this._wishService.create({
					uid: user.uid,
					email: user.email,
					name: user.name,
					phone,
					topic,
					text: text.trim(),
				});
				await this._syncProfilePhone(phone);
				this.sent.set(true);
				this.model.set({ topic: 'cake', phone, text: '' });
				this.wishForm().reset();
			} catch (error) {
				console.error('[wishes] send failed', error);
				this.failed.set(true);
			}
		});
	}

	/** Keeps the profile phone the same as the one used here. */
	private async _syncProfilePhone(phone: string) {
		const user = this.auth.user();
		const profile = this._profile.hasValue() ? this._profile.value() : null;

		if (!user || profile?.phone === phone) {
			return;
		}

		try {
			await this._profileService.save(user.uid, {
				name: profile?.name || user.name,
				phone,
				email: user.email,
			});
			this._profile.reload();
		} catch (error) {
			// The wish is already sent; a failed profile update must not show as a send error.
			console.error('[wishes] profile phone update failed', error);
		}
	}
}
