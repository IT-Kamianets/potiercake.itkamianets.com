import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
	ActivatedRouteSnapshot,
	NavigationEnd,
	Router,
	RouterLink,
	RouterLinkActive,
} from '@angular/router';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { filter, map } from 'rxjs';
import { AuthService } from '../../feature/auth/auth.service';
import { companyProfile } from '../../feature/company/company.data';
import { CartService } from '../../feature/order/cart.service';
import { NavService } from '../nav/nav.service';
import { TopbarService } from './topbar.service';
import { TPipe } from '../../feature/translate/t.pipe';

/**
 * Logo, the current page name (the page's h1), links on desktop (the bottom bar on mobile),
 * page actions, and the cart and profile icons. Language and theme are set on the sign-in and profile pages.
 */

@Component({
	selector: 'app-topbar',
	// Sticky on the host: a sticky child cannot leave this element, which is only as tall as the bar.
	host: { class: 'sticky top-0 z-50 block' },
	imports: [NgOptimizedImage, RouterLink, RouterLinkActive, TranslateDirective, TPipe],
	templateUrl: './topbar.component.html',
})
export class TopbarComponent {
	private readonly _router = inject(Router);
	private readonly _translateService = inject(TranslateService);

	protected readonly auth = inject(AuthService);
	protected readonly cart = inject(CartService);
	protected readonly company = companyProfile;
	protected readonly links = inject(NavService).links;
	/** Page actions, for example the admin order filters. */
	protected readonly actions = inject(TopbarService).actions;

	/** Route `data.meta.title` of the active page; the home page shows the company name. */
	private readonly _pageTitle = toSignal(
		this._router.events.pipe(
			filter((event) => event instanceof NavigationEnd),
			map(() => _routeTitle(this._router.routerState.snapshot.root)),
		),
		{ initialValue: '' },
	);
	/** Home has its own hero heading; every other page uses the topbar title as its h1. */
	protected readonly isHome = computed(() => !this._pageTitle());
	protected readonly pageTitle = computed(() => {
		const title = this._pageTitle();

		return title ? this._translateService.translate(title)() : this.company.name;
	});
}

function _routeTitle(route: ActivatedRouteSnapshot): string {
	let title = '';

	for (
		let current: ActivatedRouteSnapshot | null = route;
		current;
		current = current.firstChild
	) {
		const meta = current.data['meta'] as { title?: string } | undefined;
		title = meta?.title ?? title;
	}

	// The home route's title is the full SEO title, which is too long for the bar.
	return route.firstChild?.routeConfig?.path === '' ? '' : title;
}
