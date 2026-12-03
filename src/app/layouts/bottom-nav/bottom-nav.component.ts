import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { TPipe } from '../../feature/translate/t.pipe';
import { NavService } from '../nav/nav.service';

/** Mobile tab bar fixed to the bottom of the screen (hidden from `md` up). */
@Component({
	selector: 'app-bottom-nav',
	imports: [RouterLink, RouterLinkActive, TranslateDirective, TPipe],
	template: `
		<nav
			class="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--c-border)] bg-[var(--c-bg-secondary)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
			[attr.aria-label]="'Основна навігація' | t"
		>
			<ul class="flex">
				@for (link of links(); track link.path) {
					<li class="flex-1">
						<a
							class="theme-focus relative flex h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium text-[var(--c-text-muted)]"
							[routerLink]="link.path"
							[routerLinkActiveOptions]="{ exact: link.path === '/' }"
							routerLinkActive="!text-[var(--c-primary)]"
							ariaCurrentWhenActive="page"
						>
							<span
								class="material-symbols-outlined text-[24px]"
								aria-hidden="true"
								>{{ link.icon }}</span
							>
							<span [translate]="link.label">{{ link.label }}</span>
						</a>
					</li>
				}
			</ul>
		</nav>
	`,
})
export class BottomNavComponent {
	protected readonly links = inject(NavService).links;
}
