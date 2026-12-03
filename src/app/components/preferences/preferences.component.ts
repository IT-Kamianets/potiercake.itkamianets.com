import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { LanguageService, TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import type { Language } from '@wawjs/ngx-translate';
import { ThemeService } from '@wawjs/ngx-ui';
import type { AppLanguage } from '../../../environments/environment.prod';

type Mode = 'light' | 'dark';

/** Language (UA/EN) and light/dark theme switches, shown on the sign-in and profile pages. */

@Component({
	selector: 'app-preferences',
	imports: [NgOptimizedImage, TranslateDirective],
	templateUrl: './preferences.component.html',
})
export class PreferencesComponent {
	private readonly _languageService = inject(LanguageService);
	private readonly _translateService = inject(TranslateService);
	private readonly _themeService = inject(ThemeService);

	protected readonly activeLanguage = this._languageService.language;
	protected readonly languages = computed(() =>
		this._languageService.languages().map((language) => language as Language & AppLanguage),
	);
	protected readonly mode = computed<Mode>(() =>
		this._themeService.mode() === 'dark' ? 'dark' : 'light',
	);
	protected readonly modes: { value: Mode; label: string; icon: string }[] = [
		{ value: 'light', label: 'Світла', icon: 'light_mode' },
		{ value: 'dark', label: 'Темна', icon: 'dark_mode' },
	];

	protected setLanguage(code: string) {
		void this._translateService.setLanguage(code);
	}

	protected setMode(mode: Mode) {
		this._themeService.setMode(mode);
	}
}
