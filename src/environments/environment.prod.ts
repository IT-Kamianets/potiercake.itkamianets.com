export const environment: {
	apiUrl: string;
	production: boolean;
	companyId: string;
	defaultLanguage: string;
	languages: AppLanguage[];
	adminEmails: string[];
	instagramUrl: string;
	firebase: FirebaseWebConfig;
} = {
	apiUrl: 'https://it.webart.work',
	production: true,
	companyId: 'potiercake',
	defaultLanguage: 'ua',
	languages: [
		{
			code: 'ua',
			name: 'Ukrainian',
			nativeName: 'Українська',
			flagSrc: 'flags/ukraine.svg',
			htmlLang: 'uk',
			population: 35,
		},
		{
			code: 'en',
			name: 'English',
			nativeName: 'English',
			flagSrc: 'flags/united-kingdom.svg',
			htmlLang: 'en',
			population: 280,
		},
	],
	// UI-only check. The real access rule lives in firestore.rules (keep both lists in sync).
	adminEmails: ['ceo@webart.work'],
	instagramUrl: 'https://www.instagram.com/potiercake/',
	// Firebase web config is public by design; access is enforced by firestore.rules.
	firebase: {
		apiKey: 'AIzaSyDeKdFLsDjDJkfD8WvgmfYSBFRyIAMrlKo',
		authDomain: 'potier-cake.firebaseapp.com',
		projectId: 'potier-cake',
		storageBucket: 'potier-cake.firebasestorage.app',
		messagingSenderId: '965443964284',
		appId: '1:965443964284:web:d0d77dd2df25c0d43fe8f9',
		measurementId: 'G-7HEHEG8V6E',
	},
};

export interface FirebaseWebConfig {
	apiKey: string;
	authDomain: string;
	projectId: string;
	storageBucket: string;
	messagingSenderId: string;
	appId: string;
	measurementId: string;
}

export interface AppLanguage {
	code: string;
	name: string;
	nativeName: string;
	flagSrc: string;
	htmlLang: string;
	population: number;
}
