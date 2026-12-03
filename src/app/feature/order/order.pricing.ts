import { Filling, Product, Shape } from '../product/product.interface';
import { OrderItem } from './order.interface';

/** Price per unit: the shape price plus the filling price. */
export function unitPrice(shape: Pick<Shape, 'price'>, filling: Pick<Filling, 'price'> | null) {
	return _round(shape.price + (filling?.price ?? 0));
}

export function buildOrderItem(
	shape: Shape,
	filling: Filling | null,
	quantity: number,
	product?: Product,
): OrderItem {
	const price = unitPrice(shape, filling);

	return {
		productId: product?._id ?? '',
		name: product ? productName(product, shape, filling) : shape.name,
		shapeId: shape._id,
		shapeName: shape.name,
		fillingId: filling?._id ?? '',
		fillingName: filling?.name ?? '',
		unit: shape.unit,
		unitPrice: price,
		quantity,
		total: _round(price * quantity),
	};
}

export function calcOrderTotal(items: Pick<OrderItem, 'total'>[]): number {
	return _round(items.reduce((sum, item) => sum + item.total, 0));
}

/** Starting quantity for a shape: its minimum, but at least one step. */
export function defaultQuantity(shape: Pick<Shape, 'minQuantity' | 'step'>): number {
	return Math.max(shape.minQuantity, shape.step);
}

/** Active fillings that fit the shape (fillings without shapes fit all). */
export function fillingsForShape(fillings: Filling[], shapeId: string): Filling[] {
	return fillings.filter(
		(filling) =>
			filling.active && (!filling.shapeIds.length || filling.shapeIds.includes(shapeId)),
	);
}

/** The product name, or "shape, filling" when it has none. */
export function productName(product: Product, shape: Shape | null, filling: Filling | null) {
	return (
		product.name.trim() ||
		[shape?.name, filling?.name].filter(Boolean).join(', ') ||
		'Без назви'
	);
}

function _round(value: number) {
	return Math.round(value * 100) / 100;
}
