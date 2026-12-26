import { Routes } from '@angular/router';
import { buildRouteMeta } from '@wawjs/ngx-default';
import { adminGuard, authGuard } from './feature/auth/auth.guard';
import { companyProfile } from './feature/company/company.data';

const noIndexMeta = (path: string, title: string) => ({
	meta: {
		...buildRouteMeta(companyProfile, path),
		title,
		robots: 'noindex, nofollow',
	},
});

const notFoundRoute = {
	data: noIndexMeta('/404', 'Сторінку не знайдено'),
	loadComponent: () =>
		import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent),
};

export const routes: Routes = [
	{
		path: '',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/'),
				titleSuffix: '',
			},
		},
		loadComponent: () =>
			import('./pages/landing/landing.component').then((m) => m.LandingComponent),
	},
	{
		path: 'menu',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/menu'),
				title: 'Меню',
				description:
					'Готові торти та десерти Potier Cake з підібраними начинками. Додайте до замовлення онлайн.',
			},
		},
		loadComponent: () => import('./pages/menu/menu.component').then((m) => m.MenuComponent),
	},
	{
		path: 'mousses',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/mousses'),
				title: 'Мусові десерти',
				description:
					'Мусові десерти Potier Cake у 3D: роздивіться форму з усіх боків та оберіть смак.',
			},
		},
		loadComponent: () =>
			import('./pages/mousses/mousses.component').then((m) => m.MoussesComponent),
	},
	{
		path: 'cart',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/cart'),
				title: 'Кошик',
				description:
					'Зберіть свій торт чи десерт: форма, начинка, вага. Розрахуйте вартість і надішліть замовлення Potier Cake.',
			},
		},
		loadComponent: () => import('./pages/cart/cart.component').then((m) => m.CartComponent),
	},
	{
		path: 'news',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/news'),
				title: 'Новини',
				description: 'Новинки меню, акції та оголошення Potier Cake.',
			},
		},
		loadComponent: () => import('./pages/news/news.component').then((m) => m.NewsComponent),
	},
	{
		path: 'wishes',
		data: {
			meta: {
				...buildRouteMeta(companyProfile, '/wishes'),
				title: 'Побажання',
				description:
					'Розкажіть Potier Cake, який торт, смак чи форму ви хотіли б побачити в меню.',
			},
		},
		loadComponent: () =>
			import('./pages/wishes/wishes.component').then((m) => m.WishesComponent),
	},
	{
		path: 'sign',
		data: noIndexMeta('/sign', 'Вхід'),
		loadComponent: () => import('./pages/sign/sign.component').then((m) => m.SignComponent),
	},
	{
		path: 'profile',
		canActivate: [authGuard],
		data: noIndexMeta('/profile', 'Профіль'),
		loadComponent: () =>
			import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
	},
	{
		path: 'orders',
		canActivate: [authGuard],
		data: noIndexMeta('/orders', 'Мої замовлення'),
		loadComponent: () =>
			import('./pages/orders/orders.component').then((m) => m.OrdersComponent),
	},
	{
		path: 'admin',
		canActivate: [adminGuard],
		children: [
			{ path: '', pathMatch: 'full', redirectTo: 'orders' },
			{
				path: 'orders',
				data: noIndexMeta('/admin/orders', 'Замовлення'),
				loadComponent: () =>
					import('./pages/admin/orders/admin-orders.component').then(
						(m) => m.AdminOrdersComponent,
					),
			},
			{
				path: 'menu',
				data: noIndexMeta('/admin/menu', 'Меню'),
				loadComponent: () =>
					import('./pages/admin/menu/admin-menu.component').then(
						(m) => m.AdminMenuComponent,
					),
			},
			{
				path: 'articles',
				data: noIndexMeta('/admin/articles', 'Новини'),
				loadComponent: () =>
					import('./pages/admin/articles/admin-articles.component').then(
						(m) => m.AdminArticlesComponent,
					),
			},
			{
				path: 'wishes',
				data: noIndexMeta('/admin/wishes', 'Побажання'),
				loadComponent: () =>
					import('./pages/admin/wishes/admin-wishes.component').then(
						(m) => m.AdminWishesComponent,
					),
			},
		],
	},
	// Prerendered to 404/index.html; the deploy workflow publishes it as 404.html for GitHub Pages.
	{ path: '404', ...notFoundRoute },
	// Unknown URLs reached inside the app (for example a broken link) show the same page.
	{ path: '**', ...notFoundRoute },
];
