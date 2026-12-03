import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal, Type } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ngxResource } from '@wawjs/ngx-core';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { AlertService, ModalService } from '@wawjs/ngx-ui';
import { FirebaseService } from '../../../feature/firebase/firebase.service';
import { menuEntry } from '../../../feature/menu/menu.service';
import { UNIT_LABELS } from '../../../feature/order/order.const';
import { productName } from '../../../feature/order/order.pricing';
import { Category, Filling, Product, Shape } from '../../../feature/product/product.interface';
import {
	Catalog,
	CatalogCollection,
	emptyCategory,
	emptyFilling,
	emptyProduct,
	emptyShape,
	nextOrder,
	ProductService,
} from '../../../feature/product/product.service';
import { TPipe, translateText } from '../../../feature/translate/t.pipe';
import { TopbarService } from '../../../layouts/topbar/topbar.service';
import { CategoryFormComponent } from './forms/category-form.component';
import { FillingFormComponent } from './forms/filling-form.component';
import { MENU_FORM_TITLE_ID, MenuForm } from './forms/menu-form';
import { ProductFormComponent } from './forms/product-form.component';
import { ShapeFormComponent } from './forms/shape-form.component';

export type AdminMenuTab = 'categories' | 'shapes' | 'fillings' | 'products';

const TABS: { id: AdminMenuTab; label: string }[] = [
	{ id: 'categories', label: 'Категорії' },
	{ id: 'shapes', label: 'Форми' },
	{ id: 'fillings', label: 'Начинки' },
	{ id: 'products', label: 'Продукти' },
];

/**
 * The catalog in four tabs, each a list with edit and delete. The "+" icon in the topbar and the
 * edit icons open the item's form in a modal. A product is a shape with a filling; categories
 * group shapes and products.
 */
@Component({
	imports: [DecimalPipe, NgTemplateOutlet, TranslateDirective, TPipe],
	templateUrl: './admin-menu.component.html',
})
export class AdminMenuComponent {
	private readonly _firebase = inject(FirebaseService);
	private readonly _productService = inject(ProductService);
	private readonly _modalService = inject(ModalService);
	private readonly _alertService = inject(AlertService);
	private readonly _router = inject(Router);
	private readonly _translateService = inject(TranslateService);

	protected readonly tabs = TABS;
	protected readonly unitLabels = UNIT_LABELS;
	/** True while a reorder is saving, so quick double clicks do not race. */
	protected readonly moving = signal(false);
	protected readonly tab = signal<AdminMenuTab>(
		_readTab(inject(ActivatedRoute).snapshot.queryParamMap.get('tab')),
	);

	protected readonly catalog = ngxResource({
		params: () => (this._firebase.isBrowser ? true : undefined),
		loader: () => this._productService.listCatalog(),
	});
	private readonly _catalog = computed<Catalog>(
		() =>
			(this.catalog.hasValue() ? this.catalog.value() : undefined) ?? {
				categories: [],
				shapes: [],
				fillings: [],
				products: [],
			},
	);
	protected readonly categories = computed(() => this._catalog().categories);
	protected readonly shapes = computed(() => this._catalog().shapes);
	protected readonly fillings = computed(() => this._catalog().fillings);
	protected readonly products = computed(() => this._catalog().products);
	protected readonly counts = computed<Record<AdminMenuTab, number>>(() => ({
		categories: this.categories().length,
		products: this.products().length,
		shapes: this.shapes().length,
		fillings: this.fillings().length,
	}));

	/** Products with their parts, menu price, and whether the public menu shows them. */
	protected readonly productRows = computed(() =>
		this.products().map((product) => {
			const shape = this.shapes().find((item) => item._id === product.shapeId) ?? null;
			const filling = this.fillings().find((item) => item._id === product.fillingId) ?? null;
			const entry = menuEntry(product, this.shapes(), this.fillings());

			return {
				product,
				name: productName(product, shape, filling),
				category: this.categoryName(product.categoryId),
				shape: shape?.name ?? '?',
				filling: filling?.name ?? '?',
				price: entry?.orderItem.total ?? null,
				visible: product.active && !!entry,
			};
		}),
	);

	constructor() {
		inject(TopbarService).register([
			{ icon: 'add', label: 'Додати', run: () => this.create() },
		]);
	}

