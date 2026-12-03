import { computed, inject, Service, signal } from '@angular/core';
import type { User } from 'firebase/auth';
import { environment } from '../../../environments/environment';
import { FirebaseService } from '../firebase/firebase.service';
import { AuthUser } from './auth.interface';

/** Google sign-in through Firebase Auth. On the server the user stays null and `ready` false. */
@Service()
export class AuthService {
	private readonly _firebase = inject(FirebaseService);
	private readonly _ready: Promise<void>;

	readonly user = signal<AuthUser | null>(null);
	readonly ready = signal(false);
	/** UI hint only; firestore.rules is the real admin check. */
	readonly isAdmin = computed(() => {
		const user = this.user();

		return !!user && user.emailVerified && environment.adminEmails.includes(user.email);
	});

	constructor() {
		this._ready = this._firebase.isBrowser ? this._init() : Promise.resolve();
	}

	/** Resolves once the first auth state is known (immediately on the server). */
	whenReady() {
		return this._ready;
	}

	async signInWithGoogle() {
		const { auth, sdk } = await this._firebase.auth();
		const provider = new sdk.GoogleAuthProvider();
		provider.setCustomParameters({ prompt: 'select_account' });
		await sdk.signInWithPopup(auth, provider);
	}

	async signOut() {
		const { auth, sdk } = await this._firebase.auth();
		await sdk.signOut(auth);
	}

	private async _init() {
		try {
			const { auth, sdk } = await this._firebase.auth();

			await new Promise<void>((resolve) => {
				sdk.onAuthStateChanged(auth, (user) => {
					this.user.set(user ? _toAuthUser(user) : null);
					this.ready.set(true);
					resolve();
				});
			});
		} catch (error) {
			console.error('[auth] Firebase Auth failed to start', error);
			this.ready.set(true);
		}
	}
}

function _toAuthUser(user: User): AuthUser {
	return {
		uid: user.uid,
		email: (user.email ?? '').toLowerCase(),
		name: user.displayName ?? '',
		photoUrl: user.photoURL ?? '',
		emailVerified: user.emailVerified,
	};
}
