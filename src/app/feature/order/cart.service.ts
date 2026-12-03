import { computed, inject, Service, signal } from '@angular/core';
import { StoreService } from '@wawjs/ngx-core';
import { FirebaseService } from '../firebase/firebase.service';
import { OrderItem } from './order.interface';
import { calcOrderTotal } from './order.pricing';

const CART_KEY = 'cart';

/** Same limit as `items.size() <= 30` in firestore.rules for orders. */
export const MAX_CART_ITEMS = 30;

/**
 * The order being built in the cart (/cart). Saved in browser storage so it survives the Google
 * sign-in redirect and page reloads.
 */
@Service()
export class CartService {
	private readonly _store = inject(StoreService);

	readonly items = signal<OrderItem[]>([]);
	readonly total = computed(() => calcOrderTotal(this.items()));
	readonly count = computed(() => this.items().length);
	readonly isFull = computed(() => this.count() >= MAX_CART_ITEMS);

	constructor() {
		if (inject(FirebaseService).isBrowser) {
			void this._restore();
		}
	}

	/** Adds the item unless the cart is full; returns whether it was added. */
	add(item: OrderItem): boolean {
		if (this.isFull()) {
			return false;
		}

		this._set([...this.items(), item]);
		return true;
	}

	remove(index: number) {
		this._set(this.items().filter((_, i) => i !== index));
	}

	clear() {
		this._set([]);
	}

	private _set(items: OrderItem[]) {
		this.items.set(items);
		void this._store.setJson(CART_KEY, items);
	}

	private async _restore() {
		const items = await this._store.getJson<OrderItem[]>(CART_KEY);

		// Drop items saved in an older format (before shapes and fillings).
		const valid = Array.isArray(items)
			? items.filter((item) => typeof item?.shapeName === 'string')
			: [];

		if (valid.length && !this.items().length) {
			this.items.set(valid);
		}
	}
}
