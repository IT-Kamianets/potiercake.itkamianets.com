import { ProductUnit } from '../product/product.interface';
import { OrderDelivery, OrderStatus } from './order.interface';

export const ORDER_STATUSES: OrderStatus[] = [
	'new',
	'confirmed',
	'in_progress',
	'ready',
	'completed',
	'cancelled',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
	new: 'Нове',
	confirmed: 'Підтверджене',
	in_progress: 'Готується',
	ready: 'Готове',
	completed: 'Виконане',
	cancelled: 'Скасоване',
};

export const ORDER_DELIVERY_LABELS: Record<OrderDelivery, string> = {
	pickup: 'Самовивіз',
	delivery: 'Доставка',
};

export const UNIT_LABELS: Record<ProductUnit, string> = {
	kg: 'кг',
	piece: 'шт',
};
