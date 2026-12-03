import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { FirebaseService } from '../../../feature/firebase/firebase.service';
import { liveQuery } from '../../../feature/firebase/live-query';
import {
	ORDER_DELIVERY_LABELS,
	ORDER_STATUS_LABELS,
	ORDER_STATUSES,
	UNIT_LABELS,
} from '../../../feature/order/order.const';
import { Order, OrderStatus } from '../../../feature/order/order.interface';
import { OrderService } from '../../../feature/order/order.service';
import { TPipe } from '../../../feature/translate/t.pipe';
import { TopbarService } from '../../../layouts/topbar/topbar.service';

/**
 * All orders, live from Firestore, with status changes. The status filter opens in a dialog from
 * the topbar filter icon.
 */
@Component({
	imports: [DatePipe, DecimalPipe, TPipe, TranslateDirective],
	templateUrl: './admin-orders.component.html',
})
export class AdminOrdersComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _orderService = inject(OrderService);

	protected readonly statuses = ORDER_STATUSES;
	protected readonly statusLabels = ORDER_STATUS_LABELS;
	protected readonly deliveryLabels = ORDER_DELIVERY_LABELS;
	protected readonly unitLabels = UNIT_LABELS;
	protected readonly filter = signal<OrderStatus | 'active' | 'all'>('active');
	protected readonly failed = signal(false);
	/** Filter tags: open orders, everything, or one status, with counts. */
	protected readonly filters = computed(() => [
		{ value: 'active', label: 'Активні', count: this._active().length },
		{ value: 'all', label: 'Усі', count: this._all().length },
		...this.statuses.map((status) => ({
			value: status,
			label: this.statusLabels[status],
			count: this.counts()[status] ?? 0,
		})),
	]);

	private readonly _filtersDialog =
		viewChild.required<ElementRef<HTMLDialogElement>>('filtersDialog');

	protected readonly orders = liveQuery({
		params: () => (this._firebase.isBrowser ? true : undefined),
		subscribe: (_: boolean, next: (orders: Order[]) => void, error) =>
			this._orderService.watchAll(next, error),
	});
	private readonly _all = computed(() => this.orders.value() ?? []);
	/** The applied filter, shown above the list when it is not the default. */
	protected readonly currentFilter = computed(() =>
		this.filters().find((item) => item.value === this.filter()),
	);
	private readonly _active = computed(() =>
		this._all().filter((order) => order.status !== 'completed' && order.status !== 'cancelled'),
	);

	constructor() {
		inject(TopbarService).register([
			{
				icon: 'filter_list',
				label: 'Фільтри',
				active: () => this.filter() !== 'active',
				run: () => this.openFilters(),
			},
		]);
	}

	protected openFilters() {
		this._filtersDialog().nativeElement.showModal();
	}

	protected closeFilters() {
		this._filtersDialog().nativeElement.close();
	}

	/** Closes the dialog on a click outside its content (on the backdrop). */
	protected onDialogClick(event: MouseEvent) {
		if (event.target === this._filtersDialog().nativeElement) {
			this.closeFilters();
		}
	}
	protected readonly list = computed(() => {
		const filter = this.filter();

		if (filter === 'all') {
			return this._all();
		}

		if (filter === 'active') {
			return this._active();
		}

		return this._all().filter((order) => order.status === filter);
	});
	protected readonly counts = computed(() => {
		const counts: Partial<Record<OrderStatus, number>> = {};

		for (const order of this._all()) {
			counts[order.status] = (counts[order.status] ?? 0) + 1;
		}

		return counts;
	});

	protected setFilter(value: string) {
		this.filter.set(value as OrderStatus | 'active' | 'all');
		this.closeFilters();
	}

	protected async setStatus(order: Order, status: string, event: Event) {
		this.failed.set(false);

		try {
			await this._orderService.setStatus(order._id, status as OrderStatus);
		} catch (error) {
			console.error('[admin-orders] status change failed', error);
			this.failed.set(true);
			// The [checked] binding does not change on failure, so put the radio back by hand.
			const input = event.target as HTMLInputElement;
			const current = input
				.closest('fieldset')
				?.querySelector<HTMLInputElement>(`input[value="${order.status}"]`);

			if (current) {
				current.checked = true;
			}
		}
	}
}
