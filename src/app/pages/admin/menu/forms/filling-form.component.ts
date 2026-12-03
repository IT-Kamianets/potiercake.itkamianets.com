import { Component, inject, OnInit, signal } from '@angular/core';
import { form, FormField, min, required, submit } from '@angular/forms/signals';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { Filling } from '../../../../feature/product/product.interface';
import { emptyFilling, ProductService } from '../../../../feature/product/product.service';
import { TPipe } from '../../../../feature/translate/t.pipe';
import { MenuForm } from './menu-form';

/** Filling editor: what is inside, its extra price and the shapes it fits. */
@Component({
	imports: [FormField, TranslateDirective, TPipe],
	template: `
		<form class="flex flex-col gap-3" novalidate (submit)="save($event)">
			<h2 class="text-lg font-semibold text-[var(--c-text-strong)]" [id]="titleId">
				{{ (model()._id ? 'Редагування начинки' : 'Нова начинка') | t }}
			</h2>
			<label class="app-field">
				<span translate>Назва</span>
				<input type="text" [formField]="fillingForm.name" />
				@if (fillingForm.name().touched() && fillingForm.name().invalid()) {
					<span class="app-field__error" translate>Вкажіть назву</span>
				}
			</label>
			<label class="app-field">
				<span translate>Опис (склад, смак)</span>
				<textarea [formField]="fillingForm.description"></textarea>
			</label>
			<div class="grid grid-cols-2 gap-3">
				<label class="app-field">
					<span translate>Доплата за кг / шт, ₴</span>
					<input type="number" step="1" [formField]="fillingForm.price" />
				</label>
			</div>

			@if (catalog.shapes.length) {
				<fieldset class="flex flex-col gap-2">
					<legend class="text-sm font-medium text-[var(--c-text-strong)]" translate>
						Для яких форм (якщо нічого не вибрано, для всіх)
					</legend>
					@for (shape of catalog.shapes; track shape._id) {
						<label class="app-check">
							<input
								type="checkbox"
								[checked]="model().shapeIds.includes(shape._id)"
								(change)="toggleShape(shape._id)"
							/>
							<span>{{ shape.name }}</span>
						</label>
					}
				</fieldset>
			}

			<label class="app-field">
				<span translate>Фото (URL)</span>
				<input type="url" placeholder="https://" [formField]="fillingForm.image" />
			</label>
			<label class="app-check">
				<input type="checkbox" [formField]="fillingForm.active" />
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
				[disabled]="fillingForm().submitting()"
			>
				<span translate>Зберегти начинку</span>
			</button>
		</form>
	`,
})
export class FillingFormComponent extends MenuForm<Filling> implements OnInit {
	private readonly _productService = inject(ProductService);

	protected readonly model = signal<Filling>(emptyFilling());
	protected readonly fillingForm = form(this.model, (path) => {
		required(path.name, { message: 'Вкажіть назву' });
		min(path.price, 0);
	});

	ngOnInit() {
		const value = this.value ?? emptyFilling();
		this.model.set({ ...value, shapeIds: [...value.shapeIds] });
	}

	protected toggleShape(shapeId: string) {
		this.model.update((filling) => ({
			...filling,
			shapeIds: filling.shapeIds.includes(shapeId)
				? filling.shapeIds.filter((id) => id !== shapeId)
				: [...filling.shapeIds, shapeId],
		}));
	}

	protected async save(event: Event) {
		event.preventDefault();

		await submit(this.fillingForm, () =>
			this.persist('Начинку збережено', () => this._productService.saveFilling(this.model())),
		);
	}
}