	protected selectTab(tab: AdminMenuTab) {
		this.tab.set(tab);
		void this._router.navigate([], {
			queryParams: { tab: tab === 'categories' ? null : tab },
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	protected categoryName(id: string) {
		return this.categories().find((category) => category._id === id)?.name ?? 'Інше';
	}

	protected shapeNames(ids: string[]) {
		if (!ids.length) {
			return 'усі форми';
		}

		return this.shapes()
			.filter((shape) => ids.includes(shape._id))
			.map((shape) => shape.name)
			.join(', ');
	}

	/** Opens an empty form for the current tab. */
	protected create() {
		switch (this.tab()) {
			case 'categories':
				return this.editCategory(emptyCategory());
			case 'products':
				return this.editProduct(emptyProduct());
			case 'shapes':
				return this.editShape(emptyShape());
			case 'fillings':
				return this.editFilling(emptyFilling());
		}
	}

	protected editCategory(category: Category) {
		this._openForm(CategoryFormComponent, category, this.categories());
	}

	protected editShape(shape: Shape) {
		this._openForm(ShapeFormComponent, shape, this.shapes());
	}

	protected editFilling(filling: Filling) {
		this._openForm(FillingFormComponent, filling, this.fillings());
	}

	protected editProduct(product: Product) {
		this._openForm(ProductFormComponent, product, this.products());
	}

	/** Moves the item at `index` one place up and saves the new order of the list. */
	protected async moveUp(
		collection: CatalogCollection,
		items: { _id: string; order: number }[],
		index: number,
	) {
		if (index < 1 || this.moving()) {
			return;
		}

		const next = [...items];
		[next[index - 1], next[index]] = [next[index]!, next[index - 1]!];

		this.moving.set(true);
		await this._run('', () => this._productService.reorder(collection, next));
		this.moving.set(false);
	}

	protected async deleteCategory(category: Category) {
		const used =
			this.shapes().filter((shape) => shape.categoryId === category._id).length +
			this.products().filter((product) => product.categoryId === category._id).length;
		const note = used
			? ' ' +
				this._t('Її форми та продукти ({{count}}) перейдуть до «Інше».', { count: used })
			: '';

		if (!confirm(this._t('Видалити категорію «{{name}}»?', { name: category.name }) + note)) {
			return;
		}

		await this._run('Категорію видалено', () =>
			this._productService.deleteCategory(category._id),
		);
	}

	protected async deleteShape(shape: Shape) {
		const used = this.products().filter((product) => product.shapeId === shape._id).length;
		const note = used
			? ' ' +
				this._t('Продукти, які її використовують ({{count}}), зникнуть з меню.', {
					count: used,
				})
			: '';

		if (!confirm(this._t('Видалити форму «{{name}}»?', { name: shape.name }) + note)) {
			return;
		}

		await this._run('Форму видалено', () => this._productService.deleteShape(shape._id));
	}

	protected async deleteFilling(filling: Filling) {
		const used = this.products().filter((product) => product.fillingId === filling._id).length;
		const note = used
			? ' ' +
				this._t('Продукти, які її використовують ({{count}}), зникнуть з меню.', {
					count: used,
				})
			: '';

		if (!confirm(this._t('Видалити начинку «{{name}}»?', { name: filling.name }) + note)) {
			return;
		}

		await this._run('Начинку видалено', () => this._productService.deleteFilling(filling._id));
	}

	protected async deleteProduct(row: { product: Product; name: string }) {
		if (!confirm(this._t('Видалити продукт «{{name}}»?', { name: row.name }))) {
			return;
		}

		await this._run('Продукт видалено', () =>
			this._productService.deleteProduct(row.product._id),
		);
	}

	/** Shows a form in a wawjs modal; on save it shows a toast and reloads the catalog. */
	private _openForm<T extends { _id: string; order: number }>(
		component: Type<MenuForm<T>>,
		value: T,
		siblings: { order: number }[],
	) {
		this._modalService.show({
			component,
			size: 'mid',
			ariaLabelledBy: MENU_FORM_TITLE_ID,
			// New items go to the end of the list; use the up arrow to move them.
			value: value._id ? value : { ...value, order: nextOrder(siblings) },
			catalog: this._catalog(),
			saved: (message: string) => {
				this._alertService.success({ text: message });
				this.catalog.reload();
			},
		});
	}

	private async _run(success: string, action: () => Promise<void>) {
		try {
			await action();
			if (success) {
				this._alertService.success({ text: success });
			}
			this.catalog.reload();
		} catch (error) {
			console.error('[admin-menu]', error);
			this._alertService.error({
				text: 'Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.',
			});
		}
	}

	/** Translated text for confirm() prompts. */
	private _t(text: string, vars?: Record<string, unknown>) {
		return translateText(this._translateService, text, vars);
	}
}

function _readTab(value: string | null): AdminMenuTab {
	return TABS.some((tab) => tab.id === value) ? (value as AdminMenuTab) : 'categories';
}
