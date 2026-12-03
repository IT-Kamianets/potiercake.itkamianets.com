import { signal } from '@angular/core';
import { Catalog } from '../../../../feature/product/product.service';

/** Id of the heading inside every menu form, used as the modal's accessible name. */
export const MENU_FORM_TITLE_ID = 'admin-menu-form-title';

/**
 * Props a menu form receives from `ModalService.show()`, which assigns them to the instance
 * before the first change detection. `close` is set by the modal itself.
 */
export abstract class MenuForm<T> {
	/** The item to edit, or an empty one to create. */
	value!: T;
	/** The current catalog, for tags such as categories or shapes. */
	catalog!: Catalog;
	/** Called after a successful save with a status message (source text). */
	saved: (message: string) => void = () => undefined;
	/** Set by ModalService. */
	close: () => void = () => undefined;

	protected readonly titleId = MENU_FORM_TITLE_ID;
	protected readonly failed = signal(false);

	/** Runs the save, reports the result and closes the modal on success. */
	protected async persist(message: string, action: () => Promise<unknown>) {
		this.failed.set(false);

		try {
			await action();
			this.saved(message);
			this.close();
		} catch (error) {
			console.error('[admin-menu] save failed', error);
			this.failed.set(true);
		}
	}
}
