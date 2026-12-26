import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { environment } from '../../../environments/environment';
import { companyProfile } from '../../feature/company/company.data';
import { TPipe } from '../../feature/translate/t.pipe';

interface FooterPageLink {
	label: string;
	path: string;
}

@Component({
	selector: 'app-footer',
	imports: [RouterLink, TranslateDirective, TPipe],
	templateUrl: './footer.component.html',
})
export class FooterComponent {
	private readonly _translateService = inject(TranslateService);

	protected readonly company = companyProfile;
	protected readonly currentYear = new Date().getFullYear();
	protected readonly pageLinks = computed<FooterPageLink[]>(() => [
		{ label: 'Замовлення', path: '/orders' },
		{ label: 'Новини', path: '/news' },
		{ label: 'Побажання', path: '/wishes' },
		{ label: 'Меню', path: '/menu' },
		{ label: 'Мусові десерти', path: '/mousses' },
	]);
	protected readonly instagramUrl = environment.instagramUrl;
	protected readonly companyDescription = this._translateService.translate(
		companyProfile.description,
	);
}
