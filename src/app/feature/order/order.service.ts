import { inject, Service } from '@angular/core';
import { FirebaseService, readNumber, readString, toDate } from '../firebase/firebase.service';
import { ORDER_STATUSES } from './order.const';
import { NewOrder, Order, OrderItem, OrderStatus } from './order.interface';

const ORDERS = 'orders';

/** Orders in Firestore. Customers create and read their own; the admin manages all. */
@Service()
export class OrderService {
	private readonly _firebase = inject(FirebaseService);

	async create(order: NewOrder): Promise<string> {
		const { db, sdk } = await this._firebase.firestore();
		const ref = await sdk.addDoc(sdk.collection(db, ORDERS), {
			...order,
			status: 'new' satisfies OrderStatus,
			createdAt: sdk.serverTimestamp(),
			updatedAt: sdk.serverTimestamp(),
		});

		return ref.id;
	}

	/** Live list of the customer's orders, newest first. Resolves to an unsubscribe function. */
	async watchMine(
		uid: string,
		next: (orders: Order[]) => void,
		error: (error: unknown) => void,
	): Promise<() => void> {
		const { db, sdk } = await this._firebase.firestore();

		return sdk.onSnapshot(
			sdk.query(
				sdk.collection(db, ORDERS),
				sdk.where('uid', '==', uid),
				sdk.orderBy('createdAt', 'desc'),
			),
			(snapshot) => next(snapshot.docs.map((doc) => _normalizeOrder(doc.id, doc.data()))),
			error,
		);
	}

	/** Admin only: live list of the latest orders, newest first. */
	async watchAll(
		next: (orders: Order[]) => void,
		error: (error: unknown) => void,
		max = 300,
	): Promise<() => void> {
		const { db, sdk } = await this._firebase.firestore();

		return sdk.onSnapshot(
			sdk.query(sdk.collection(db, ORDERS), sdk.orderBy('createdAt', 'desc'), sdk.limit(max)),
			(snapshot) => next(snapshot.docs.map((doc) => _normalizeOrder(doc.id, doc.data()))),
			error,
		);
	}

	async setStatus(id: string, status: OrderStatus) {
		const { db, sdk } = await this._firebase.firestore();
		await sdk.updateDoc(sdk.doc(db, ORDERS, id), {
			status,
			updatedAt: sdk.serverTimestamp(),
		});
	}

	/** Customers may cancel only while the order is still new (see firestore.rules). */
	cancel(id: string) {
		return this.setStatus(id, 'cancelled');
	}
}

/**
 * Reads an order defensively: rules cannot check every item field, so a malformed document must
 * not reach the date and number pipes and break the whole list.
 */
function _normalizeOrder(id: string, data: Record<string, unknown>): Order {
	const status = data['status'] as OrderStatus;
	const date = readString(data['date']);

	return {
		_id: id,
		uid: readString(data['uid']),
		email: readString(data['email']),
		name: readString(data['name']),
		phone: readString(data['phone']),
		date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
		delivery: data['delivery'] === 'delivery' ? 'delivery' : 'pickup',
		comment: typeof data['comment'] === 'string' ? data['comment'] : '',
		items: Array.isArray(data['items']) ? data['items'].map(_normalizeItem) : [],
		total: readNumber(data['total'], 0),
		status: ORDER_STATUSES.includes(status) ? status : 'new',
		createdAt: toDate(data['createdAt']),
		updatedAt: toDate(data['updatedAt']),
	};
}

function _normalizeItem(raw: unknown): OrderItem {
	const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

	return {
		productId: readString(item['productId']),
		name: readString(item['name']) || readString(item['shapeName']) || '?',
		shapeId: readString(item['shapeId']),
		shapeName: readString(item['shapeName']),
		fillingId: readString(item['fillingId']),
		fillingName: readString(item['fillingName']),
		unit: item['unit'] === 'piece' ? 'piece' : 'kg',
		unitPrice: readNumber(item['unitPrice'], 0),
		quantity: readNumber(item['quantity'], 0),
		total: readNumber(item['total'], 0),
	};
}
