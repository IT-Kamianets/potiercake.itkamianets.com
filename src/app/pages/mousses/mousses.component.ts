import { Component } from '@angular/core';
import { MousseRowComponent } from './mousse-row.component';
import { MOUSSES } from './mousses.data';

/** Mousse desserts as 3D models, one full-width row each. Add new ones in `mousses.data.ts`. */
@Component({
	imports: [MousseRowComponent],
	template: `
		@for (mousse of mousses; track mousse.id) {
			<app-mousse-row
				class="scroll-mt-16 md:scroll-mt-20"
				[id]="mousse.id"
				[mousse]="mousse"
			/>
		}
	`,
})
export class MoussesComponent {
	protected readonly mousses = MOUSSES;
}
