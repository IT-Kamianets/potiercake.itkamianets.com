import { Component, inject, OnInit, signal } from '@angular/core';
import { form, FormField, min, required, submit } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { Shape } from '../../../../feature/product/product.interface';
import { emptyShape, ProductService } from '../../../../feature/product/product.service';
import { TPipe } from '../../../../feature/translate/t.pipe';
import { MenuForm } from './menu-form';

/** Shape editor: how a dessert looks, its unit, base price and quantity limits. */
@Component({
	imports: [FormField, TranslateDirective, TPipe],
	template: `
		<form class="flex flex-col gap-3" novalidate (submit)="save($event)">
			<h2 class="text-lg font-semibold text-[var(--c-text-strong)]" [id]="titleId">
				{{ (model()._id ? 'Редагування форми' : 'Нова форма') | t }}
			</h2>
			<label class="app-field">
				<span translate>Назва</span>
				<input type="text" [formField]="shapeForm.name" />
				@if (shapeForm.name().touched() && shapeForm.name().invalid()) {
					<span class="app-field__error" translate>Вкажіть назву</span>
				}
			</label>
			<fieldset class="app-tags">
				<legend translate>Категорія</legend>
				<label class="app-tag">
					<input type="radio" value="" [formField]="shapeForm.categoryId" />
					<span translate>Інше</span>
				</label>
				@for (category of catalog.categories; track category._id) {
					<label class="app-tag">
						<input
							type="radio"
							[value]="category._id"
							[formField]="shapeForm.categoryId"
						/>
						<span>{{ category.name }}</span>
					</label>
				}
			</fieldset>
			<label class="app-field">
				<span translate>Опис</span>
				<textarea [formField]="shapeForm.description"></textarea>
			</label>
			<fieldset class="app-tags">
				<legend translate>Одиниця</legend>
				<label class="app-tag">
					<input type="radio" value="kg" [formField]="shapeForm.unit" />
					<span translate>кг</span>
				</label>
				<label class="app-tag">
					<input type="radio" value="piece" [formField]="shapeForm.unit" />
					<span translate>шт</span>
				</label>
			</fieldset>
			<div class="grid grid-cols-2 gap-3">
				<label class="app-field">
					<span translate>Ціна за одиницю, ₴</span>
					<input type="number" step="1" [formField]="shapeForm.price" />
				</label>
				<label class="app-field">
					<span translate>Мінімум</span>
					<input type="number" step="0.1" [formField]="shapeForm.minQuantity" />
				</label>
				<label class="app-field">
					<span translate>Крок</span>
					<input type="number" step="0.1" [formField]="shapeForm.step" />
				</label>
			</div>
			<label class="app-field">
				<span translate>Фото (URL)</span>
				<input type="url" placeholder="https://" [formField]="shapeForm.image" />
			</label>
			<label class="app-check">
				<input type="checkbox" [formField]="shapeForm.active" />
				<span translate>Показувати в кошику та меню</span>
			</label>
			@if (failed()) {
				<p class="app-field__error" role="alert" translate>
					Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.
				</p>
			}
			<button
				class="app-btn app-btn--primary"
				type="submit"
				[disabled]="shapeForm().submitting()"
			>
				<span translate>Зберегти форму</span>
			</button>
		</form>
	`,
})
export class ShapeFormComponent extends MenuForm<Shape> implements OnInit {
	private readonly _productService = inject(ProductService);

	protected readonly model = signal<Shape>(emptyShape());
	protected readonly shapeForm = form(this.model, (path) => {
		required(path.name, { message: 'Вкажіть назву' });
		min(path.price, 0);
		min(path.minQuantity, 0);
		min(path.step, 0.01);
	});

	ngOnInit() {
		this.model.set({ ...(this.value ?? emptyShape()) });
	}

	protected async save(event: Event) {
		event.preventDefault();

		await submit(this.shapeForm, () =>
			this.persist('Форму збережено', () => this._productService.saveShape(this.model())),
		);
	}
}
