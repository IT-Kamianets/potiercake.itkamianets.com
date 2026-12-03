import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { FirebaseService } from '../../feature/firebase/firebase.service';
import { MenuEntry, MenuService } from '../../feature/menu/menu.service';
import { CartService } from '../../feature/order/cart.service';
import { UNIT_LABELS } from '../../feature/order/order.const';
import { TPipe } from '../../feature/translate/t.pipe';

/** Products by category with their preselected options; "add" puts one into the cart. */

@Component({
	imports: [DecimalPipe, RouterLink, TranslateDirective, TPipe],
	templateUrl: './menu.component.html',
})
export class MenuComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _menuService = inject(MenuService);

	protected readonly cart = inject(CartService);
	protected readonly unitLabels = UNIT_LABELS;
	/** Id of the product added last, to show a confirmation on its card. */
	protected readonly addedId = signal('');

	protected readonly menu = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._menuService.listSections(),
	});
	protected readonly sections = computed(() =>
		this.menu.hasValue() ? (this.menu.value() ?? []) : [],
	);

	protected add(entry: MenuEntry) {
		if (this.cart.add(entry.orderItem)) {
			this.addedId.set(entry.product._id);
		}
	}
}
