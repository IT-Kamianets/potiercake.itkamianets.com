import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, effect, inject, PLATFORM_ID } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CanonicalService } from '@wawjs/ngx-default';
import { LanguageService } from '@wawjs/ngx-translate';
import { ThemeService } from '@wawjs/ngx-ui';
import { filter, map } from 'rxjs';
import { environment } from '../environments/environment';
import { CompanySeoService } from './feature/company/company-seo.service';
import { BottomNavComponent } from './layouts/bottom-nav/bottom-nav.component';
import { FooterComponent } from './layouts/footer/footer.component';
import { TopbarComponent } from './layouts/topbar/topbar.component';

@Component({
	selector: 'app-root',
	imports: [RouterOutlet, TopbarComponent, FooterComponent, BottomNavComponent],
	template: `
		<!-- Bottom padding on mobile keeps content clear of the fixed bottom bar. -->
		<div class="flex min-h-screen flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
			<app-topbar />
			<main class="flex-1">
				<router-outlet />
			</main>
			<!-- The footer is shown on the landing page only. -->
			@if (isLanding()) {
				<app-footer />
			}
		</div>
		<app-bottom-nav />
	`,
})
export class App {
	private readonly _canonicalService = inject(CanonicalService);
	private readonly _companySeoService = inject(CompanySeoService);
	private readonly _document = inject(DOCUMENT);
	private readonly _languageService = inject(LanguageService);
	private readonly _themeService = inject(ThemeService);
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _router = inject(Router);

	protected readonly isLanding = toSignal(
		this._router.events.pipe(
			filter((event) => event instanceof NavigationEnd),
			map(() => this._router.url.split(/[?#]/)[0] === '/'),
		),
		{ initialValue: false },
	);

	constructor() {
		this._canonicalService.initialize();
		this._companySeoService.apply();

		// Browser chrome color follows the active mode (not the OS), using the page background.
		effect(() => {
			this._themeService.mode();

			if (!this._isBrowser) {
				return;
			}

			const color = getComputedStyle(this._document.documentElement)
				.getPropertyValue('--c-bg-primary')
				.trim();
			const meta = this._document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

			if (color && meta) {
				meta.content = color;
			}
		});

		effect(() => {
			const language = this._languageService.language();
			const htmlLang =
				environment.languages.find((item) => item.code === language)?.htmlLang ?? language;

			if (htmlLang) {
				this._document.documentElement.lang = htmlLang;
			}
		});
	}
}
