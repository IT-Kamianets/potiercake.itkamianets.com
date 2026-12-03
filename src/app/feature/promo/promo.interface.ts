/** A landing page promo (ad) card, from `src/data/promo/promos.json`. */
export interface Promo {
	title: string;
	text: string;
	/** Optional image path or URL. */
	image?: string;
	/** Optional button: internal route (starts with `/`) or external URL. */
	link?: string;
	linkLabel?: string;
}
