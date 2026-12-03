import { inject, Service } from '@angular/core';
import { OrderItem } from '../order/order.interface';
import { buildOrderItem, defaultQuantity, fillingsForShape } from '../order/order.pricing';
import { Category, Filling, Product, Shape } from '../product/product.interface';
import { Catalog, ProductService } from '../product/product.service';

/** A product as shown on /menu: its shape, filling and the resulting cart item. */
export interface MenuEntry {
	product: Product;
	shape: Shape;
	filling: Filling;
	orderItem: OrderItem;
}

/** A menu section: a category (null for products without one) with its products. */
export interface MenuSection {
	category: Category | null;
	entries: MenuEntry[];
}

/** The public menu, built from the catalog. */
@Service()
export class MenuService {
	private readonly _productService = inject(ProductService);

	async listSections(): Promise<MenuSection[]> {
		return buildMenuSections(await this._productService.listCatalog());
	}
}

/**
 * Active products whose shape and filling are active and fit together, grouped by category in
 * category order; uncategorized products go last.
 */
export function buildMenuSections(catalog: Catalog): MenuSection[] {
	const entries = catalog.products
		.filter((product) => product.active)
		.map((product) => menuEntry(product, catalog.shapes, catalog.fillings))
		.filter((entry): entry is MenuEntry => !!entry);
	const known = new Set(catalog.categories.map((category) => category._id));
	const sections: MenuSection[] = catalog.categories.map((category) => ({
		category,
		entries: entries.filter((entry) => entry.product.categoryId === category._id),
	}));

	sections.push({
		category: null,
		entries: entries.filter((entry) => !known.has(entry.product.categoryId)),
	});

	return sections.filter((section) => section.entries.length);
}

/** The menu entry for a product, or null when its shape or filling is missing or inactive. */
export function menuEntry(
	product: Product,
	shapes: Shape[],
	fillings: Filling[],
): MenuEntry | null {
	const shape = shapes.find((item) => item._id === product.shapeId && item.active);
	const filling = shape
		? fillingsForShape(fillings, shape._id).find((item) => item._id === product.fillingId)
		: undefined;

	if (!shape || !filling) {
		return null;
	}

	return {
		product,
		shape,
		filling,
		orderItem: buildOrderItem(shape, filling, defaultQuantity(shape), product),
	};
}
