export type WishTopic = 'cake' | 'taste' | 'shape' | 'other';

/** A customer wish: what they would like Potier Cake to make. */
export interface Wish {
	_id: string;
	uid: string;
	email: string;
	name: string;
	phone: string;
	topic: WishTopic;
	text: string;
	createdAt: Date | null;
}

export type NewWish = Omit<Wish, '_id' | 'createdAt'>;

export const WISH_TOPICS: WishTopic[] = ['cake', 'taste', 'shape', 'other'];

export const WISH_TOPIC_LABELS: Record<WishTopic, string> = {
	cake: 'Новий торт чи десерт',
	taste: 'Новий смак',
	shape: 'Нова форма',
	other: 'Інше',
};
