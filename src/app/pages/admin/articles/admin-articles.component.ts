import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { AlertService, ModalService } from '@wawjs/ngx-ui';
import { Article } from '../../../feature/article/article.interface';
import { ArticleService, emptyArticle } from '../../../feature/article/article.service';
import { FirebaseService } from '../../../feature/firebase/firebase.service';
import { TPipe, translateText } from '../../../feature/translate/t.pipe';
import { TopbarService } from '../../../layouts/topbar/topbar.service';
import { ARTICLE_FORM_TITLE_ID, ArticleFormComponent } from './article-form.component';

/**
 * News articles for /news, drafts included. The "+" icon in the topbar and the edit icons open
 * the article form in a modal.
 */
@Component({
	imports: [DatePipe, TPipe, TranslateDirective],
	templateUrl: './admin-articles.component.html',
})
export class AdminArticlesComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _articleService = inject(ArticleService);
	private readonly _alertService = inject(AlertService);
	private readonly _modalService = inject(ModalService);
	private readonly _translateService = inject(TranslateService);

	protected readonly articles = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._articleService.listAll(),
	});
	protected readonly list = computed(() =>
		this.articles.hasValue() ? (this.articles.value() ?? []) : [],
	);

	constructor() {
		inject(TopbarService).register([
			{ icon: 'add', label: 'Додати', run: () => this.edit(emptyArticle()) },
		]);
	}

	protected edit(article: Article) {
		this._modalService.show({
			component: ArticleFormComponent,
			size: 'mid',
			ariaLabelledBy: ARTICLE_FORM_TITLE_ID,
			value: article,
			saved: (message: string) => {
				this._alertService.success({ text: message });
				this.articles.reload();
			},
		});
	}

	protected async remove(article: Article) {
		const question = translateText(this._translateService, 'Видалити новину «{{name}}»?', {
			name: article.title,
		});

		if (!confirm(question)) {
			return;
		}

		try {
			await this._articleService.remove(article._id);
			this._alertService.success({ text: 'Новину видалено' });
			this.articles.reload();
		} catch (error) {
			console.error('[admin-articles]', error);
			this._alertService.error({
				text: 'Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.',
			});
		}
	}
}
