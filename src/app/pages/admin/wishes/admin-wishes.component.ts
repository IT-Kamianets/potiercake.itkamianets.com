import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateService } from '@wawjs/ngx-translate';
import { FirebaseService } from '../../../feature/firebase/firebase.service';
import { TPipe, translateText } from '../../../feature/translate/t.pipe';
import { Wish, WISH_TOPIC_LABELS } from '../../../feature/wish/wish.interface';
import { WishService } from '../../../feature/wish/wish.service';

/** Customer wishes, newest first. */
@Component({
	imports: [DatePipe, TPipe],
	template: `
		<section class="app-container flex flex-col gap-6">
			@if (failed()) {
				<p class="app-field__error" role="alert">{{ 'Не вдалося видалити.' | t }}</p>
			}

			@if (!wishes.hasValue() && !wishes.error()) {
				<p>{{ 'Завантаження…' | t }}</p>
			} @else if (wishes.error()) {
				<p class="app-field__error" role="alert">
					{{ 'Не вдалося завантажити побажання.' | t }}
				</p>
			} @else if (!list().length) {
				<p class="app-card">{{ 'Побажань ще немає.' | t }}</p>
			} @else {
				<ul class="grid gap-4 lg:grid-cols-2">
					@for (wish of list(); track wish._id) {
						<li class="app-card flex flex-col gap-2">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="app-badge">{{ topicLabels[wish.topic] | t }}</span>
								@if (wish.createdAt) {
									<span class="text-xs text-[var(--c-text-muted)]">{{
										wish.createdAt | date: 'dd.MM.yyyy HH:mm'
									}}</span>
								}
							</div>
							<p class="whitespace-pre-line">{{ wish.text }}</p>
							<p class="text-sm text-[var(--c-text-muted)]">
								{{ wish.name }} ·
								@if (wish.phone) {
									<a class="underline" [href]="'tel:' + wish.phone">{{
										wish.phone
									}}</a>
									·
								}
								<a class="underline" [href]="'mailto:' + wish.email">{{
									wish.email
								}}</a>
							</p>
							<button
								class="app-btn app-btn--small app-btn--danger self-start"
								type="button"
								(click)="remove(wish)"
							>
								{{ 'Видалити' | t }}
							</button>
						</li>
					}
				</ul>
			}
		</section>
	`,
})
export class AdminWishesComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _wishService = inject(WishService);
	private readonly _translateService = inject(TranslateService);

	protected readonly topicLabels = WISH_TOPIC_LABELS;
	protected readonly failed = signal(false);
	protected readonly wishes = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._wishService.listAll(),
	});
	protected readonly list = computed(() =>
		this.wishes.hasValue() ? (this.wishes.value() ?? []) : [],
	);

	protected async remove(wish: Wish) {
		if (!confirm(translateText(this._translateService, 'Видалити це побажання?'))) {
			return;
		}

		this.failed.set(false);

		try {
			await this._wishService.remove(wish._id);
			this.wishes.reload();
		} catch (error) {
			console.error('[admin-wishes] delete failed', error);
			this.failed.set(true);
		}
	}
}
