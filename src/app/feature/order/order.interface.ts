import { ProductUnit } from '../product/product.interface';

export type OrderStatus = 'new' | 'confirmed' | 'in_progress' | 'ready' | 'completed' | 'cancelled';

export type OrderDelivery = 'pickup' | 'delivery';

/**
 * A cart or order line: a shape with a filling. It keeps the names and prices it was placed with,
 * so later catalog changes do not alter existing orders.
 */
export interface OrderItem {
	/** Menu product id; empty when the customer built the item in the cart. */
	productId: string;
	name: string;
	shapeId: string;
	shapeName: string;
	fillingId: string;
	fillingName: string;
	unit: ProductUnit;
	/** Shape price plus filling price, UAH per unit. */
	unitPrice: number;
	quantity: number;
	total: number;
}

export interface Order {
	_id: string;
	uid: string;
	email: string;
	name: string;
	phone: string;
	/** Desired date, `YYYY-MM-DD`. */
	date: string;
	delivery: OrderDelivery;
	comment: string;
	items: OrderItem[];
	/** Estimated total in UAH; the final price is confirmed by the admin. */
	total: number;
	status: OrderStatus;
	createdAt: Date | null;
	updatedAt: Date | null;
}

export type NewOrder = Omit<Order, '_id' | 'status' | 'createdAt' | 'updatedAt'>;
