export type ProductUnit = 'kg' | 'piece';

/** Menu section shared by shapes and products, for example "Торти", "Бенто", "Капкейки". */
export interface Category {
	_id: string;
	name: string;
	description: string;
	/** Sort order, lower first. */
	order: number;
}

/**
 * How a dessert looks: a round cake, a heart, a bento box, cupcakes. The shape sets the unit, the
 * base price per unit and the quantity limits.
 */
export interface Shape {
	_id: string;
	name: string;
	description: string;
	/** Category id; empty means "Інше". */
	categoryId: string;
	unit: ProductUnit;
	/** Base price per unit, UAH per kg or per piece. */
	price: number;
	minQuantity: number;
	/** Quantity step in the cart, for example 0.5 kg or 1 piece. */
	step: number;
	/** Image URL (optional). */
	image: string;
	active: boolean;
	/** Sort order, lower first. */
	order: number;
}

/** What a dessert has inside. Its price is added to the shape price per unit. */
export interface Filling {
	_id: string;
	name: string;
	description: string;
	/** Extra UAH per unit of the shape (per kg or per piece). */
	price: number;
	/** Shapes this filling fits; empty means all shapes. */
	shapeIds: string[];
	/** Image URL (optional). */
	image: string;
	active: boolean;
	order: number;
}

/** A ready menu item: a shape with a filling. Shown on /menu when it and its parts are active. */
export interface Product {
	_id: string;
	/** Optional; the menu falls back to "shape, filling". */
	name: string;
	description: string;
	/** Category id; empty means "Інше". */
	categoryId: string;
	shapeId: string;
	fillingId: string;
	/** Image URL (optional); the menu falls back to the shape image. */
	image: string;
	active: boolean;
	order: number;
}
