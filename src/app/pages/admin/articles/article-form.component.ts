import { Component, inject, OnInit, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { Article } from '../../../feature/article/article.interface';
import { ArticleService, emptyArticle } from '../../../feature/article/article.service';
import { TPipe } from '../../../feature/translate/t.pipe';

export const ARTICLE_FORM_TITLE_ID = 'admin-article-form-title';

/**
 * Article editor, opened in a wawjs modal from the admin news page. `ModalService.show()` assigns
 * `value` and `saved` before the first change detection; `close` is set by the modal.
 */
@Component({
	imports: [FormField, TranslateDirective, TPipe],
	template: `
		<form class="flex flex-col gap-3" novalidate (submit)="save($event)">
			<h2 class="text-lg font-semibold text-[var(--c-text-strong)]" [id]="titleId">
				{{ (model()._id ? 'Редагування статті' : 'Нова стаття') | t }}
			</h2>
			<label class="app-field">
				<span translate>Заголовок</span>
				<input type="text" [formField]="articleForm.title" />
				@if (articleForm.title().touched() && articleForm.title().invalid()) {
					<span class="app-field__error" translate>Вкажіть заголовок</span>
				}
			</label>
			<label class="app-field">
				<span translate>Короткий опис</span>
				<input type="text" [formField]="articleForm.summary" />
			</label>
			<label class="app-field">
				<span translate>Текст (порожній рядок починає новий абзац)</span>
				<textarea class="min-h-48" [formField]="articleForm.body"></textarea>
			</label>
			<div class="grid grid-cols-2 gap-3">
				<label class="app-field">
					<span translate>Дата</span>
					<input type="date" [formField]="articleForm.date" />
				</label>
				<label class="app-field">
					<span translate>Фото (URL)</span>
					<input type="url" placeholder="https://" [formField]="articleForm.image" />
				</label>
			</div>
			<label class="app-check">
				<input type="checkbox" [formField]="articleForm.published" />
				<span translate>Опублікувати на сторінці «Новини»</span>
			</label>
			@if (failed()) {
				<p class="app-field__error" role="alert" translate>
					Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.
				</p>
			}
			<button
				class="app-btn app-btn--primary"
				type="submit"
				[disabled]="articleForm().submitting()"
			>
				<span translate>Зберегти статтю</span>
			</button>
		</form>
	`,
})
export class ArticleFormComponent implements OnInit {
	private readonly _articleService = inject(ArticleService);

	/** The article to edit, or an empty one to create. */
	value: Article = emptyArticle();
	/** Called after a successful save with a status message (source text). */
	saved: (message: string) => void = () => undefined;
	/** Set by ModalService. */
	close: () => void = () => undefined;

	protected readonly titleId = ARTICLE_FORM_TITLE_ID;
	protected readonly failed = signal(false);
	protected readonly model = signal<Article>(emptyArticle());
	protected readonly articleForm = form(this.model, (path) => {
		required(path.title, { message: 'Вкажіть заголовок' });
		required(path.date, { message: 'Вкажіть дату' });
	});

	ngOnInit() {
		this.model.set({ ...this.value });
	}

	protected async save(event: Event) {
		event.preventDefault();
		this.failed.set(false);

		await submit(this.articleForm, async () => {
			try {
				await this._articleService.save(this.model());
				this.saved('Новину збережено');
				this.close();
			} catch (error) {
				console.error('[admin-articles] save failed', error);
				this.failed.set(true);
			}
		});
	}
}
