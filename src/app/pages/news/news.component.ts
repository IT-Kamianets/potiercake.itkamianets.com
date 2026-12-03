import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { ArticleService } from '../../feature/article/article.service';
import { FirebaseService } from '../../feature/firebase/firebase.service';

/**
 * Published news articles, newest first, shown in full. Each article has an `#id` anchor for
 * sharing. Separate article URLs would need build-time data from Firestore to stay prerendered.
 */
@Component({
	imports: [DatePipe, TranslateDirective],
	templateUrl: './news.component.html',
})
export class NewsComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _articleService = inject(ArticleService);

	protected readonly news = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._articleService.listPublished(),
	});
	protected readonly articles = computed(() =>
		(this.news.hasValue() ? (this.news.value() ?? []) : []).map((article) => ({
			...article,
			paragraphs: article.body
				.split(/\n\s*\n/)
				.map((paragraph) => paragraph.trim())
				.filter(Boolean),
		})),
	);
}
