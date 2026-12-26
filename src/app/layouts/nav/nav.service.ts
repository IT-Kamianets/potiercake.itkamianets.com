import { computed, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../feature/auth/auth.service';

export interface NavLink {
	path: string;
	/** Ukrainian source text, translated in templates. */
	label: string;
	/** Material Symbols ligature. */
	icon: string;
}

const ADMIN_LINKS: NavLink[] = [
	{ path: '/', label: 'Застосунок', icon: 'apps' },
	{ path: '/admin/articles', label: 'Новини', icon: 'newspaper' },
	{ path: '/admin/menu', label: 'Меню', icon: 'restaurant_menu' },
	{ path: '/admin/wishes', label: 'Побажання', icon: 'lightbulb' },
	{ path: '/admin/orders', label: 'Замовлення', icon: 'receipt_long' },
];

/**
 * Main navigation for the desktop topbar and the mobile bottom bar. Inside /admin the links
 * switch to the admin pages. Home is the logo; cart and profile are icons in the top right.
 */
@Service()
export class NavService {
	private readonly _router = inject(Router);
	private readonly _auth = inject(AuthService);

	private readonly _url = toSignal(
		this._router.events.pipe(
			filter((event) => event instanceof NavigationEnd),
			map(() => this._router.url),
		),
		{ initialValue: this._router.url },
	);

	readonly inAdmin = computed(() => this._url().startsWith('/admin'));
	readonly links = computed<NavLink[]>(() => {
		if (this.inAdmin()) {
			return ADMIN_LINKS;
		}

		return [
			...(this._auth.isAdmin()
				? [{ path: '/admin/orders', label: 'Адмін', icon: 'admin_panel_settings' }]
				: []),
			{ path: '/orders', label: 'Замовлення', icon: 'receipt_long' },
			{ path: '/news', label: 'Новини', icon: 'newspaper' },
			{ path: '/wishes', label: 'Побажання', icon: 'lightbulb' },
			{ path: '/menu', label: 'Меню', icon: 'cake' },
			{ path: '/mousses', label: 'Муси', icon: 'icecream' },
		];
	});
}
