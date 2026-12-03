import { inject, Service } from '@angular/core';
import { FirebaseService } from '../firebase/firebase.service';

export interface CustomerProfile {
	name: string;
	phone: string;
	email: string;
}

const USERS = 'users';

/** Customer contact details in `users/{uid}`, used to prefill orders. */
@Service()
export class ProfileService {
	private readonly _firebase = inject(FirebaseService);

	async get(uid: string): Promise<CustomerProfile | null> {
		const { db, sdk } = await this._firebase.firestore();
		const snapshot = await sdk.getDoc(sdk.doc(db, USERS, uid));
		const data = snapshot.data();

		if (!data) {
			return null;
		}

		return {
			name: typeof data['name'] === 'string' ? data['name'] : '',
			phone: typeof data['phone'] === 'string' ? data['phone'] : '',
			email: typeof data['email'] === 'string' ? data['email'] : '',
		};
	}

	async save(uid: string, profile: CustomerProfile) {
		const { db, sdk } = await this._firebase.firestore();
		await sdk.setDoc(sdk.doc(db, USERS, uid), {
			name: profile.name.trim(),
			phone: profile.phone.trim(),
			email: profile.email,
			updatedAt: sdk.serverTimestamp(),
		});
	}
}
