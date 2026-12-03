import { inject, Service } from '@angular/core';
import { localIsoDate } from '../date/local-date';
import { FirebaseService, readString } from '../firebase/firebase.service';
import { Article } from './article.interface';

const ARTICLES = 'articles';

/** News in Firestore `articles`: visitors read published ones, the admin manages all. */
@Service()
export class ArticleService {
	private readonly _firebase = inject(FirebaseService);

	/** Published articles only (the query must match the rules for visitors). */
	async listPublished(): Promise<Article[]> {
		const docs = await this._firebase.list(ARTICLES, { field: 'published', value: true });

		return docs.map(_normalizeArticle).sort(_byDateDesc);
	}

	/** Every article, drafts included. Admin only. */
	async listAll(): Promise<Article[]> {
		const docs = await this._firebase.list(ARTICLES);

		return docs.map(_normalizeArticle).sort(_byDateDesc);
	}

	save(article: Article) {
		return this._firebase.save(ARTICLES, article);
	}

	remove(id: string) {
		return this._firebase.remove(ARTICLES, id);
	}
}

export function emptyArticle(): Article {
	return {
		_id: '',
		title: '',
		summary: '',
		body: '',
		image: '',
		date: localIsoDate(),
		published: false,
	};
}

function _normalizeArticle(raw: Record<string, unknown>): Article {
	return {
		_id: readString(raw['_id']),
		title: readString(raw['title']),
		summary: readString(raw['summary']),
		body: typeof raw['body'] === 'string' ? raw['body'] : '',
		image: readString(raw['image']),
		date: readString(raw['date']),
		published: raw['published'] === true,
	};
}

function _byDateDesc(a: Article, b: Article) {
	return b.date.localeCompare(a.date);
}
