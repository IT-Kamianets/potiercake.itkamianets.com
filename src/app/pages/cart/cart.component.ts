import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { AuthService } from '../../feature/auth/auth.service';
import { localIsoDate } from '../../feature/date/local-date';
import { FirebaseService } from '../../feature/firebase/firebase.service';
import { requiredText } from '../../feature/form/text.validators';
import { CartService } from '../../feature/order/cart.service';
import { ORDER_DELIVERY_LABELS, UNIT_LABELS } from '../../feature/order/order.const';
import { OrderDelivery } from '../../feature/order/order.interface';
import {
	buildOrderItem,
	defaultQuantity,
	fillingsForShape,
	unitPrice,
} from '../../feature/order/order.pricing';
import { OrderService } from '../../feature/order/order.service';
import { Filling, Shape } from '../../feature/product/product.interface';
import { ProductService } from '../../feature/product/product.service';
import { ProfileService } from '../../feature/profile/profile.service';
import { TPipe } from '../../feature/translate/t.pipe';

interface CheckoutModel {
	name: string;
	phone: string;
	date: string;
	delivery: OrderDelivery;
	comment: string;
}

@Component({
	imports: [DecimalPipe, FormField, RouterLink, TranslateDirective, TPipe],
	templateUrl: './cart.component.html',
})
export class CartComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _productService = inject(ProductService);
	private readonly _orderService = inject(OrderService);
	private readonly _profileService = inject(ProfileService);
	private readonly _router = inject(Router);

	protected readonly auth = inject(AuthService);
	protected readonly cart = inject(CartService);
	protected readonly unitLabels = UNIT_LABELS;
	protected readonly deliveryLabels = ORDER_DELIVERY_LABELS;
	protected readonly deliveries: OrderDelivery[] = ['pickup', 'delivery'];
	protected readonly minDate = localIsoDate(1);

	// Catalog: read in the browser only, never during prerender.
	private readonly _catalog = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._productService.listCatalog(),
	});
	// Idle on the server too, so the prerendered page shows the loading text, not an empty catalog.
	protected readonly loading = computed(
		() => !this._catalog.hasValue() && !this._catalog.error(),
	);
	protected readonly loadFailed = computed(() => !!this._catalog.error());
	private readonly _value = computed(() =>
		this._catalog.hasValue() ? this._catalog.value() : undefined,
	);
	protected readonly shapes = computed(() =>
		(this._value()?.shapes ?? []).filter((shape) => shape.active),
	);

	// Item being configured: shape, filling, quantity.
	protected readonly shapeId = signal('');
	protected readonly fillingId = signal('');
	protected readonly quantity = signal(1);
	protected readonly shape = computed(
		() => this.shapes().find((shape) => shape._id === this.shapeId()) ?? null,
	);
	protected readonly fillings = computed(() => {
		const shape = this.shape();

		return shape ? fillingsForShape(this._value()?.fillings ?? [], shape._id) : [];
	});
	protected readonly filling = computed(
		() => this.fillings().find((filling) => filling._id === this.fillingId()) ?? null,
	);
	/** Lowest quantity the buttons allow: the shape minimum, but never below one step (never 0). */
	protected readonly minQuantity = computed(() => {
		const shape = this.shape();

		return shape ? defaultQuantity(shape) : 1;
	});
	protected readonly itemTotal = computed(() => {
		const shape = this.shape();

		return shape ? unitPrice(shape, this.filling()) * this.quantity() : 0;
	});

	// Checkout.
	protected readonly failed = signal(false);
	protected readonly checkoutModel = signal<CheckoutModel>({
		name: '',
		phone: '',
		date: this.minDate,
		delivery: 'pickup',
		comment: '',
	});
	protected readonly checkoutForm = form(this.checkoutModel, (path) => {
		// Limits match firestore.rules for orders.
		requiredText(path.name, 'Вкажіть імʼя', 120);
		requiredText(path.phone, 'Вкажіть телефон', 40);
		maxLength(path.comment, 2000);
		required(path.date, { message: 'Вкажіть дату' });
		validate(path.date, ({ value }) =>
			value() && value() < this.minDate
				? { kind: 'minDate', message: 'Оберіть дату, не раніше завтрашньої' }
				: undefined,
		);
	});

	private readonly _profile = ngxResource({
		params: () => this.auth.user()?.uid,
		loader: ({ params }) => this._profileService.get(params),
	});

	constructor() {
		// Select the first shape once the catalog loads.
		effect(() => {
			const shapes = this.shapes();

			if (shapes.length && !this.shape()) {
				this.selectShape(shapes[0]!);
			}
		});

		// Keep a filling selected that fits the current shape.
		effect(() => {
			const fillings = this.fillings();

			if (!this.filling() && fillings.length) {
				this.fillingId.set(fillings[0]!._id);
			}
		});

		// Prefill contacts from the profile (or the Google name) without overwriting typed values.
		effect(() => {
			const user = this.auth.user();

			if (!user || !this._profile.hasValue()) {
				return;
			}

			const profile = this._profile.value();
			this.checkoutModel.update((model) => ({
				...model,
				name: model.name || profile?.name || user.name,
				phone: model.phone || profile?.phone || '',
			}));
		});
	}

	protected selectShape(shape: Shape) {
		this.shapeId.set(shape._id);
		this.quantity.set(defaultQuantity(shape));
	}

	protected selectFilling(filling: Filling) {
		this.fillingId.set(filling._id);
	}

	protected changeQuantity(direction: 1 | -1) {
		const shape = this.shape();

		if (!shape) {
			return;
		}

		const next = _round(this.quantity() + direction * shape.step);
		this.quantity.set(Math.max(this.minQuantity(), next));
	}

	protected addToCart() {
		const shape = this.shape();

		if (!shape) {
			return;
		}

		this.cart.add(buildOrderItem(shape, this.filling(), this.quantity()));
	}

	protected async checkout(event: Event) {
		event.preventDefault();
		this.failed.set(false);

		await submit(this.checkoutForm, async () => {
			const user = this.auth.user();

			if (!user || !this.cart.items().length) {
				return;
			}

			const checkout = this.checkoutModel();

			try {
				const orderId = await this._orderService.create({
					uid: user.uid,
					email: user.email,
					name: checkout.name.trim(),
					phone: checkout.phone.trim(),
					date: checkout.date,
					delivery: checkout.delivery,
					comment: checkout.comment.trim(),
					items: this.cart.items(),
					total: this.cart.total(),
				});

				this.cart.clear();
				await this._router.navigate(['/orders'], { queryParams: { created: orderId } });
			} catch (error) {
				console.error('[cart] order failed', error);
				this.failed.set(true);
			}
		});
	}
}

function _round(value: number) {
	return Math.round(value * 100) / 100;
}
