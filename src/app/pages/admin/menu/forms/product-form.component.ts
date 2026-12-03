import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { menuEntry } from '../../../../feature/menu/menu.service';
import { UNIT_LABELS } from '../../../../feature/order/order.const';
import { productName } from '../../../../feature/order/order.pricing';
import { Filling, Product, Shape } from '../../../../feature/product/product.interface';
import { emptyProduct, ProductService } from '../../../../feature/product/product.service';
import { TPipe } from '../../../../feature/translate/t.pipe';
import { MenuForm } from './menu-form';

/** Product editor: a shape with a filling, its category and how it shows on the menu. */
@Component({
	imports: [DecimalPipe, FormField, TranslateDirective, TPipe],
	template: `
		<form class="flex flex-col gap-3" novalidate (submit)="save($event)">
			<h2 class="text-lg font-semibold text-[var(--c-text-strong)]" [id]="titleId">
				{{ (model()._id ? 'Редагування продукту' : 'Новий продукт') | t }}
			</h2>

			<fieldset class="app-tags">
				<legend translate>Форма</legend>
				@for (shape of catalog.shapes; track shape._id) {
					<label class="app-tag">
						<input
							type="radio"
							name="admin-product-shape"
							[value]="shape._id"
							[checked]="model().shapeId === shape._id"
							(change)="selectShape(shape)"
						/>
						<span>{{ shape.name }}</span>
					</label>
				} @empty {
					<p class="text-sm" translate>Форм ще немає.</p>
				}
			</fieldset>
			@if (productForm.shapeId().touched() && productForm.shapeId().invalid()) {
				<span class="app-field__error" translate>Оберіть форму</span>
			}

			@if (model().shapeId) {
				<fieldset class="app-tags">
					<legend translate>Начинка</legend>
					@for (filling of fillings(); track filling._id) {
						<label class="app-tag">
							<input
								type="radio"
								name="admin-product-filling"
								[value]="filling._id"
								[checked]="model().fillingId === filling._id"
								(change)="selectFilling(filling)"
							/>
							<span>{{ filling.name }}</span>
						</label>
					} @empty {
						<p class="text-sm" translate>Для цієї форми начинок немає.</p>
					}
				</fieldset>
				@if (productForm.fillingId().touched() && productForm.fillingId().invalid()) {
					<span class="app-field__error" translate>Оберіть начинку</span>
				}
			}

			<fieldset class="app-tags">
				<legend translate>Категорія</legend>
				<label class="app-tag">
					<input type="radio" value="" [formField]="productForm.categoryId" />
					<span translate>Інше</span>
				</label>
				@for (category of catalog.categories; track category._id) {
					<label class="app-tag">
						<input
							type="radio"
							[value]="category._id"
							[formField]="productForm.categoryId"
						/>
						<span>{{ category.name }}</span>
					</label>
				}
			</fieldset>

			<label class="app-field">
				<span translate>Назва (необовʼязково)</span>
				<input
					type="text"
					[placeholder]="preview().name | t"
					[formField]="productForm.name"
				/>
			</label>
			<label class="app-field">
				<span translate>Опис</span>
				<textarea [formField]="productForm.description"></textarea>
			</label>
			<label class="app-field">
				<span translate>Фото (URL; якщо порожньо, буде фото форми)</span>
				<input type="url" placeholder="https://" [formField]="productForm.image" />
			</label>
			<label class="app-check">
				<input type="checkbox" [formField]="productForm.active" />
				<span translate>Показувати в меню</span>
			</label>

			@if (preview().price !== null) {
				<p class="font-semibold text-[var(--c-text-strong)]">
					{{ 'Ціна в меню' | t }}: {{ preview().price | number: '1.0-2' }} ₴
					@if (shape(); as current) {
						<span class="block text-xs font-normal text-[var(--c-text-muted)]">
							{{ 'Кількість' | t }}: {{ current.minQuantity | number: '1.0-2' }}
							{{ unitLabels[current.unit] | t }}.
							{{ 'Клієнт може змінити кількість у кошику.' | t }}
						</span>
					}
				</p>
			}

			@if (failed()) {
				<p class="app-field__error" role="alert" translate>
					Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.
				</p>
			}
			<button
				class="app-btn app-btn--primary"
				type="submit"
				[disabled]="productForm().submitting()"
			>
				<span translate>Зберегти продукт</span>
			</button>
		</form>
	`,
})
export class ProductFormComponent extends MenuForm<Product> implements OnInit {
	private readonly _productService = inject(ProductService);

	protected readonly unitLabels = UNIT_LABELS;
	protected readonly model = signal<Product>(emptyProduct());
	protected readonly productForm = form(this.model, (path) => {
		required(path.shapeId, { message: 'Оберіть форму' });
		required(path.fillingId, { message: 'Оберіть начинку' });
	});

	protected readonly shape = computed(
		() => this.catalog.shapes.find((shape) => shape._id === this.model().shapeId) ?? null,
	);
	/** Fillings that fit the selected shape, inactive ones included. */
	protected readonly fillings = computed(() => {
		const shapeId = this.model().shapeId;

		return shapeId
			? this.catalog.fillings.filter(
					(filling) => !filling.shapeIds.length || filling.shapeIds.includes(shapeId),
				)
			: [];
	});
	protected readonly preview = computed(() => {
		const product = this.model();
		const filling =
			this.catalog.fillings.find((item) => item._id === product.fillingId) ?? null;

		return {
			name: productName(product, this.shape(), filling),
			price:
				menuEntry({ ...product, active: true }, this.catalog.shapes, this.catalog.fillings)
					?.orderItem.total ?? null,
		};
	});

	ngOnInit() {
		this.model.set({ ...(this.value ?? emptyProduct()) });
	}

	/** Picks the shape; takes its category when none is set and drops a filling that no longer fits. */
	protected selectShape(shape: Shape) {
		this.model.update((product) => ({
			...product,
			shapeId: shape._id,
			categoryId: product.categoryId || shape.categoryId,
		}));

		if (!this.fillings().some((filling) => filling._id === this.model().fillingId)) {
			this.model.update((product) => ({ ...product, fillingId: '' }));
		}
	}

	protected selectFilling(filling: Filling) {
		this.model.update((product) => ({ ...product, fillingId: filling._id }));
	}

	protected async save(event: Event) {
		event.preventDefault();

		await submit(this.productForm, () =>
			this.persist('Продукт збережено', () => this._productService.saveProduct(this.model())),
		);
	}
}
