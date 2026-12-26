import {
	afterNextRender,
	Component,
	DestroyRef,
	effect,
	ElementRef,
	inject,
	input,
	linkedSignal,
	signal,
	viewChild,
} from '@angular/core';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { TPipe } from '../../feature/translate/t.pipe';
import type { MousseScene } from './mousse-scene';
import { Mousse } from './mousses.data';

/**
 * One mousse: a 3D model that fills the row, its name and its flavors. Three.js and the model load
 * when the row comes near the screen, and rendering stops while it is away from it.
 */
@Component({
	selector: 'app-mousse-row',
	host: { class: 'block' },
	imports: [TranslateDirective, TPipe],
	templateUrl: './mousse-row.component.html',
})
export class MousseRowComponent {
	readonly mousse = input.required<Mousse>();

	protected readonly flavor = linkedSignal(() => this.mousse().flavors[0]);
	protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

	private readonly _canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
	private readonly _scene = signal<MousseScene | null>(null);
	private _started = false;
	private _visible = false;
	private _destroyed = false;

	constructor() {
		const destroyRef = inject(DestroyRef);

		effect(() => this._scene()?.setColor(this.flavor().color));

		afterNextRender(() => {
			const observer = new IntersectionObserver(
				(entries) => {
					this._visible = entries.at(-1)?.isIntersecting ?? false;
					this._scene()?.setRunning(this._visible);

					if (this._visible && !this._started) {
						this._started = true;
						void this._start();
					}
				},
				{ rootMargin: '200px' },
			);
			observer.observe(this._canvas().nativeElement);
			destroyRef.onDestroy(() => observer.disconnect());
		});

		destroyRef.onDestroy(() => {
			this._destroyed = true;
			this._scene()?.dispose();
		});
	}

	protected turn(event: Event, direction: 1 | -1) {
		event.preventDefault();
		this._scene()?.turn(direction * 0.15);
	}

	private async _start() {
		try {
			const { createMousseScene } = await import('./mousse-scene');
			const scene = await createMousseScene(this._canvas().nativeElement, this.mousse());

			if (this._destroyed) {
				scene.dispose();
				return;
			}

			scene.setColor(this.flavor().color);
			scene.setRunning(this._visible);
			this._scene.set(scene);
			this.status.set('ready');
		} catch (error) {
			console.error('[mousses] 3D view failed', error);

			if (!this._destroyed) {
				this.status.set('error');
			}
		}
	}
}
