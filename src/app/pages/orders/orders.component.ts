import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { AuthService } from '../../feature/auth/auth.service';
import { liveQuery } from '../../feature/firebase/live-query';
import {
	ORDER_DELIVERY_LABELS,
	ORDER_STATUS_LABELS,
	UNIT_LABELS,
} from '../../feature/order/order.const';
import { Order } from '../../feature/order/order.interface';
import { OrderService } from '../../feature/order/order.service';
import { translateText } from '../../feature/translate/t.pipe';
import { TPipe } from '../../feature/translate/t.pipe';

@Component({
	imports: [DatePipe, DecimalPipe, TranslateDirective, TPipe],
	templateUrl: './orders.component.html',
})
export class OrdersComponent {
	private readonly _orderService = inject(OrderService);
	private readonly _translateService = inject(TranslateService);

	protected readonly auth = inject(AuthService);
	protected readonly statusLabels = ORDER_STATUS_LABELS;
	protected readonly deliveryLabels = ORDER_DELIVERY_LABELS;
	protected readonly unitLabels = UNIT_LABELS;
	protected readonly createdId = inject(ActivatedRoute).snapshot.queryParamMap.get('created');
	protected readonly cancelFailed = signal(false);

	/** Live: status changes made by the admin show up without a reload. */
	protected readonly orders = liveQuery({
		params: () => this.auth.user()?.uid,
		subscribe: (uid: string, next: (orders: Order[]) => void, error) =>
			this._orderService.watchMine(uid, next, error),
	});
	protected readonly list = computed(() => this.orders.value() ?? []);

	protected async cancel(order: Order) {
		if (!confirm(translateText(this._translateService, 'Скасувати це замовлення?'))) {
			return;
		}

		this.cancelFailed.set(false);

		try {
			await this._orderService.cancel(order._id);
		} catch (error) {
			console.error('[orders] cancel failed', error);
			this.cancelFailed.set(true);
		}
	}
}
