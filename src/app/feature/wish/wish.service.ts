import { inject, Service } from '@angular/core';
import { FirebaseService, readString, toDate } from '../firebase/firebase.service';
import { NewWish, Wish, WISH_TOPICS, WishTopic } from './wish.interface';

const WISHES = 'wishes';

/** Customer wishes in Firestore `wishes`: signed-in users create, the admin reads. */
@Service()
export class WishService {
	private readonly _firebase = inject(FirebaseService);

	async create(wish: NewWish) {
		const { db, sdk } = await this._firebase.firestore();
		await sdk.addDoc(sdk.collection(db, WISHES), {
			...wish,
			createdAt: sdk.serverTimestamp(),
		});
	}

	/** Admin only, newest first. */
	async listAll(): Promise<Wish[]> {
		const docs = await this._firebase.list(WISHES);

		return docs
			.map(_normalizeWish)
			.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
	}

	remove(id: string) {
		return this._firebase.remove(WISHES, id);
	}
}

function _normalizeWish(raw: Record<string, unknown>): Wish {
	const topic = raw['topic'] as WishTopic;

	return {
		_id: readString(raw['_id']),
		uid: readString(raw['uid']),
		email: readString(raw['email']),
		name: readString(raw['name']),
		phone: readString(raw['phone']),
		topic: WISH_TOPICS.includes(topic) ? topic : 'other',
		text: typeof raw['text'] === 'string' ? raw['text'] : '',
		createdAt: toDate(raw['createdAt']),
	};
}
