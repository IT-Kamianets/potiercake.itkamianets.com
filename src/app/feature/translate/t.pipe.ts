import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@wawjs/ngx-translate';

/**
 * Translates a source (Ukrainian) text, with optional `{{key}}` placeholders:
 * `{{ unitLabels[unit] | t }}`, `[placeholder]="'Текст' | t"`. Use it for dynamic labels, mixed
 * text and attributes; plain static text keeps the `translate` directive. Impure so it follows
 * language changes; the lookup is a cached signal, so it is cheap.
 */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
	private readonly _translateService = inject(TranslateService);

	transform(text: string | null | undefined, vars?: Record<string, unknown>): string {
		return text ? translateText(this._translateService, text, vars) : '';
	}
}

/** The same lookup for TypeScript: confirm() prompts, status messages. */
export function translateText(
	translateService: TranslateService,
	text: string,
	vars?: Record<string, unknown>,
): string {
	return translateService.interpolate(translateService.translate(text)(), vars);
}
