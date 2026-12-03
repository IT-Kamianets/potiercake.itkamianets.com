import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID, Service } from '@angular/core';
import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { environment } from '../../../environments/environment';

export type AuthModule = typeof import('firebase/auth');
export type FirestoreModule = typeof import('firebase/firestore');

/**
 * Loads the Firebase SDK lazily and only in the browser, so prerendered pages and the landing
 * bundle stay free of it. Callers must not reach it during prerender (gate reads on `isBrowser`).
 */
@Service()
export class FirebaseService {
	private _app?: Promise<FirebaseApp>;
	private _auth?: Promise<{ auth: Auth; sdk: AuthModule }>;
	private _firestore?: Promise<{ db: Firestore; sdk: FirestoreModule }>;

	readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

	app() {
		if (!this.isBrowser) {
			return Promise.reject(new Error('Firebase is available in the browser only.'));
		}

		return (this._app ??= _retryable(
			import('firebase/app').then(({ initializeApp }) => initializeApp(environment.firebase)),
			() => (this._app = undefined),
		));
	}

	auth() {
		return (this._auth ??= _retryable(
			Promise.all([this.app(), import('firebase/auth')]).then(([app, sdk]) => ({
				auth: sdk.getAuth(app),
				sdk,
			})),
			() => (this._auth = undefined),
		));
	}

	firestore() {
		return (this._firestore ??= _retryable(
			Promise.all([this.app(), import('firebase/firestore')]).then(([app, sdk]) => ({
				db: sdk.getFirestore(app),
				sdk,
			})),
			() => (this._firestore = undefined),
		));
	}

	/**
	 * Raw documents of a collection with `_id` set. With `where`, only documents whose field equals
	 * the value (needed when rules allow reading only part of a collection).
	 */
	async list(
		path: string,
		where?: { field: string; value: unknown },
	): Promise<Record<string, unknown>[]> {
		const { db, sdk } = await this.firestore();
		const collection = sdk.collection(db, path);
		const snapshot = await sdk.getDocs(
			where ? sdk.query(collection, sdk.where(where.field, '==', where.value)) : collection,
		);

		return snapshot.docs.map((doc) => ({ ...doc.data(), _id: doc.id }));
	}

	/** Creates the document when `_id` is empty, otherwise overwrites it. Returns the id. */
	async save<T extends { _id: string }>(path: string, value: T): Promise<string> {
		const { db, sdk } = await this.firestore();
		const { _id, ...data } = value;

		if (_id) {
			await sdk.setDoc(sdk.doc(db, path, _id), data);
			return _id;
		}

		const ref = await sdk.addDoc(sdk.collection(db, path), data);
		return ref.id;
	}

	/** Sets `order` on several documents of a collection in one batch. */
	async setOrder(path: string, changes: { id: string; order: number }[]) {
		if (!changes.length) {
			return;
		}

		const { db, sdk } = await this.firestore();
		const batch = sdk.writeBatch(db);

		for (const change of changes) {
			batch.update(sdk.doc(db, path, change.id), { order: change.order });
		}

		await batch.commit();
	}

	async remove(path: string, id: string) {
		const { db, sdk } = await this.firestore();
		await sdk.deleteDoc(sdk.doc(db, path, id));
	}
}

/**
 * Forgets a failed load (for example a chunk that did not download on a bad connection), so the
 * next call tries again instead of failing until the page is reloaded.
 */
function _retryable<T>(promise: Promise<T>, forget: () => void): Promise<T> {
	return promise.catch((error: unknown) => {
		forget();
		throw error;
	});
}

// Small readers for normalizing Firestore data.
export function readString(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

export function readNumber(value: unknown, fallback = 0): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function readStringArray(value: unknown): string[] {
	return Array.isArray(value)
		? value.filter((item): item is string => typeof item === 'string')
		: [];
}

/** Sort by `order`, then by name. */
export function byOrderAndName(
	a: { order: number; name: string },
	b: { order: number; name: string },
) {
	return a.order - b.order || a.name.localeCompare(b.name, 'uk');
}

/** Converts a Firestore Timestamp (or a Date) to a Date, anything else to null. */
export function toDate(value: unknown): Date | null {
	if (value && typeof value === 'object' && 'toDate' in value) {
		return (value as { toDate: () => Date }).toDate();
	}

	return value instanceof Date ? value : null;
}
