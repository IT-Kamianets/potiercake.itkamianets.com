import { Component, inject, OnInit, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { Category } from '../../../../feature/product/product.interface';
import { emptyCategory, ProductService } from '../../../../feature/product/product.service';
import { TPipe } from '../../../../feature/translate/t.pipe';
import { MenuForm } from './menu-form';

/** Category editor, opened in a modal from the admin menu. */
@Component({
	imports: [FormField, TranslateDirective, TPipe],
	template: `
		<form class="flex flex-col gap-3" novalidate (submit)="save($event)">
			<h2 class="text-lg font-semibold text-[var(--c-text-strong)]" [id]="titleId">
				{{ (model()._id ? 'Редагування категорії' : 'Нова категорія') | t }}
			</h2>
			<label class="app-field">
				<span translate>Назва</span>
				<input type="text" [formField]="categoryForm.name" />
				@if (categoryForm.name().touched() && categoryForm.name().invalid()) {
					<span class="app-field__error" translate>Вкажіть назву</span>
				}
			</label>
			<label class="app-field">
				<span translate>Опис</span>
				<input type="text" [formField]="categoryForm.description" />
			</label>
			@if (failed()) {
				<p class="app-field__error" role="alert" translate>
					Не вдалося зберегти зміни. Перевірте доступ і спробуйте ще раз.
				</p>
			}
			<button
				class="app-btn app-btn--primary"
				type="submit"
				[disabled]="categoryForm().submitting()"
			>
				<span translate>Зберегти категорію</span>
			</button>
		</form>
	`,
})
export class CategoryFormComponent extends MenuForm<Category> implements OnInit {
	private readonly _productService = inject(ProductService);

	protected readonly model = signal<Category>(emptyCategory());
	protected readonly categoryForm = form(this.model, (path) => {
		required(path.name, { message: 'Вкажіть назву' });
	});

	ngOnInit() {
		this.model.set({ ...(this.value ?? emptyCategory()) });
	}

	protected async save(event: Event) {
		event.preventDefault();

		await submit(this.categoryForm, () =>
			this.persist('Категорію збережено', () =>
				this._productService.saveCategory(this.model()),
			),
		);
	}
}
