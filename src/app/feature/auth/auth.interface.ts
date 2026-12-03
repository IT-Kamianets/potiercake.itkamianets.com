export interface AuthUser {
	uid: string;
	/** Lowercased. */
	email: string;
	name: string;
	photoUrl: string;
	emailVerified: boolean;
}
