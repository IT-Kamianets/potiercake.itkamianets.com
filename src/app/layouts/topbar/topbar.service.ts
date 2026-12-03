import { DestroyRef, inject, Service, signal } from '@angular/core';

/** A page-specific icon button in the topbar, for example the order filters. */
export interface TopbarAction {
	/** Material Symbols ligature. */
	icon: string;
	/** Accessible name (Ukrainian source text). */
	label: string;
	/** Shows a dot on the icon, for example when a filter is applied. */
	active?: () => boolean;
	run: () => void;
}

/** Page actions shown in the topbar next to the cart and profile icons. */
@Service()
export class TopbarService {
	readonly actions = signal<TopbarAction[]>([]);

	/** Shows the actions while the calling component lives. Call in its injection context. */
	register(actions: TopbarAction[]) {
		this.actions.set(actions);
		inject(DestroyRef).onDestroy(() => {
			if (this.actions() === actions) {
				this.actions.set([]);
			}
		});
	}
}
