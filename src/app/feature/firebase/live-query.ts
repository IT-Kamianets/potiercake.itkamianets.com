import { computed, effect, signal, Signal } from '@angular/core';

export interface LiveQuery<T> {
	/** Latest snapshot value; undefined until the first one arrives. */
	value: Signal<T | undefined>;
	loading: Signal<boolean>;
	error: Signal<unknown>;
}

/**
 * Keeps a signal in sync with a Firestore `onSnapshot` listener. Subscribes when `params` returns
 * a value (return undefined on the server so prerender never listens), re-subscribes when it
 * changes and unsubscribes when the owner is destroyed. Call in an injection context.
 */
export function liveQuery<P, T>(options: {
	params: () => P | undefined;
	subscribe: (
		params: P,
		next: (value: T) => void,
		error: (error: unknown) => void,
	) => Promise<() => void>;
}): LiveQuery<T> {
	const value = signal<T | undefined>(undefined);
	const error = signal<unknown>(null);

	effect((onCleanup) => {
		const params = options.params();

		if (params === undefined) {
			return;
		}

		let stop: (() => void) | undefined;
		let cancelled = false;
		const fail = (reason: unknown) => {
			console.error('[live-query]', reason);
			error.set(reason ?? new Error('Live query failed'));
		};

		error.set(null);
		options
			.subscribe(params, (next) => value.set(next), fail)
			.then((unsubscribe) => (cancelled ? unsubscribe() : (stop = unsubscribe)))
			.catch(fail);

		onCleanup(() => {
			cancelled = true;
			stop?.();
		});
	});

	return {
		value: value.asReadonly(),
		loading: computed(() => value() === undefined && !error()),
		error: error.asReadonly(),
	};
}
