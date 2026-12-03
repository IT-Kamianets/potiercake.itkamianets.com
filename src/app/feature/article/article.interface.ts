/** A news article (announcement) shown on /news. */
export interface Article {
	_id: string;
	title: string;
	/** Short lead shown under the title. */
	summary: string;
	/** Plain text; blank lines separate paragraphs. */
	body: string;
	/** Image URL (optional). */
	image: string;
	/** Publication date, `YYYY-MM-DD`; newest first. */
	date: string;
	/** Only published articles are readable by visitors (see firestore.rules). */
	published: boolean;
}
