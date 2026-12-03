import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import promosData from '../../../data/promo/promos.json';
import { environment } from '../../../environments/environment';
import { Promo } from '../../feature/promo/promo.interface';
import { TPipe } from '../../feature/translate/t.pipe';

interface LandingStep {
	title: string;
	text: string;
}

@Component({
	imports: [NgOptimizedImage, RouterLink, TranslateDirective, TPipe],
	templateUrl: './landing.component.html',
	styleUrl: './landing.component.scss',
})
export class LandingComponent {
	protected readonly instagramUrl = environment.instagramUrl;
	protected readonly promos = promosData as Promo[];
	protected readonly steps: LandingStep[] = [
		{
			title: 'Оберіть десерт',
			text: 'Візьміть готовий варіант із меню або зберіть свій.',
		},
		{
			title: 'Дізнайтеся вартість',
			text: 'Перевірте ціну до надсилання замовлення.',
		},
		{
			title: 'Подайте заявку',
			text: 'Увійдіть через Google, вкажіть телефон і бажану дату.',
		},
		{
			title: 'Уточніть деталі',
			text: 'Ми зв’яжемося з вами, щоб підтвердити замовлення й остаточну ціну.',
		},
	];

	protected isExternal(link: string) {
		return !link.startsWith('/');
	}
}
